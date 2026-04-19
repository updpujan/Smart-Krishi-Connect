import { Response } from 'express';
import axios from 'axios';
import Payment from '../../models/core-system/Payment.js';
import Order from '../../models/marketplace/Order.js';
import Cart from '../../models/marketplace/Cart.js';
import Product from '../../models/marketplace/Product.js';
import Subscription from '../../models/consultant/Subscription.js';
import ExpertPackage from '../../models/consultant/ExpertPackage.js';
import Booking from '../../models/consultant/Booking.js';
import ChatMessage from '../../models/core-system/ChatMessage.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';
import { createZoomMeeting } from '../../utils/zoomService.js';
import PendingProductOrder from '../../models/marketplace/PendingProductOrder.js';
import mongoose from 'mongoose';
import { allocateDeliveryCharges } from '../../utils/orderBilling.js';

// Khalti API configuration
const KHALTI_SECRET_KEY = process.env.KHALTI_SECRET_KEY;
const KHALTI_API_URL = process.env.KHALTI_API_URL || 'https://dev.khalti.com/api/v2';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';
const paymentUserSelect = 'name email phone address roles organizationName location deliveryAddress paymentMethods';
const paymentProductSelect = 'name description images category customCategory type seller sellerType quantity unit price serviceCharge finalPrice status isAvailable priceB2B minQuantityB2B';
const RECOVERED_ORDER_PREFIX = 'recovered_order__';
const RECOVERED_BOOKING_PREFIX = 'recovered_booking__';
const RECOVERED_SUBSCRIPTION_PREFIX = 'recovered_subscription__';
const UNAVAILABLE_PAYMENT_VALUE = 'Unavailable';

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const roundCurrency = (amount: number) => Math.round(amount * 100) / 100;
const resolveStoredPhone = (...values: Array<string | undefined>) => values.find((value) => value && value.trim()) || '';
const toDateValue = (value?: Date | string) => (value ? new Date(value).getTime() : 0);
const getResolvedKhaltiFeePaisa = (
    source: { fee?: number; total_amount?: number; amount?: number } | undefined,
    paymentType?: string,
) => {
    const directFee = Number(source?.fee || 0);
    if (directFee > 0) {
        return directFee;
    }

    if (paymentType === 'consultation' || paymentType === 'subscription') {
        const totalAmountPaisa = Number(source?.total_amount ?? source?.amount ?? 0);
        return totalAmountPaisa > 0 ? Math.floor(totalAmountPaisa * 0.03) : 0;
    }

    return 0;
};

const getBaseOrderId = (orderId?: string) => {
    if (!orderId) {
        return '';
    }

    const match = orderId.match(/^(ORD-\d+-\d+)-[A-Za-z0-9]{4}$/);
    return match ? match[1] : orderId;
};

const getRecoveredProductShippingFee = (items: any[] = []) => {
    if (items.length === 0) {
        return 0;
    }

    return items.some((item) => item?.product?.type === 'B2B') ? 50 : 5;
};

const getRecoveredPaymentStatus = (status?: string) => {
    const normalized = (status || '').toLowerCase();

    if (normalized === 'refunded') {
        return 'Refunded';
    }

    if (normalized === 'failed') {
        return 'Failed';
    }

    if (normalized === 'cancelled') {
        return 'Cancelled';
    }

    return 'Completed';
};

const buildRecoveredProductPaymentRecord = (baseOrderId: string, orders: any[]) => {
    if (!orders || orders.length === 0) {
        return null;
    }

    const firstOrder = orders[0];
    const buyer = firstOrder?.buyer && typeof firstOrder.buyer === 'object' ? firstOrder.buyer : undefined;
    const orderItems = orders.flatMap((order) => (order.items || []).map((item: any) => ({ ...item, __order: order })));
    const shippingFee = getRecoveredProductShippingFee(orderItems);
    const sellers = orders.map((order) => {
        const seller = order?.seller && typeof order.seller === 'object' ? order.seller : undefined;
        const amount = roundCurrency((order.items || []).reduce((sum: number, item: any) => {
            const product = item?.product && typeof item.product === 'object' ? item.product : undefined;
            const vendorUnitPrice = typeof product?.price === 'number' ? product.price : (item?.price || 0);
            return sum + (vendorUnitPrice * (item?.quantity || 0));
        }, 0));

        return {
            seller: seller?._id || order?.seller,
            sellerName: seller?.name || 'Seller',
            sellerEmail: seller?.email || '',
            amount,
        };
    });

    const items = orderItems.map((entry: any) => {
        const product = entry?.product && typeof entry.product === 'object' ? entry.product : undefined;
        const seller = entry?.__order?.seller && typeof entry.__order.seller === 'object' ? entry.__order.seller : undefined;
        const vendorUnitPrice = typeof product?.price === 'number' ? product.price : undefined;

        return {
            product,
            productName: product?.name || 'Product',
            vendor: seller?._id || entry?.__order?.seller,
            vendorName: seller?.name || 'Seller',
            quantity: entry?.quantity || 0,
            unitPrice: entry?.price || 0,
            totalPrice: roundCurrency((entry?.price || 0) * (entry?.quantity || 0)),
            vendorUnitPrice,
            vendorTotalPrice: typeof vendorUnitPrice === 'number'
                ? roundCurrency(vendorUnitPrice * (entry?.quantity || 0))
                : undefined,
        };
    });

    const itemSubtotal = roundCurrency(items.reduce((sum: number, item: any) => sum + (item.totalPrice || 0), 0));
    const totalPaid = roundCurrency(itemSubtotal + shippingFee);
    const sellerPayout = roundCurrency(sellers.reduce((sum: number, seller: any) => sum + (seller.amount || 0), 0));
    const latestCreatedAt = orders.reduce((latest: Date | string | undefined, order) => {
        if (!latest || toDateValue(order.createdAt) > toDateValue(latest)) {
            return order.createdAt;
        }
        return latest;
    }, firstOrder.createdAt);

    return {
        payment: {
            _id: `${RECOVERED_ORDER_PREFIX}${baseOrderId}`,
            transactionId: UNAVAILABLE_PAYMENT_VALUE,
            pidx: UNAVAILABLE_PAYMENT_VALUE,
            amount: Math.round(totalPaid * 100),
            fee: 0,
            paymentType: 'product',
            status: getRecoveredPaymentStatus((orders.find((order) => order.paymentStatus === 'refunded') || firstOrder)?.paymentStatus),
            payerPhone: buyer?.phone || firstOrder?.shippingAddress?.phone || '',
            buyer,
            buyerName: buyer?.name || firstOrder?.shippingAddress?.fullName || 'Unknown Buyer',
            buyerEmail: buyer?.email || '',
            buyerPhone: buyer?.phone || firstOrder?.shippingAddress?.phone || '',
            sellers,
            orderId: baseOrderId,
            items,
            createdAt: latestCreatedAt,
            isRecovered: true,
            source: 'recovered_order',
        },
        relatedOrders: orders,
        summary: {
            totalPaid,
            khaltiFee: 0,
            netAfterKhalti: totalPaid,
            itemSubtotal,
            shippingFee,
            sellerPayout,
            platformServiceCharge: roundCurrency(itemSubtotal - sellerPayout),
        },
    };
};

