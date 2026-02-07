import { Request, Response } from 'express';
import Product from '../models/Product.js';
import ProductReview from '../models/ProductReview.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Get all products
// @route   GET /api/products
// @access  Public
export const getProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { category, type, search } = req.query;
    // Exclude B2B from marketplace - only B2C and rental visible to public
    const query: any = { isAvailable: true, status: 'verified', type: { $in: ['B2C', 'rental'] } };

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

    if (!product) {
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

    const products = await Product.find({ seller: req.user._id })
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

    const { name, description, price, category, type, quantity, unit, location, rentalInfo, priceB2B, minQuantityB2B } = req.body;
    const files = req.files as Express.Multer.File[];
    const images = files ? files.map(file => file.path) : [];

    // Check if user has required role
    const sellerType = req.user.roles.includes('farmer') ? 'farmer' :
      req.user.roles.includes('organization') ? 'organization' : null;

    if (!sellerType) {
      res.status(403).json({
        success: false,
        message: 'Only farmers and organizations can create products',
      });
      return;
    }

    // Parse JSON strings if they exist (for multipart/form-data)
    let parsedLocation = location;
    let parsedRentalInfo = rentalInfo;

    if (typeof location === 'string') {
      try {
        parsedLocation = JSON.parse(location);
      } catch (e) {
        parsedLocation = location;
      }
    }

    if (typeof rentalInfo === 'string') {
      try {
        parsedRentalInfo = JSON.parse(rentalInfo);
      } catch (e) {
        parsedRentalInfo = rentalInfo;
      }
    }

    const product = await Product.create({
      name,
      description,
      price: parseFloat(price),
      category,
      type,
      images,
      seller: req.user._id,
      sellerType,
      quantity: quantity ? parseInt(quantity) : undefined,
      unit,
      location: parsedLocation,
      rentalInfo: type === 'rental' ? parsedRentalInfo : undefined,
      priceB2B: type === 'B2B' && priceB2B ? parseFloat(priceB2B) : undefined,
      minQuantityB2B: type === 'B2B' && minQuantityB2B ? parseInt(minQuantityB2B) : undefined,
    });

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

    // Check if user is the seller
    if (product.seller.toString() !== req.user._id.toString()) {
      res.status(403).json({
        success: false,
        message: 'Not authorized to update this product',
      });
      return;
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: updatedProduct,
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
    if (product.seller.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to delete this product',
      });
      return;
    }

    await Product.findByIdAndDelete(req.params.id);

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

    const { rating, comment } = req.body;
    const product = await Product.findById(req.params.id);

    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    if (product.seller.toString() === req.user._id.toString()) {
      res.status(400).json({ success: false, message: 'You cannot review your own product' });
      return;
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
          status: 'verified',
          type: { $in: ['B2C', 'rental'] },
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
    // Exclude B2B from marketplace
    const matchStage: any = { isAvailable: true, status: 'verified', type: { $in: ['B2C', 'rental'] } };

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
      {
        $group: {
          _id: { $toLower: '$name' },
          name: { $first: '$name' },
          count: { $sum: 1 },
          lowestPrice: { $min: '$price' },
          highestPrice: { $max: '$price' },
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
    const matchStage: any = { isAvailable: true, status: 'verified', type: 'B2B' };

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
          lowestPrice: { $min: '$price' },
          highestPrice: { $max: '$price' },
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

// @desc    Get Rental products grouped by name (for Rental marketplace)
// @route   GET /api/products/rentals/grouped
// @access  Public
export const getGroupedRentalProducts = async (req: Request, res: Response): Promise<void> => {
  try {
    const { category, search } = req.query;
    const matchStage: any = { isAvailable: true, status: 'verified', type: 'rental' };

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
          lowestPricePerHour: { $min: '$pricePerHour' },
          highestPricePerHour: { $max: '$pricePerHour' },
          lowestPricePerDay: { $min: '$pricePerDay' },
          highestPricePerDay: { $max: '$pricePerDay' },
          sampleImage: { $first: { $arrayElemAt: ['$images', 0] } },
          category: { $first: '$category' },
          type: { $first: '$type' },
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

// @desc    Get all Rental products by name (for Rental marketplace)
// @route   GET /api/products/rentals/by-name/:name
// @access  Public
export const getRentalProductsByName = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name } = req.params;

    if (!name) {
      res.status(400).json({ success: false, message: 'Product name is required' });
      return;
    }

    const products = await Product.find({
      name: { $regex: `^${name}$`, $options: 'i' },
      isAvailable: true,
      status: 'verified',
      type: 'rental',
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

    // Find all products with matching name (case-insensitive)
    const products = await Product.find({
      name: { $regex: `^${name}$`, $options: 'i' },
      isAvailable: true,
      status: 'verified',
      type: { $in: ['B2C', 'rental'] },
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
      status: 'verified',
      type: 'B2B',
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
    if (!req.user || req.user.role !== 'admin') {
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
    if (!req.user || req.user.role !== 'admin') {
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
