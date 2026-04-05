import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Product from '../../models/marketplace/Product.js';
import ProductReview from '../../models/marketplace/ProductReview.js';
import Order from '../../models/marketplace/Order.js';
import ProductRefundRequest from '../../models/marketplace/ProductRefundRequest.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

/** Convert a Mongoose ObjectId (or string) to a plain string for safe comparison. */
const toId = (val: mongoose.Types.ObjectId | string): string =>
  typeof val === 'string' ? val : val.toHexString();

// @desc    Get all products
// @route   GET /api/products
// @access  Public
export const getProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { category, type, search } = req.query;
    const query: any = { isAvailable: true, isDisabled: false, isDeleted: false, status: 'verified', type: { $in: ['B2C'] } };

    if (category) query.category = category;
    if (type) query.type = type;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const products = await Product.find(query)
      .populate('seller', 'name email phone organizationName')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
export const getProduct = async (req: Request, res: Response): Promise<void> => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('seller', 'name email phone organizationName');
    if (!product || product.isDeleted || product.isDisabled || !product.isAvailable || product.status !== 'verified') {
      res.status(404).json({
        success: false,
        message: 'Product not found',
      });
      return;
    }

    res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get products by seller (Authenticated)
// @route   GET /api/products/seller/my-products
// @access  Private (Seller)
export const getSellerProducts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const products = await Product.find({ seller: req.user._id, isDeleted: false })
      .sort({ createdAt: -1 });

    res.json({ success: true, data: products });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Create product