const buildRecoveredBookingPaymentRecord = (booking: any) => {
    if (!booking) {
        return null;
    }

    const user = booking?.user && typeof booking.user === 'object' ? booking.user : undefined;
    const expert = booking?.expert && typeof booking.expert === 'object' ? booking.expert : undefined;
    const packageDetails = booking?.package && typeof booking.package === 'object' ? booking.package : undefined;
    const totalPaid = roundCurrency(booking?.amountPaid || packageDetails?.finalPrice || packageDetails?.price || 0);
    const sellerPayout = roundCurrency(booking?.consultantEarning || packageDetails?.price || 0);
    const feePaisa = getResolvedKhaltiFeePaisa({ amount: Math.round(totalPaid * 100) }, 'consultation');
    const khaltiFee = roundCurrency(feePaisa / 100);

    return {
        payment: {
            _id: `${RECOVERED_BOOKING_PREFIX}${booking._id}`,
            transactionId: UNAVAILABLE_PAYMENT_VALUE,
            pidx: UNAVAILABLE_PAYMENT_VALUE,
            amount: Math.round(totalPaid * 100),
            fee: feePaisa,
            paymentType: 'consultation',
            status: getRecoveredPaymentStatus(booking?.status),
            payerPhone: user?.phone || '',
            buyer: user,
            buyerName: user?.name || 'Unknown Buyer',
            buyerEmail: user?.email || '',
            buyerPhone: user?.phone || '',
            sellers: [{
                seller: expert?._id || booking?.expert,
                sellerName: expert?.name || 'Expert',
                sellerEmail: expert?.email || '',
                amount: sellerPayout,
            }],
            bookingId: booking,
            packageId: packageDetails,
            expertId: expert,
            expertName: expert?.name,
            serviceCharge: roundCurrency(totalPaid - sellerPayout),
            createdAt: booking?.createdAt,
            isRecovered: true,
            source: 'recovered_booking',
        },
        relatedOrders: [],
        summary: {
            totalPaid,
            khaltiFee,
            netAfterKhalti: roundCurrency(totalPaid - khaltiFee),
            itemSubtotal: totalPaid,
            shippingFee: 0,
            sellerPayout,
            platformServiceCharge: roundCurrency(totalPaid - sellerPayout - khaltiFee),
        },
    };
};

const buildRecoveredSubscriptionPaymentRecord = (subscription: any) => {
    if (!subscription) {
        return null;
    }

    const user = subscription?.user && typeof subscription.user === 'object' ? subscription.user : undefined;
    const expert = subscription?.expert && typeof subscription.expert === 'object' ? subscription.expert : undefined;
    const packageDetails = subscription?.package && typeof subscription.package === 'object' ? subscription.package : undefined;
    const totalPaid = roundCurrency(packageDetails?.finalPrice || packageDetails?.price || 0);
    const sellerPayout = roundCurrency(packageDetails?.price || 0);
    const feePaisa = getResolvedKhaltiFeePaisa({ amount: Math.round(totalPaid * 100) }, 'subscription');
    const khaltiFee = roundCurrency(feePaisa / 100);

    return {
        payment: {
            _id: `${RECOVERED_SUBSCRIPTION_PREFIX}${subscription._id}`,
            transactionId: UNAVAILABLE_PAYMENT_VALUE,
            pidx: UNAVAILABLE_PAYMENT_VALUE,
            amount: Math.round(totalPaid * 100),
            fee: feePaisa,
            paymentType: 'subscription',
            status: getRecoveredPaymentStatus(subscription?.paymentStatus),
            payerPhone: user?.phone || '',
            buyer: user,
            buyerName: user?.name || 'Unknown Buyer',
            buyerEmail: user?.email || '',
            buyerPhone: user?.phone || '',
            sellers: [{
                seller: expert?._id || subscription?.expert,
                sellerName: expert?.name || 'Expert',
                sellerEmail: expert?.email || '',
                amount: sellerPayout,
            }],
            subscriptionId: subscription,
            packageId: packageDetails,
            expertId: expert,
            expertName: expert?.name,
            serviceCharge: roundCurrency(totalPaid - sellerPayout),
            createdAt: subscription?.createdAt,
            isRecovered: true,
            source: 'recovered_subscription',
        },
        relatedOrders: [],
        summary: {
            totalPaid,
            khaltiFee,
            netAfterKhalti: roundCurrency(totalPaid - khaltiFee),
            itemSubtotal: totalPaid,
            shippingFee: 0,
            sellerPayout,
            platformServiceCharge: roundCurrency(totalPaid - sellerPayout - khaltiFee),
        },
    };
};

