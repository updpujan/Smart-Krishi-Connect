import { Response } from 'express';
import axios from 'axios';
import Payment from '../models/Payment.js';
import Order from '../models/Order.js';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import Subscription from '../models/Subscription.js';
import ExpertPackage from '../models/ExpertPackage.js';
import Booking from '../models/Booking.js';
import ChatMessage from '../models/ChatMessage.js';
import { AuthRequest } from '../middleware/auth.js';
import { createZoomMeeting } from '../utils/zoomService.js';
import PendingProductOrder from '../models/PendingProductOrder.js';
import mongoose from 'mongoose';

// Khalti API configuration
const KHALTI_SECRET_KEY = process.env.KHALTI_SECRET_KEY;
const KHALTI_API_URL = process.env.KHALTI_API_URL || 'https://dev.khalti.com/api/v2';
const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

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
                data: existingPayment,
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
                fee: lookupData.fee || 0,
                paymentType: 'consultation',
                status: 'Completed',
                payerPhone: mobile as string || lookupData.mobile,
                buyer: userId,
                buyerName: user.name,
                buyerEmail: user.email,
                buyerPhone: user.phone || '',
                sellers: [{
                    seller: merchantExtra.expertId,
                    sellerName: merchantExtra.expertName,
                    sellerEmail: expertUser?.email || 'N/A',
                    amount: lookupData.total_amount,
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
                    payment,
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

            const { shippingAddress, ordersBySeller } = pendingOrder;
            const sellerInfo = pendingOrder.sellerInfo as { [key: string]: { name: string; email: string; amount: number } };
            const orderId = pendingOrder.orderId;
            const createdOrders: any[] = [];
            const paymentItems: any[] = [];
            const paymentSellers: any[] = [];

            // Create orders for each seller
            for (const [sellerId, items] of Object.entries(ordersBySeller as { [key: string]: any[] })) {
                const sellerItems = items as any[];
                const sellerBaseAmount = sellerInfo[sellerId].amount;

                // Calculate total amount based on finalPrice (what customer paid for this seller)
                const sellerTotalAmount = sellerItems.reduce((sum, item) => {
                    return sum + (item.price * item.quantity);
                }, 0);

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
                payerPhone: mobile as string || lookupData.mobile,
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
                    payment,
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

        const payments = await Payment.find(query)
            .populate('buyer', 'name email')
            .populate('sellers.seller', 'name email')
            .populate('items.product', 'name images')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(Number(limit));

        const total = await Payment.countDocuments(query);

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