// @route   POST /api/products
// @access  Private (Farmer/Organization)
export const createProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { name, description, price, category, customCategory, type, quantity, unit, priceB2B, minQuantityB2B, isRefundable } = req.body;
    const files = req.files as Express.Multer.File[];
    const images = files ? files.map(file => file.path) : [];

    if (images.length === 0) {
      res.status(400).json({
        success: false,
        message: 'Please upload at least one product image',
      });
      return;
    }

    // Check if user has required role
    let sellerType: string | null = null;
    if (req.user.roles.includes('farmer')) {
      sellerType = 'farmer';
    } else if (req.user.roles.includes('organization')) {
      sellerType = 'organization';
    }

    if (!sellerType) {
      res.status(403).json({
        success: false,
        message: 'Only farmers and organizations can create products',
      });
      return;
    }

    // Use new + save to trigger pre-save hook for serviceCharge/finalPrice calculation
    const product = new Product({
      name,
      description,
      price: Number.parseFloat(price),
      category,
      customCategory: category === 'other' && customCategory ? customCategory : undefined,
      type,
      images,
      seller: req.user._id,
      sellerType,
      quantity: quantity ? Number.parseInt(quantity) : undefined,
      unit: unit || undefined,
      priceB2B: type === 'B2B' && priceB2B ? Number.parseFloat(priceB2B) : undefined,
      minQuantityB2B: type === 'B2B' && minQuantityB2B ? Number.parseInt(minQuantityB2B) : undefined,
      isRefundable: isRefundable === 'true' || isRefundable === true,
      pendingReason: 'new',
    });
    await product.save(); // triggers pre-save hook for serviceCharge/finalPrice

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Update product
// @route   PUT /api/products/:id
// @access  Private
export const updateProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product not found',
      });
      return;
    }

    const updateData: any = { ...req.body };

    // Check if user is the seller
    if (toId(product.seller) !== toId(req.user._id)) {
      res.status(403).json({
        success: false,
        message: 'Not authorized to update this product',
      });
      return;
    }

    // Handle new images if uploaded
    const files = req.files as Express.Multer.File[] | undefined;
    if (files && files.length > 0) {
      const newImages = files.map(file => file.path);
      // If existingImages sent, keep those + add new
      let existingImages: string[] = [];
      if (req.body.existingImages) {
        existingImages = Array.isArray(req.body.existingImages) ? req.body.existingImages : [req.body.existingImages];
      }
      product.images = [...existingImages, ...newImages];
      delete updateData.existingImages;
    } else if (req.body.existingImages) {
      product.images = Array.isArray(req.body.existingImages) ? req.body.existingImages : [req.body.existingImages];
      delete updateData.existingImages;
    }

    // Snapshot current values before applying updates (for rollback on rejection)
    const snapshot: any = {
      name: product.name,
      description: product.description,
      price: product.price,
      category: product.category,
      type: product.type,
      images: [...product.images],
      quantity: product.quantity,
      unit: product.unit,
      priceB2B: (product as any).priceB2B,
      minQuantityB2B: (product as any).minQuantityB2B,
      isRefundable: product.isRefundable,
    };

    // Detect if only quantity changed (restock) vs other fields (edit)
    const nonQuantityKeys = Object.keys(updateData).filter(
      k => !['quantity', 'existingImages', 'images'].includes(k)
    );
    const hasNewImages = files && files.length > 0;
    const isRestockOnly = nonQuantityKeys.length === 0 && !hasNewImages && updateData.quantity !== undefined;

    // Use findById + save to trigger pre-save hook for serviceCharge/finalPrice
    Object.keys(updateData).forEach(key => {
      if (key === 'images' || key === 'existingImages') return; // already handled
      if (key === 'isRefundable') {
        (product as any)[key] = updateData[key] === 'true' || updateData[key] === true;
      } else if (key === 'price' || key === 'priceB2B') {
        (product as any)[key] = Number.parseFloat(updateData[key]);
      } else if (key === 'quantity' || key === 'minQuantityB2B') {
        (product as any)[key] = Number.parseInt(updateData[key]);
      } else {
        (product as any)[key] = updateData[key];
      }
    });

    // Reset status to pending so admin must re-verify after edit
    product.status = 'pending';
    product.rejectionReason = undefined;
    product.reviewedBy = undefined;
    product.reviewedAt = undefined;
    (product as any).previousValues = snapshot;
    (product as any).pendingReason = isRestockOnly ? 'restock' : 'edit';
    
    await product.save(); // triggers pre-save hook if price changed

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Private
export const deleteProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404).json({
        success: false,
        message: 'Product not found',
      });
      return;
    }

    // Check if user is the seller or admin
    if (`${product.seller}` !== `${req.user._id}` && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to delete this product',
      });
      return;
    }

    // Soft-delete: mark as deleted, hide from vendor market but visible to admin
    product.isDeleted = true;
    product.isAvailable = false;
    product.deletedBy = req.user!._id;
    product.deletedAt = new Date();
    product.deletionReason = product.deletionReason || 'Deleted by owner';
    await product.save();

    res.json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
// @desc    Create product review
// @route   POST /api/products/:id/reviews
// @access  Private
export const createReview = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { rating, comment, orderId } = req.body;
    const product = await Product.findById(req.params.id);

    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    if (`${product.seller}` === `${req.user._id}`) {
      res.status(400).json({ success: false, message: 'You cannot review your own product' });
      return;
    }

    // Check if user actually purchased this product and it was delivered
    const order = await Order.findOne({
      _id: orderId,
      buyer: req.user._id,
      'items.product': req.params.id,
      orderStatus: 'delivered',
    });

    if (!order) {
      res.status(400).json({ success: false, message: 'You can only review products you have purchased and received' });
      return;
    }

    // Check 3-day review window from delivery
    if (order.deliveredAt) {
      const threeDaysAfterDelivery = new Date(order.deliveredAt);
      threeDaysAfterDelivery.setDate(threeDaysAfterDelivery.getDate() + 3);
      if (new Date() > threeDaysAfterDelivery) {
        res.status(400).json({ success: false, message: 'Review window has expired (3 days after delivery)' });
        return;
      }
    }

    const alreadyReviewed = await ProductReview.findOne({
      product: req.params.id,
      user: req.user._id,
    });

    if (alreadyReviewed) {
      res.status(400).json({ success: false, message: 'Product already reviewed' });
      return;
    }

    await ProductReview.create({
      product: req.params.id,
      user: req.user._id,
      rating: Number(rating),
      comment,
    });

    // Recalculate average rating
    const reviews = await ProductReview.find({ product: req.params.id });
    product.numReviews = reviews.length;
    product.averageRating = reviews.reduce((acc, item) => item.rating + acc, 0) / reviews.length;

    await product.save();

    res.status(201).json({ success: true, message: 'Review added' });

  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get product reviews