const getRecoveredPaymentSummaries = async (paymentType: string | undefined, storedPayments: any[]) => {
    const recoveredPayments: any[] = [];
    const storedOrderIds = new Set(storedPayments.map((payment) => payment.orderId).filter(Boolean));
    const storedBookingIds = new Set(storedPayments
        .map((payment) => payment.bookingId?._id || payment.bookingId)
        .filter(Boolean)
        .map((value) => String(value)));
    const storedSubscriptionIds = new Set(storedPayments
        .map((payment) => payment.subscriptionId?._id || payment.subscriptionId)
        .filter(Boolean)
        .map((value) => String(value)));

    if (!paymentType || paymentType === 'product') {
        const orders = await Order.find({
            paymentMethod: 'khalti',
            paymentStatus: { $in: ['completed', 'refunded'] },
        })
            .populate('buyer', paymentUserSelect)
            .populate('seller', paymentUserSelect)
            .populate({
                path: 'items.product',
                select: paymentProductSelect,
                populate: {
                    path: 'seller',
                    select: paymentUserSelect,
                },
            })
            .lean();

        const groupedOrders = new Map<string, any[]>();

        for (const order of orders) {
            const baseOrderId = getBaseOrderId(order.orderId);
            if (!baseOrderId || storedOrderIds.has(baseOrderId)) {
                continue;
            }

            if (!groupedOrders.has(baseOrderId)) {
                groupedOrders.set(baseOrderId, []);
            }

            groupedOrders.get(baseOrderId)!.push(order);
        }

        for (const [baseOrderId, grouped] of Array.from(groupedOrders.entries())) {
            const recoveredRecord = buildRecoveredProductPaymentRecord(baseOrderId, grouped);
            if (recoveredRecord) {
                recoveredPayments.push(recoveredRecord.payment);
            }
        }
    }

    if (!paymentType || paymentType === 'consultation') {
        const bookings = await Booking.find({
            amountPaid: { $gt: 0 },
        })
            .populate('user', paymentUserSelect)
            .populate('expert', paymentUserSelect)
            .populate({
                path: 'package',
                select: 'title description price currency duration expertise image customFields serviceCharge finalPrice status',
                populate: {
                    path: 'expert',
                    select: paymentUserSelect,
                },
            })
            .lean();

        for (const booking of bookings) {
            if (storedBookingIds.has(String(booking._id))) {
                continue;
            }

            const recoveredRecord = buildRecoveredBookingPaymentRecord(booking);
            if (recoveredRecord) {
                recoveredPayments.push(recoveredRecord.payment);
            }
        }
    }

    if (!paymentType || paymentType === 'subscription') {
        const subscriptions = await Subscription.find({
            paymentStatus: { $in: ['completed', 'refunded'] },
        })
            .populate('user', paymentUserSelect)
            .populate('expert', paymentUserSelect)
            .populate({
                path: 'package',
                select: 'title description price currency duration expertise image customFields serviceCharge finalPrice status',
                populate: {
                    path: 'expert',
                    select: paymentUserSelect,
                },
            })
            .lean();

        for (const subscription of subscriptions) {
            if (storedSubscriptionIds.has(String(subscription._id))) {
                continue;
            }

            const recoveredRecord = buildRecoveredSubscriptionPaymentRecord(subscription);
            if (recoveredRecord) {
                recoveredPayments.push(recoveredRecord.payment);
            }
        }
    }

    return recoveredPayments;
};

