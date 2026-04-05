import { Response } from 'express';
import Cart from '../../models/marketplace/Cart.js';
import Product from '../../models/marketplace/Product.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// @desc    Get user cart
// @route   GET /api/cart
// @access  Private
export const getCart = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        let cart = await Cart.findOne({ user: req.user._id }).populate({
            path: 'items.product',
            select: 'name price images seller sellerType quantity unit description type minQuantityB2B priceB2B',
        });

        if (!cart) {
            cart = await Cart.create({ user: req.user._id, items: [] });
        }

        // Filter out null products (deleted products)
        cart.items = cart.items.filter(item => item.product);

        res.json({
            success: true,
            data: cart,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Add item to cart
// @route   POST /api/cart
// @access  Private
export const addToCart = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { productId, quantity = 1 } = req.body;

        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const product = await Product.findById(productId);
        if (!product) {
            res.status(404).json({ success: false, message: 'Product not found' });
            return;
        }

        if (!product.isAvailable) {
            res.status(400).json({ success: false, message: 'Product is not available' });
            return;
        }

        // Check stock availability
        if (product.quantity !== undefined && product.quantity !== null) {
            if (product.quantity <= 0) {
                res.status(400).json({ success: false, message: 'Product is out of stock' });
                return;
            }
            if (product.quantity < quantity) {
                res.status(400).json({ success: false, message: `Only ${product.quantity} items available in stock` });
                return;
            }
        }

        // B2B minimum quantity check
        if (product.type === 'B2B' && product.minQuantityB2B && quantity < product.minQuantityB2B) {
            res.status(400).json({ success: false, message: `Minimum order quantity for this B2B product is ${product.minQuantityB2B}` });
            return;
        }

        let cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            cart = await Cart.create({ user: req.user._id, items: [] });
        }

        const existingItemIndex = cart.items.findIndex(
            (item) => item.product.toString() === productId
        );

        if (existingItemIndex > -1) {
            const newQty = cart.items[existingItemIndex].quantity + quantity;
            // Check total cart qty against stock
            if (product.quantity !== undefined && product.quantity !== null && newQty > product.quantity) {
                res.status(400).json({ success: false, message: `Cannot add more. Only ${product.quantity} available in stock` });
                return;
            }
            cart.items[existingItemIndex].quantity = newQty;
        } else {
            cart.items.push({
                product: product._id as any,
                quantity,
                price: product.finalPrice || product.price // Store finalPrice at time of adding
            });
        }

        await cart.save();

        // Populate for response
        await cart.populate({
            path: 'items.product',
            select: 'name price images seller sellerType quantity unit type minQuantityB2B priceB2B',
        });

        res.json({
            success: true,
            data: cart,
            message: 'Item added to cart',
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Update cart item quantity
// @route   PUT /api/cart/:productId
// @access  Private
export const updateCartItem = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { productId } = req.params;
        const { quantity } = req.body;

        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        if (quantity < 1) {
            res.status(400).json({ success: false, message: 'Quantity must be at least 1' });
            return;
        }

        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            res.status(404).json({ success: false, message: 'Cart not found' });
            return;
        }

        const itemIndex = cart.items.findIndex((item) => item.product.toString() === productId);
        if (itemIndex === -1) {
            res.status(404).json({ success: false, message: 'Item not found in cart' });
            return;
        }

        // Check stock
        const product = await Product.findById(productId);
        if (!product) {
            res.status(404).json({ success: false, message: 'Product not found' });
            return;
        }

        if (product.quantity !== undefined && product.quantity !== null && product.quantity < quantity) {
            res.status(400).json({ success: false, message: `Only ${product.quantity} items available in stock` });
            return;
        }

        // B2B minimum quantity check
        if (product.type === 'B2B' && product.minQuantityB2B && quantity < product.minQuantityB2B) {
            res.status(400).json({ success: false, message: `Minimum order quantity for this B2B product is ${product.minQuantityB2B}` });
            return;
        }

        cart.items[itemIndex].quantity = quantity;
        await cart.save();

        await cart.populate({
            path: 'items.product',
            select: 'name price images seller sellerType quantity unit type minQuantityB2B priceB2B',
        });

        res.json({
            success: true,
            data: cart,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Remove item from cart
// @route   DELETE /api/cart/:productId
// @access  Private
export const removeFromCart = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        const { productId } = req.params;

        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const cart = await Cart.findOne({ user: req.user._id });
        if (!cart) {
            res.status(404).json({ success: false, message: 'Cart not found' });
            return;
        }

        cart.items = cart.items.filter((item) => item.product.toString() !== productId);
        await cart.save();

        await cart.populate({
            path: 'items.product',
            select: 'name price images seller sellerType quantity unit type minQuantityB2B priceB2B',
        });

        res.json({
            success: true,
            data: cart,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};

// @desc    Clear cart
// @route   DELETE /api/cart
// @access  Private
export const clearCart = async (req: AuthRequest, res: Response): Promise<void> => {
    try {
        if (!req.user) {
            res.status(401).json({ success: false, message: 'Not authenticated' });
            return;
        }

        const cart = await Cart.findOne({ user: req.user._id });
        if (cart) {
            cart.items = [];
            await cart.save();
        }

        res.json({
            success: true,
            message: 'Cart cleared',
            data: cart,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: (error as Error).message });
    }
};