// @route   GET /api/products/:id/reviews
// @access  Public
export const getReviews = async (req: Request, res: Response): Promise<void> => {
  try {
    const reviews = await ProductReview.find({ product: req.params.id })
      .populate('user', 'name avatar')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: reviews });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get product name suggestions (autocomplete)
// @route   GET /api/products/suggestions
// @access  Public
export const getProductNameSuggestions = async (req: Request, res: Response): Promise<void> => {
  try {
    const { query } = req.query;

    if (!query || typeof query !== 'string' || query.length < 2) {
      res.json({ success: true, data: [] });
      return;
    }

    // Find distinct product names that match the query (case-insensitive)
    const suggestions = await Product.aggregate([
      {
        $match: {
          name: { $regex: query, $options: 'i' },
          isAvailable: true,
          isDisabled: false,
          isDeleted: false,
          status: 'verified',
          type: { $in: ['B2C'] },
        },
      },
      {
        $group: {
          _id: { $toLower: '$name' },
          name: { $first: '$name' },
        },
      },
      { $limit: 10 },
      { $sort: { name: 1 } },
    ]);

    res.json({
      success: true,
      data: suggestions.map((s) => s.name),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get products grouped by name
// @route   GET /api/products/grouped
// @access  Public
export const getGroupedProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { category, type, search } = req.query;
    // Exclude B2B from marketplace, exclude out-of-stock products (quantity 0)
    const matchStage: any = { isAvailable: true, isDisabled: false, isDeleted: false, status: 'verified', type: { $in: ['B2C'] }, quantity: { $gt: 0 } };
 
    if (category) matchStage.category = category;
    if (type) matchStage.type = type;
    if (search) {
      matchStage.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const groupedProducts = await Product.aggregate([
      { $match: matchStage },
      { $sort: { createdAt: 1 } },
      {
        $group: {
          _id: { $toLower: '$name' },
          name: { $first: '$name' },
          count: { $sum: 1 },
          lowestPrice: { $min: { $ifNull: ['$finalPrice', '$price'] } },
          highestPrice: { $max: { $ifNull: ['$finalPrice', '$price'] } },
          sampleImage: { $first: { $arrayElemAt: ['$images', 0] } },
          category: { $first: '$category' },
          type: { $first: '$type' },
          totalQuantity: { $sum: { $ifNull: ['$quantity', 0] } },
        },
      },
      { $sort: { count: -1, name: 1 } },
    ]);

    res.json({
      success: true,
      data: groupedProducts,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get B2B products grouped by name (for B2B marketplace)
// @route   GET /api/products/b2b/grouped
// @access  Public
export const getGroupedB2BProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { category, search } = req.query;
    const matchStage: any = { isAvailable: true, isDisabled: false, isDeleted: false, status: 'verified', type: 'B2B', quantity: { $gt: 0 } };

    if (category) matchStage.category = category;
    if (search) {
      matchStage.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const groupedProducts = await Product.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: { $toLower: '$name' },
          name: { $first: '$name' },
          count: { $sum: 1 },
          lowestPrice: { $min: { $ifNull: ['$finalPrice', '$price'] } },
          highestPrice: { $max: { $ifNull: ['$finalPrice', '$price'] } },
          sampleImage: { $first: { $arrayElemAt: ['$images', 0] } },
          category: { $first: '$category' },
          type: { $first: '$type' },
          totalQuantity: { $sum: { $ifNull: ['$quantity', 0] } },
          minOrderQty: { $min: '$minQuantityB2B' },
        },
      },
      { $sort: { count: -1, name: 1 } },
    ]);

    res.json({
      success: true,
      data: groupedProducts,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get all products by name
// @route   GET /api/products/by-name/:name
// @access  Public
export const getProductsByName = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name } = req.params;

    if (!name) {
      res.status(400).json({ success: false, message: 'Product name is required' });
      return;
    }

    // Find all products with matching name (case-insensitive), exclude out-of-stock
    const products = await Product.find({
      name: { $regex: `^${name}$`, $options: 'i' },
      isAvailable: true,
      isDisabled: false,
      isDeleted: false,
      status: 'verified',
      type: { $in: ['B2C'] },
      quantity: { $gt: 0 },
    })
      .populate('seller', 'name email phone organizationName')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: products,
      productName: name,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get all B2B products by name (for B2B marketplace)
// @route   GET /api/products/b2b/by-name/:name
// @access  Public
export const getB2BProductsByName = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name } = req.params;

    if (!name) {
      res.status(400).json({ success: false, message: 'Product name is required' });
      return;
    }

    const products = await Product.find({
      name: { $regex: `^${name}$`, $options: 'i' },
      isAvailable: true,
      isDisabled: false,
      isDeleted: false,
      status: 'verified',
      type: 'B2B',
      quantity: { $gt: 0 },
    })
      .populate('seller', 'name email phone organizationName')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: products,
      productName: name,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get all products for admin review
// @route   GET /api/products/admin/pending
// @access  Private (Admin)
export const getPendingProducts = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const { status } = req.query;
    const query: any = {};

    if (status && ['pending', 'verified', 'rejected'].includes(status as string)) {
      query.status = status;
    }

    const products = await Product.find(query)
      .populate('seller', 'name email phone organizationName')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: products });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Verify (approve/reject) a product
// @route   PUT /api/products/admin/:id/review
// @access  Private (Admin)
export const verifyProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const { status, rejectionReason } = req.body;

    if (!status || !['verified', 'rejected'].includes(status)) {
      res.status(400).json({ success: false, message: 'Valid status (verified/rejected) is required' });
      return;
    }

    const product = await Product.findById(req.params.id);

    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    product.status = status;
    product.reviewedBy = req.user._id;
    product.reviewedAt = new Date();

    if (status === 'rejected' && rejectionReason) {
      product.rejectionReason = rejectionReason;
    } else {
      product.rejectionReason = undefined;
    }

    await product.save();

    const updatedProduct = await Product.findById(req.params.id)
      .populate('seller', 'name email phone organizationName')
      .populate('reviewedBy', 'name email');

    res.json({
      success: true,
      message: `Product ${status === 'verified' ? 'approved' : 'rejected'} successfully`,
      data: updatedProduct,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Toggle product disabled status
// @route   PUT /api/products/:id/toggle-disable
// @access  Private (Seller)
export const toggleDisableProduct = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    if (`${product.seller}` !== `${req.user._id}`) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    if (product.isDeleted) {
      res.status(400).json({ success: false, message: 'Cannot change a deleted product' });
      return;
    }

    product.isDisabled = !product.isDisabled;
    if (product.isDisabled) {
      product.isAvailable = false;
      product.disabledBy = req.user._id;
      product.disabledAt = new Date();
      product.disabledReason = typeof req.body?.reason === 'string' && req.body.reason.trim()
        ? req.body.reason.trim()
        : 'Disabled by owner';
    } else {
      product.isAvailable = true;
      product.disabledBy = undefined;
      product.disabledAt = undefined;
      product.disabledReason = undefined;
    }
    await product.save();

    res.json({
      success: true,
      message: product.isDisabled ? 'Product disabled - hidden from market' : 'Product enabled - visible in market',
      data: product,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Request product refund
// @route   POST /api/products/refund-request
// @access  Private (Buyer)
export const createRefundRequest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const { orderId, productId, reason } = req.body;

    const order = await Order.findById(orderId);
    if (!order) {
      res.status(404).json({ success: false, message: 'Order not found' });
      return;
    }

    if (`${order.buyer}` !== `${req.user._id}`) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    if (order.orderStatus !== 'delivered') {
      res.status(400).json({ success: false, message: 'Order must be delivered before requesting refund' });
      return;
    }

    // Check 3-day refund window
    if (order.deliveredAt) {
      const threeDays = new Date(order.deliveredAt);
      threeDays.setDate(threeDays.getDate() + 3);
      if (new Date() > threeDays) {
        res.status(400).json({ success: false, message: 'Refund window has expired (3 days after delivery)' });
        return;
      }
    }

    const product = await Product.findById(productId);
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    if (!product.isRefundable) {
      res.status(400).json({ success: false, message: 'This product is non-refundable' });
      return;
    }

    // Check if already requested
    const existing = await ProductRefundRequest.findOne({ order: orderId, product: productId, buyer: req.user._id });
    if (existing) {
      res.status(400).json({ success: false, message: 'Refund already requested for this item' });
      return;
    }

    const orderItem = order.items.find((item: any) => item.product.toString() === productId);
    if (!orderItem) {
      res.status(400).json({ success: false, message: 'Product not found in this order' });
      return;
    }

    const refundRequest = await ProductRefundRequest.create({
      order: orderId,
      product: productId,
      buyer: req.user._id,
      seller: order.seller,
      amount: orderItem.price * orderItem.quantity,
      reason,
      proofImage: req.file ? req.file.path : undefined,
    });

    res.status(201).json({ success: true, message: 'Refund request submitted', data: refundRequest });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get all product refund requests (Admin)
// @route   GET /api/products/admin/refund-requests
// @access  Private (Admin)
export const getRefundRequests = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const { status } = req.query;
    const query: any = {};
    if (status) query.status = status;

    const requests = await ProductRefundRequest.find(query)
      .populate('order', 'orderId totalAmount paymentMethod orderStatus')
      .populate('product', 'name images price serviceCharge finalPrice')
      .populate('buyer', 'name email phone')
      .populate('seller', 'name email organizationName')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: requests });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Admin approve/reject product refund request
// @route   PUT /api/products/admin/refund-requests/:id
// @access  Private (Admin)
export const handleRefundRequest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (req.user?.role !== 'admin') {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const { status, adminNote } = req.body;
    if (!['processing', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid status' });
      return;
    }

    const refundReq = await ProductRefundRequest.findById(req.params.id);
    if (!refundReq) {
      res.status(404).json({ success: false, message: 'Refund request not found' });
      return;
    }

    // Validate state transitions
    if (status === 'processing' && refundReq.status !== 'pending') {
      res.status(400).json({ success: false, message: 'Can only mark as processing from pending state' });
      return;
    }
    if ((status === 'approved' || status === 'rejected') && !['pending', 'processing'].includes(refundReq.status)) {
      res.status(400).json({ success: false, message: 'Request is already finalised' });
      return;
    }

    refundReq.status = status;
    if (adminNote !== undefined) refundReq.adminNote = adminNote;

    // Only stamp reviewer on final decisions
    if (status === 'approved' || status === 'rejected') {
      refundReq.reviewedBy = req.user._id;
      refundReq.reviewedAt = new Date();
    }

    await refundReq.save();

    // If approved, update order payment status and order status to refunded
    if (status === 'approved') {
      await Order.findByIdAndUpdate(refundReq.order, {
        paymentStatus: 'refunded',
        orderStatus: 'refunded'
      });
    }

    res.json({ success: true, message: `Refund request ${status}`, data: refundReq });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};

// @desc    Get my refund requests (Buyer)
// @route   GET /api/products/my-refund-requests
// @access  Private
export const getMyRefundRequests = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: 'Not authenticated' });
      return;
    }

    const requests = await ProductRefundRequest.find({ buyer: req.user._id })
      .populate('order', 'orderId totalAmount')
      .populate('product', 'name images')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: requests });
  } catch (error) {
    res.status(500).json({ success: false, message: (error as Error).message });
  }
};