// Generate unique order ID
const generateOrderId = () => {
    return `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
};

// @desc    Initiate Khalti payment for product purchase
// @route   POST /api/payments/initiate-product
// @access  Private
export const initiateProductPayment = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { shippingAddress } = req.body;

        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        // Get user cart with populated products
        const cart = await Cart.findOne({ user: req.user._id }).populate({
            path: 'items.product',
            populate: {
                path: 'seller',
                select: 'name email'
            }
        });

        if (!cart || cart.items.length === 0) {
            res.status(400).json({ success: false, message: 'Cart is empty' });
            return;
        }

        // Calculate total amount
        let totalAmount = 0;
        let isB2BOrder = false; // Track if order contains B2B products
        const ordersBySeller: { [key: string]: any[] } = {};
        const sellerInfo: { [key: string]: { name: string; email: string; amount: number } } = {};

        for (const item of cart.items) {
            const product = item.product as any;
            if (!product) continue;

            if (!product.isAvailable) {
                res.status(400).json({
                    success: false,
                    message: `Product ${product.name} is no longer available`
                });
                return;
            }

            // Stock validation before payment
            if (product.quantity !== undefined && product.quantity !== null) {
                if (product.quantity <= 0) {
                    res.status(400).json({
                        success: false,
                        message: `Product "${product.name}" is out of stock`
                    });
                    return;
                }
                if (item.quantity > product.quantity) {
                    res.status(400).json({
                        success: false,
                        message: `Insufficient stock for "${product.name}". Only ${product.quantity} available, but ${item.quantity} requested.`
                    });
                    return;
                }
            }

            // B2B minimum quantity check
            if (product.type === 'B2B' && product.minQuantityB2B && item.quantity < product.minQuantityB2B) {
                res.status(400).json({
                    success: false,
                    message: `Minimum order quantity for "${product.name}" is ${product.minQuantityB2B}`
                });
                return;
            }

            // Check if order contains B2B products
            if (product.type === 'B2B') {
                isB2BOrder = true;
            }

            const buyerPrice = product.finalPrice || product.price; // finalPrice includes service charge (what customer pays)
            const vendorPrice = product.price; // base price only (what vendor earns)
            const itemTotalBuyer = buyerPrice * item.quantity;
            const itemTotalVendor = vendorPrice * item.quantity;
            totalAmount += itemTotalBuyer;

            // Group by seller — store vendor's base price for earnings
            const sellerId = product.seller._id.toString();
            if (!ordersBySeller[sellerId]) {
                ordersBySeller[sellerId] = [];
                sellerInfo[sellerId] = {
                    name: product.seller.name,
                    email: product.seller.email,
                    amount: 0
                };
            }
            ordersBySeller[sellerId].push({
                product: product._id,
                productName: product.name,
                quantity: item.quantity,
                price: buyerPrice, // Store finalPrice (what customer paid)
                vendorPrice, // Store base price (what vendor earns)
            });
            sellerInfo[sellerId].amount += itemTotalVendor; // vendor earnings = base price total
        }

        // Shipping fee: Rs. 50 for B2B orders, Rs. 5 for B2C orders
        const shippingFee = isB2BOrder ? 50 : 5;
        const grandTotal = totalAmount + shippingFee;

        // Generate a unique order ID for this transaction
        const orderId = generateOrderId();

        // Determine payment type based on product type (assuming product has a 'type' field)
        // Default to 'product' for now
        const paymentType = 'product';

        // Save order data to DB before calling Khalti (merchant_extra has a size limit)
        await PendingProductOrder.create({
            orderId,
            userId: req.user._id,
            paymentType,
            shippingAddress,
            ordersBySeller,
            sellerInfo,
            subtotal: totalAmount,
            shippingFee,
            grandTotal,
        });

        // Prepare Khalti payload — only pass a small reference in merchant_extra
        const khaltiPayload = {
            return_url: `${FRONTEND_URL}/payment/callback`,
            website_url: FRONTEND_URL,
            amount: Math.round(grandTotal * 100), // Convert to paisa — must be integer
            purchase_order_id: orderId,
            purchase_order_name: `Order ${orderId}`,
            customer_info: {
                name: req.user.name,
                email: req.user.email,
                phone: req.user.phone || '9800000000',
            },
            merchant_extra: JSON.stringify({
                orderId,
                userId: req.user._id.toString(),
                paymentType,
            }),
        };

        // Call Khalti API to initiate payment
        const khaltiResponse = await axios.post(
            `${KHALTI_API_URL}/epayment/initiate/`,
            khaltiPayload,
            {
                headers: {
                    Authorization: `Key ${KHALTI_SECRET_KEY}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        res.json({
            success: true,
            message: 'Payment initiated',
            data: {
                payment_url: khaltiResponse.data.payment_url,
                pidx: khaltiResponse.data.pidx,
                orderId,
            },
        });
    } catch (error: any) {
        console.error('Khalti initiate error:', JSON.stringify(error.response?.data || error.message, null, 2));
        const khaltiError = error.response?.data;
        let errorMessage = 'Failed to initiate payment';
        if (khaltiError) {
            // Khalti returns errors in different formats
            errorMessage = khaltiError.detail || khaltiError.error_key || JSON.stringify(khaltiError);
        }
        res.status(500).json({
            success: false,
            message: errorMessage,
        });
    }
};

// @desc    Initiate Khalti payment for consultation/package purchase
// @route   POST /api/payments/initiate-subscription
// @access  Private
export const initiateSubscriptionPayment = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { packageId, selectedDate, selectedDay, startTime, endTime } = req.body;

        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        if (!selectedDate || startTime === undefined || !endTime) {
            res.status(400).json({ success: false, message: 'selectedDate, startTime, and endTime are required' });
            return;
        }

        // Get package details
        const packageData = await ExpertPackage.findById(packageId).populate('expert', 'name email');
        if (!packageData || packageData.status !== 'active') {
            res.status(404).json({ success: false, message: 'Package not found or inactive' });
            return;
        }

        // Check if the slot is already booked
        // Parse selectedDate as local date (append T00:00:00 to avoid UTC shift)
        const slotDate = new Date(selectedDate + 'T00:00:00');
        const startOfDay = new Date(slotDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(slotDate);
        endOfDay.setHours(23, 59, 59, 999);

        const existingBooking = await Booking.findOne({
            expert: (packageData.expert as any)._id,
            selectedDate: { $gte: startOfDay, $lte: endOfDay },
            startTime,
            status: { $ne: 'cancelled' },
        });

        if (existingBooking) {
            res.status(400).json({ success: false, message: 'This time slot is already booked' });
            return;
        }

        const expert = packageData.expert as any;
        const orderId = `CONSULT-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

        // Use finalPrice (price + serviceCharge)
        const payAmount = packageData.finalPrice || packageData.price;

        // Prepare Khalti payload
        const khaltiPayload = {
            return_url: `${FRONTEND_URL}/payment/callback`,
            website_url: FRONTEND_URL,
            amount: payAmount * 100, // Convert to paisa
            purchase_order_id: orderId,
            purchase_order_name: `Consultation: ${packageData.title}`,
            customer_info: {
                name: req.user.name,
                email: req.user.email,
                phone: req.user.phone || '9800000000',
            },
            product_details: [
                {
                    identity: packageData._id.toString(),
                    name: packageData.title,
                    total_price: payAmount * 100,
                    quantity: 1,
                    unit_price: payAmount * 100,
                },
            ],
            merchant_extra: JSON.stringify({
                orderId,
                userId: req.user._id.toString(),
                paymentType: 'consultation',
                packageId: packageData._id.toString(),
                expertId: expert._id.toString(),
                expertName: expert.name,
                duration: packageData.duration,
                price: packageData.price,
                serviceCharge: packageData.serviceCharge,
                finalPrice: payAmount,
                selectedDate,
                selectedDay: selectedDay !== undefined ? selectedDay : new Date(selectedDate).getDay(),
                startTime,
                endTime,
            }),
        };

        // Call Khalti API
        const khaltiResponse = await axios.post(
            `${KHALTI_API_URL}/epayment/initiate/`,
            khaltiPayload,
            {
                headers: {
                    Authorization: `Key ${KHALTI_SECRET_KEY}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        res.json({
            success: true,
            message: 'Payment initiated',
            data: {
                payment_url: khaltiResponse.data.payment_url,
                pidx: khaltiResponse.data.pidx,
                orderId,
            },
        });
    } catch (error: any) {
        console.error('Khalti consultation initiate error:', error.response?.data || error.message);
        res.status(500).json({
            success: false,
            message: error.response?.data?.detail || 'Failed to initiate payment',
        });
    }
};

