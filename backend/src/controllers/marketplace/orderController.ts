import { Response } from 'express';
import Order from '../../models/marketplace/Order.js';
import Cart from '../../models/marketplace/Cart.js';
import Product from '../../models/marketplace/Product.js';
import ProductRefundRequest from '../../models/marketplace/ProductRefundRequest.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';
import mongoose from 'mongoose';
import { allocateDeliveryCharges, getOrderBillingPatch, inferDeliveryChargeFromItems, roundCurrency } from '../../utils/orderBilling.js';

// Generate unique order ID
const generateOrderId = () => {
    return `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
};

const ensureOrderBillingDetails = async (order: any) => {
    const patch = getOrderBillingPatch(order);
    const patchEntries = Object.entries(patch);
    const shouldSave = patchEntries.length > 0;

    patchEntries.forEach(([key, value]) => {
        order[key] = value;
    });

    if (shouldSave) {
        await order.save();
    }

    return order;
};

// @desc    Create new order
// @route   POST /api/orders
// @access  Private
export const createOrder = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { shippingAddress, paymentMethod } = req.body;

        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        // Get user cart
        const cart = await Cart.findOne({ user: req.user._id }).populate('items.product');
        if (!cart || cart.items.length === 0) {
            res.status(400).json({ success: false, message: 'Cart is empty' });
            return;
        }

        // Group items by seller
        const ordersBySeller: { [key: string]: any[] } = {};
        const sellerIds = new Set<string>();

        // Validate products and check stock
        for (const item of cart.items) {
            const product = item.product as any; // Type assertion needed for populated field

            if (!product) continue;

            if (!product.isAvailable) {
                res.status(400).json({
                    success: false,
                    message: `Product ${product.name} is no longer available`
                });
                return;
            }

            if (product.quantity && product.quantity < item.quantity) {
                res.status(400).json({
                    success: false,
                    message: `Not enough stock for ${product.name}`
                });
                return;
            }

            // Group by seller
            const sellerId = product.seller.toString();
            sellerIds.add(sellerId);

            if (!ordersBySeller[sellerId]) {
                ordersBySeller[sellerId] = [];
            }

            ordersBySeller[sellerId].push({
                product: product._id,
                quantity: item.quantity,
                price: product.finalPrice || product.price // Use finalPrice if available
            });
        }

        const overallDeliveryCharge = inferDeliveryChargeFromItems(
            Object.values(ordersBySeller).flat()
        );
        const deliveryChargeBySeller = allocateDeliveryCharges(
            Array.from(sellerIds).map((sellerId) => ({
                key: sellerId,
                subtotal: ordersBySeller[sellerId].reduce((sum, item) => sum + (item.price * item.quantity), 0),
            })),
            overallDeliveryCharge,
        );

        // Create separate order for each seller
        const createdOrders = [];

        // Start transaction if possible (skipping for simplicity in this setup, but recommended)

        for (const sellerId of sellerIds) {
            const items = ordersBySeller[sellerId];
            const itemsTotal = items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
            const deliveryCharge = roundCurrency(deliveryChargeBySeller[sellerId] || 0);
            const totalAmount = roundCurrency(itemsTotal + deliveryCharge);

            const order = await Order.create({
                orderId: generateOrderId(),
                buyer: req.user._id,
                seller: sellerId,
                items,
                totalAmount,
                deliveryCharge,
                shippingAddress,
                paymentMethod: paymentMethod || 'cash_on_delivery',
                paymentStatus: paymentMethod === 'online' ? 'completed' : 'pending', // Dummy logic
                orderStatus: 'placed'
            });

            createdOrders.push(order);

            // Update product stock
            for (const item of items) {
                await Product.findByIdAndUpdate(item.product, {
                    $inc: { quantity: -item.quantity }
                });
            }
        }

        // Clear cart
        await Cart.findOneAndUpdate({ user: req.user._id }, { items: [] });

        res.status(201).json({
            success: true,
            message: 'Orders placed successfully',
            data: createdOrders,
            count: createdOrders.length
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get logged in user orders
// @route   GET /api/orders/my-orders
// @access  Private
export const getMyOrders = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const orders = await Order.find({ buyer: req.user._id })
            .populate('items.product', 'name images isRefundable type')
            .populate('seller', 'name organizationName')
            .sort({ createdAt: -1 });

        await Promise.all(orders.map((order) => ensureOrderBillingDetails(order)));

        res.json({
            success: true,
            data: orders,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get orders for seller (Farmer/Organization)
// @route   GET /api/orders/seller
// @access  Private/Farmer/Org
export const getSellerOrders = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const orders = await Order.find({ seller: req.user._id })
            .populate('items.product', 'name images isRefundable type')
            .populate('buyer', 'name email phone avatar')
            .sort({ createdAt: -1 });

        await Promise.all(orders.map((order) => ensureOrderBillingDetails(order)));

        // For each order, fetch refund information for each product
        const ordersWithRefunds = await Promise.all(
            orders.map(async (order) => {
                const orderObj = order.toObject();

                // Fetch refunds for each item in this order
                const itemsWithRefunds = await Promise.all(
                    orderObj.items.map(async (item: any) => {
                        const refund = await ProductRefundRequest.findOne({
                            order: order._id,
                            product: item.product._id,
                            status: { $in: ['approved', 'processing'] }
                        }).populate('buyer', 'name email');

                        return {
                            ...item,
                            refund: refund || null
                        };
                    })
                );

                return {
                    ...orderObj,
                    items: itemsWithRefunds
                };
            })
        );

        res.json({
            success: true,
            data: ordersWithRefunds,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get order by ID
// @route   GET /api/orders/:id
// @access  Private
export const getOrderById = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const order = await Order.findById(req.params.id)
            .populate('items.product')
            .populate('buyer', 'name email phone address deliveryAddress')
            .populate('seller', 'name email phone organizationName address deliveryAddress location');

        if (!order) {
            res.status(404).json({ success: false, message: 'Order not found' });
            return;
        }

        // Check permission (only buyer or seller can view)
        if (order.buyer._id.toString() !== req.user?._id.toString() &&
            order.seller._id.toString() !== req.user?._id.toString() &&
            req.user?.role !== 'admin') {
            res.status(403).json({ success: false, message: 'Not authorized to view this order' });
            return;
        }

        await ensureOrderBillingDetails(order);

        res.json({
            success: true,
            data: order,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Update order status
// @route   PUT /api/orders/:id/status
// @access  Private/Seller
export const updateOrderStatus = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { status } = req.body;

        if (!['processing', 'shipped', 'delivered', 'cancelled', 'refunded'].includes(status)) {
            res.status(400).json({ success: false, message: 'Invalid status' });
            return;
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            res.status(404).json({ success: false, message: 'Order not found' });
            return;
        }

        // Verify authorized seller
        if (order.seller.toString() !== req.user?._id.toString() && req.user?.role !== 'admin') {
            res.status(403).json({ success: false, message: 'Not authorized to update this order' });
            return;
        }

        order.orderStatus = status;
        if (status === 'delivered') {
            order.deliveredAt = new Date();
            // For COD: payment is completed only when delivered and cash received
            if (order.paymentMethod === 'khalti') {
                order.paymentStatus = 'completed';
            }
            // For cash_on_delivery: paymentStatus stays 'pending' until vendor confirms cash received
        }

        await order.save();

        res.json({
            success: true,
            message: 'Order status updated',
            data: order,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Confirm cash received for COD orders
// @route   PUT /api/orders/:id/confirm-cash
// @access  Private/Seller
export const confirmCashReceived = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const order = await Order.findById(req.params.id);

        if (!order) {
            res.status(404).json({ success: false, message: 'Order not found' });
            return;
        }

        if (order.seller.toString() !== req.user?._id.toString() && req.user?.role !== 'admin') {
            res.status(403).json({ success: false, message: 'Not authorized' });
            return;
        }

        if (order.paymentMethod !== 'cash_on_delivery') {
            res.status(400).json({ success: false, message: 'This is not a cash on delivery order' });
            return;
        }

        if (order.orderStatus !== 'delivered') {
            res.status(400).json({ success: false, message: 'Order must be delivered before confirming cash received' });
            return;
        }

        order.paymentStatus = 'completed';
        await order.save();

        res.json({
            success: true,
            message: 'Cash received confirmed',
            data: order,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Get all orders (Admin)
// @route   GET /api/orders/admin/all
// @access  Private/Admin
export const getAllOrders = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user || req.user.role !== 'admin') {
            res.status(403).json({ success: false, message: 'Not authorized' });
            return;
        }

        const orders = await Order.find({})
            .populate('items.product', 'name images price isRefundable')
            .populate('buyer', 'name email phone')
            .populate('seller', 'name email organizationName')
            .sort({ createdAt: -1 });

        await Promise.all(orders.map((order) => ensureOrderBillingDetails(order)));

        res.json({ success: true, data: orders });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};