// @desc    Verify Khalti payment callback
// @route   GET /api/payments/verify
// @access  Public (callback from Khalti)
export const verifyPayment = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { pidx, status, transaction_id, amount, mobile, purchase_order_id } = req.query;

        if (!pidx) {
            res.status(400).json({ success: false, message: 'Missing payment identifier' });
            return;
        }

        // Handle canceled or failed payments
        if (status === 'User canceled' || status === 'Expired') {
            res.json({
                success: false,
                message: 'Payment was canceled or expired',
                status,
            });
            return;
        }

        // Verify with Khalti lookup API
        const lookupResponse = await axios.post(
            `${KHALTI_API_URL}/epayment/lookup/`,
            { pidx },
            {
                headers: {
                    Authorization: `Key ${KHALTI_SECRET_KEY}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        const lookupData = lookupResponse.data;

        if (lookupData.status !== 'Completed') {
            res.json({
                success: false,
                message: `Payment status: ${lookupData.status}`,
                status: lookupData.status,
            });
            return;
        }

        // Check if payment already processed
        const existingPayment = await Payment.findOne({ pidx: pidx as string });
        if (existingPayment) {
            res.json({
                success: true,
                message: 'Payment already processed',
                data: {
                    payment: {
                        _id: existingPayment._id,
                        transactionId: existingPayment.transactionId,
                        pidx: existingPayment.pidx,
                        amount: existingPayment.amount,
                        paymentType: existingPayment.paymentType,
                        status: existingPayment.status,
                        createdAt: existingPayment.createdAt,
                    },
                    booking: existingPayment.bookingId ? { _id: existingPayment.bookingId } : null,
                    paymentType: existingPayment.paymentType,
                },
            });
            return;
        }

        // Parse merchant extra data - first try from query params, then from lookup response
        let merchantExtra: any = {};
        try {
            // Khalti returns merchant_extra in the callback URL query params
            const merchantExtraStr = req.query.merchant_extra as string;
            if (merchantExtraStr) {
                merchantExtra = JSON.parse(decodeURIComponent(merchantExtraStr));
            } else if (lookupData.merchant_extra) {
                merchantExtra = JSON.parse(lookupData.merchant_extra);
            }
        } catch (e) {
            console.error('Error parsing merchant_extra:', e);
        }

        // Get user from the stored merchant extra
        const userId = merchantExtra.userId;
        const user = await mongoose.model('User').findById(userId);

        if (!user) {
            res.status(400).json({ success: false, message: 'User not found' });
            return;
        }

        // Process based on payment type
        if (merchantExtra.paymentType === 'subscription' || merchantExtra.paymentType === 'consultation') {
            // Consultation payment: create Booking directly (no Subscription)
            const packageData = await ExpertPackage.findById(merchantExtra.packageId);
            if (!packageData) {
                res.status(400).json({ success: false, message: 'Package not found' });
                return;
            }

            // Fetch expert user data for email
            const expertUser = await mongoose.model('User').findById(merchantExtra.expertId);

            // Calculate chatExpiresAt: meeting end date + 1 day
            const meetingDate = new Date(merchantExtra.selectedDate + 'T00:00:00');
            const [endH, endM] = merchantExtra.endTime.split(':').map(Number);
            meetingDate.setHours(endH, endM, 0, 0);
            const chatExpiresAt = new Date(meetingDate);
            chatExpiresAt.setDate(chatExpiresAt.getDate() + 1);

            // Create booking with selected date/time
            const bookingData: any = {
                user: userId,
                expert: merchantExtra.expertId,
                package: merchantExtra.packageId,
                selectedDate: new Date(merchantExtra.selectedDate + 'T00:00:00'),
                selectedDay: merchantExtra.selectedDay,
                startTime: merchantExtra.startTime,
                endTime: merchantExtra.endTime,
                status: 'confirmed',
                meetingStatus: 'upcoming',
                chatExpiresAt,
                amountPaid: merchantExtra.finalPrice || packageData.finalPrice || packageData.price,
                consultantEarning: merchantExtra.price || packageData.price,
            };

            // Try to create Zoom meeting
            try {
                const meetingTopic = `${packageData.title} - Consultation`;
                const zoomDate = new Date(merchantExtra.selectedDate + 'T00:00:00');
                const [hours, minutes] = merchantExtra.startTime.split(':').map(Number);
                zoomDate.setHours(hours, minutes, 0, 0);
                const meetingStartTime = zoomDate.toISOString();
                const durationMinutes = packageData.duration * 60;

                const zoomResult = await createZoomMeeting(meetingTopic, meetingStartTime, durationMinutes);
                bookingData.zoomMeetingId = zoomResult.meetingId;
                bookingData.zoomJoinUrl = zoomResult.joinUrl;
                bookingData.zoomStartUrl = zoomResult.startUrl;
                bookingData.zoomPassword = zoomResult.password;
            } catch (zoomError: any) {
                console.error('Zoom meeting creation failed:', zoomError.message);
                // Continue without Zoom — booking still valid
            }

            const booking = await Booking.create(bookingData);

            // Auto-send meeting details via chat messages linked to booking
            const meetingDateStr = new Date(merchantExtra.selectedDate + 'T00:00:00').toLocaleDateString('en-US', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
            });
            const zoomLink = bookingData.zoomJoinUrl || 'Zoom link will be provided soon';
            const chatExpStr = chatExpiresAt.toLocaleDateString('en-US', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
            });
            const meetingMessage = `📅 Meeting Scheduled!\n\n` +
                `📦 Package: ${packageData.title}\n` +
                `📆 Date: ${meetingDateStr}\n` +
                `⏰ Time: ${merchantExtra.startTime} - ${merchantExtra.endTime}\n` +
                `🔗 Zoom Link: ${zoomLink}\n` +
                (bookingData.zoomPassword ? `🔑 Password: ${bookingData.zoomPassword}\n` : '') +
                `\n💬 Chat available until ${chatExpStr}.`;

            // Send meeting notification message linked to booking
            await ChatMessage.create({
                booking: booking._id,
                sender: userId,
                receiver: merchantExtra.expertId,
                message: meetingMessage,
                messageType: 'text',
                isRead: false,
            });

            // Create payment record
            const serviceCharge = merchantExtra.serviceCharge || packageData.serviceCharge || 0;
            const payment = await Payment.create({
                transactionId: lookupData.transaction_id,
                pidx: pidx as string,
                amount: lookupData.total_amount,
                fee: getResolvedKhaltiFeePaisa(lookupData, 'consultation'),
                paymentType: 'consultation',
                status: 'Completed',
                payerPhone: resolveStoredPhone(user.phone, mobile as string, lookupData.mobile),
                buyer: userId,
                buyerName: user.name,
                buyerEmail: user.email,
                buyerPhone: user.phone || '',
                sellers: [{
                    seller: merchantExtra.expertId,
                    sellerName: merchantExtra.expertName,
                    sellerEmail: expertUser?.email || 'N/A',
                    amount: merchantExtra.price || packageData.price,
                }],
                bookingId: booking._id,
                packageId: merchantExtra.packageId,
                expertId: merchantExtra.expertId,
                expertName: merchantExtra.expertName,
                serviceCharge,
                khaltiResponse: lookupData,
            });

            res.json({
                success: true,
                message: 'Consultation payment successful',
                data: {
                    payment: {
                        _id: payment._id,
                        transactionId: payment.transactionId,
                        pidx: payment.pidx,
                        amount: payment.amount,
                        paymentType: payment.paymentType,
                        status: payment.status,
                        createdAt: payment.createdAt,
                    },
                    booking,
                    paymentType: 'consultation',
                },
            });
        } else {
            // Product payment - Retrieve order data from DB and create orders
            const pendingOrder = await PendingProductOrder.findOne({
                orderId: merchantExtra.orderId,
                userId: userId,
                status: 'pending',
            });

            if (!pendingOrder) {
                res.status(400).json({ success: false, message: 'Pending order not found or already processed' });
                return;
            }

            const { shippingAddress, ordersBySeller, shippingFee } = pendingOrder;
            const sellerInfo = pendingOrder.sellerInfo as { [key: string]: { name: string; email: string; amount: number } };
            const orderId = pendingOrder.orderId;
            const createdOrders: any[] = [];
            const paymentItems: any[] = [];
            const paymentSellers: any[] = [];
            const deliveryChargeBySeller = allocateDeliveryCharges(
                Object.entries(ordersBySeller as { [key: string]: any[] }).map(([sellerId, items]) => ({
                    key: sellerId,
                    subtotal: (items as any[]).reduce((sum, item) => sum + (item.price * item.quantity), 0),
                })),
                Number(shippingFee || 0),
            );

            // Create orders for each seller
            for (const [sellerId, items] of Object.entries(ordersBySeller as { [key: string]: any[] })) {
                const sellerItems = items as any[];
                const sellerBaseAmount = sellerInfo[sellerId].amount;

                // Calculate total amount based on finalPrice (what customer paid for this seller)
                const sellerItemsAmount = sellerItems.reduce((sum, item) => {
                    return sum + (item.price * item.quantity);
                }, 0);
                const deliveryCharge = roundCurrency(deliveryChargeBySeller[sellerId] || 0);
                const sellerTotalAmount = roundCurrency(sellerItemsAmount + deliveryCharge);

                const order = await Order.create({
                    orderId: `${orderId}-${sellerId.slice(-4)}`,
                    buyer: userId,
                    seller: sellerId,
                    items: sellerItems.map(item => ({
                        product: item.product,
                        quantity: item.quantity,
                        price: item.price,
                    })),
                    totalAmount: sellerTotalAmount, // Total what customer paid (includes service charge)
                    deliveryCharge,
                    shippingAddress,
                    paymentMethod: 'khalti',
                    paymentStatus: 'completed',
                    orderStatus: 'placed',
                });

                createdOrders.push(order);

                // Add to payment items
                for (const item of sellerItems) {
                    paymentItems.push({
                        product: item.product,
                        productName: item.productName,
                        vendor: sellerId,
                        vendorName: sellerInfo[sellerId].name,
                        quantity: item.quantity,
                        unitPrice: item.price,
                        totalPrice: item.price * item.quantity,
                        vendorUnitPrice: item.vendorPrice,
                        vendorTotalPrice: item.vendorPrice * item.quantity,
                    });
                }

                // Add to payment sellers
                paymentSellers.push({
                    seller: sellerId,
                    sellerName: sellerInfo[sellerId].name,
                    sellerEmail: sellerInfo[sellerId].email,
                    amount: sellerBaseAmount,
                });

                // Update product stock
                for (const item of sellerItems) {
                    await Product.findByIdAndUpdate(item.product, {
                        $inc: { quantity: -item.quantity }
                    });
                }
            }

            // Clear user's cart
            await Cart.findOneAndUpdate({ user: userId }, { items: [] });

            // Mark pending order as completed
            pendingOrder.status = 'completed';
            await pendingOrder.save();

            // Create payment record
            const payment = await Payment.create({
                transactionId: lookupData.transaction_id,
                pidx: pidx as string,
                amount: lookupData.total_amount,
                fee: lookupData.fee || 0,
                paymentType: merchantExtra.paymentType || 'product',
                status: 'Completed',
                payerPhone: resolveStoredPhone(user.phone, mobile as string, lookupData.mobile),
                buyer: userId,
                buyerName: user.name,
                buyerEmail: user.email,
                buyerPhone: user.phone || '',
                sellers: paymentSellers,
                orderId,
                items: paymentItems,
                khaltiResponse: lookupData,
            });

            res.json({
                success: true,
                message: 'Product payment successful',
                data: {
                    payment: {
                        _id: payment._id,
                        transactionId: payment.transactionId,
                        pidx: payment.pidx,
                        amount: payment.amount,
                        paymentType: payment.paymentType,
                        status: payment.status,
                        createdAt: payment.createdAt,
                    },
                    orders: createdOrders,
                    paymentType: merchantExtra.paymentType || 'product',
                },
            });
        }
    } catch (error: any) {
        console.error('Khalti verify error:', error.response?.data || error.message);
        res.status(500).json({
            success: false,
            message: error.response?.data?.detail || 'Failed to verify payment',
        });
    }
};

// @desc    Get all payments (Admin only)
// @route   GET /api/payments
// @access  Private/Admin
export const getAllPayments = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user || req.user.role !== 'admin') {
            res.status(403).json({ success: false, message: 'Admin access required' });
            return;
        }

        const { paymentType, page = 1, limit = 20 } = req.query;

        const query: any = {};
        if (paymentType) {
            query.paymentType = paymentType;
        }

        const skip = (Number(page) - 1) * Number(limit);

        const storedPayments = await Payment.find(query)
            .populate('buyer', paymentUserSelect)
            .populate('sellers.seller', paymentUserSelect)
            .populate('items.product', 'name images')
            .sort({ createdAt: -1 })
            .lean();

        const recoveredPayments = await getRecoveredPaymentSummaries(paymentType as string | undefined, storedPayments);
        const allPayments = [...storedPayments, ...recoveredPayments]
            .sort((a: any, b: any) => toDateValue(b.createdAt) - toDateValue(a.createdAt));

        const total = allPayments.length;
        const payments = allPayments.slice(skip, skip + Number(limit));

        res.json({
            success: true,
            data: payments,
            pagination: {
                total,
                page: Number(page),
                pages: Math.ceil(total / Number(limit)),
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get payment details (Admin only)
// @route   GET /api/payments/:id
// @access  Private/Admin
export const getPaymentDetails = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user || req.user.role !== 'admin') {
            res.status(403).json({ success: false, message: 'Admin access required' });
            return;
        }

        if (req.params.id.startsWith(RECOVERED_ORDER_PREFIX)) {
            const baseOrderId = req.params.id.slice(RECOVERED_ORDER_PREFIX.length);
            const relatedOrders = await Order.find({
                orderId: { $regex: new RegExp(`^${escapeRegex(baseOrderId)}`) },
            })
                .populate('buyer', paymentUserSelect)
                .populate('seller', paymentUserSelect)
                .populate({
                    path: 'items.product',
                    select: paymentProductSelect,
                    populate: {
                        path: 'seller',
                        select: paymentUserSelect,
                    },
                })
                .sort({ createdAt: 1 })
                .lean();

            const recoveredOrderRecord = buildRecoveredProductPaymentRecord(baseOrderId, relatedOrders);
            if (!recoveredOrderRecord) {
                res.status(404).json({ success: false, message: 'Payment not found' });
                return;
            }

            res.json({
                success: true,
                data: recoveredOrderRecord,
            });
            return;
        }

        if (req.params.id.startsWith(RECOVERED_BOOKING_PREFIX)) {
            const booking = await Booking.findById(req.params.id.slice(RECOVERED_BOOKING_PREFIX.length))
                .populate('user', paymentUserSelect)
                .populate('expert', paymentUserSelect)
                .populate({
                    path: 'package',
                    select: 'title description price currency duration expertise image customFields serviceCharge finalPrice status',
                    populate: {
                        path: 'expert',
                        select: paymentUserSelect,
                    },
                })
                .lean();

            const recoveredBookingRecord = buildRecoveredBookingPaymentRecord(booking);
            if (!recoveredBookingRecord) {
                res.status(404).json({ success: false, message: 'Payment not found' });
                return;
            }

            res.json({
                success: true,
                data: recoveredBookingRecord,
            });
            return;
        }

        if (req.params.id.startsWith(RECOVERED_SUBSCRIPTION_PREFIX)) {
            const subscription = await Subscription.findById(req.params.id.slice(RECOVERED_SUBSCRIPTION_PREFIX.length))
                .populate('user', paymentUserSelect)
                .populate('expert', paymentUserSelect)
                .populate({
                    path: 'package',
                    select: 'title description price currency duration expertise image customFields serviceCharge finalPrice status',
                    populate: {
                        path: 'expert',
                        select: paymentUserSelect,
                    },
                })
                .lean();

            const recoveredSubscriptionRecord = buildRecoveredSubscriptionPaymentRecord(subscription);
            if (!recoveredSubscriptionRecord) {
                res.status(404).json({ success: false, message: 'Payment not found' });
                return;
            }

            res.json({
                success: true,
                data: recoveredSubscriptionRecord,
            });
            return;
        }

        const payment = await Payment.findById(req.params.id)
            .populate('buyer', paymentUserSelect)
            .populate('sellers.seller', paymentUserSelect)
            .populate({
                path: 'items.product',
                select: paymentProductSelect,
                populate: {
                    path: 'seller',
                    select: paymentUserSelect,
                },
            })
            .populate({
                path: 'bookingId',
                populate: [
                    { path: 'user', select: paymentUserSelect },
                    { path: 'expert', select: paymentUserSelect },
                    {
                        path: 'package',
                        select: 'title description price currency duration expertise image customFields serviceCharge finalPrice status',
                        populate: {
                            path: 'expert',
                            select: paymentUserSelect,
                        },
                    },
                ],
            })
            .populate({
                path: 'subscriptionId',
                populate: [
                    { path: 'user', select: paymentUserSelect },
                    { path: 'expert', select: paymentUserSelect },
                    {
                        path: 'package',
                        select: 'title description price currency duration expertise image customFields serviceCharge finalPrice status',
                        populate: {
                            path: 'expert',
                            select: paymentUserSelect,
                        },
                    },
                ],
            })
            .populate({
                path: 'packageId',
                select: 'title description price currency duration expertise image customFields serviceCharge finalPrice status',
                populate: {
                    path: 'expert',
                    select: paymentUserSelect,
                },
            })
            .populate('expertId', paymentUserSelect)
            .lean();

        if (!payment) {
            res.status(404).json({ success: false, message: 'Payment not found' });
            return;
        }

        const relatedOrders = payment.orderId
            ? await Order.find({
                orderId: { $regex: new RegExp(`^${escapeRegex(payment.orderId)}`) },
            })
                .populate('buyer', paymentUserSelect)
                .populate('seller', paymentUserSelect)
                .populate({
                    path: 'items.product',
                    select: paymentProductSelect,
                    populate: {
                        path: 'seller',
                        select: paymentUserSelect,
                    },
                })
                .sort({ createdAt: 1 })
                .lean()
            : [];

        const itemSubtotal = (payment.items || []).reduce((sum, item: any) => sum + (item.totalPrice || 0), 0);
        const totalPaid = roundCurrency(payment.amount / 100);
        const khaltiFee = roundCurrency(getResolvedKhaltiFeePaisa({
            fee: payment.fee,
            total_amount: typeof payment.khaltiResponse === 'object' ? (payment.khaltiResponse as any)?.total_amount : undefined,
            amount: payment.amount,
        }, payment.paymentType) / 100);
        const shippingFee = payment.paymentType === 'product'
            ? roundCurrency(Math.max(0, totalPaid - itemSubtotal))
            : 0;
        const sellerPayout = payment.paymentType === 'consultation'
            ? roundCurrency((payment.bookingId as any)?.consultantEarning || payment.sellers?.[0]?.amount || 0)
            : roundCurrency((payment.sellers || []).reduce((sum: number, seller: any) => sum + (seller.amount || 0), 0));
        const grossPlatformServiceCharge = payment.paymentType === 'consultation'
            ? roundCurrency(payment.serviceCharge || 0)
            : roundCurrency((payment.items || []).reduce((sum: number, item: any) => {
                const vendorTotal = typeof item.vendorTotalPrice === 'number'
                    ? item.vendorTotalPrice
                    : ((item.product && typeof item.product === 'object' && typeof item.product.price === 'number')
                        ? item.product.price * (item.quantity || 0)
                        : 0);
                return sum + ((item.totalPrice || 0) - vendorTotal);
            }, 0));
        const platformServiceCharge = roundCurrency(grossPlatformServiceCharge - khaltiFee);

        res.json({
            success: true,
            data: {
                payment,
                relatedOrders,
                summary: {
                    totalPaid,
                    khaltiFee,
                    netAfterKhalti: roundCurrency(totalPaid - khaltiFee),
                    itemSubtotal: roundCurrency(itemSubtotal),
                    shippingFee,
                    sellerPayout,
                    platformServiceCharge,
                },
            },
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get user's payments
// @route   GET /api/payments/my-payments
// @access  Private
export const getMyPayments = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const payments = await Payment.find({ buyer: req.user._id })
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            data: payments,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};
