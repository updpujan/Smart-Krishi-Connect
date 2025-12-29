import { Request, Response } from 'express';
import Field from '../models/Field.js';
import Crop from '../models/Crop.js';
import FarmExpense from '../models/FarmExpense.js';
import FarmRevenue from '../models/FarmRevenue.js';
import WeatherRecord from '../models/WeatherRecord.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Get dashboard analytics
// @route   GET /api/farm/dashboard
// @access  Private (Farmer)
export const getDashboardAnalytics = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    if (!req.user.roles.includes('farmer')) {
      res.status(403).json({
        success: false,
        message: 'Only farmers can access farm dashboard',
      });
      return;
    }

    const farmerId = req.user._id;
    const currentYear = new Date().getFullYear();
    const startOfYear = new Date(currentYear, 0, 1);
    const endOfYear = new Date(currentYear, 11, 31);

    // Get summary statistics
    const totalFields = await Field.countDocuments({ farmer: farmerId, isActive: true });
    const totalCrops = await Crop.countDocuments({ farmer: farmerId });
    const activeCrops = await Crop.countDocuments({ farmer: farmerId, status: { $in: ['planted', 'growing', 'harvesting'] } });
    const harvestedCrops = await Crop.countDocuments({ farmer: farmerId, status: 'harvested' });

    // Financial analytics
    const totalExpenses = await FarmExpense.aggregate([
      { $match: { farmer: farmerId, date: { $gte: startOfYear, $lte: endOfYear } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const totalRevenue = await FarmRevenue.aggregate([
      { $match: { farmer: farmerId, date: { $gte: startOfYear, $lte: endOfYear } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    // Expenses by category
    const expensesByCategory = await FarmExpense.aggregate([
      { $match: { farmer: farmerId, date: { $gte: startOfYear, $lte: endOfYear } } },
      { $group: { _id: '$category', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } }
    ]);

    // Revenue by source
    const revenueBySource = await FarmRevenue.aggregate([
      { $match: { farmer: farmerId, date: { $gte: startOfYear, $lte: endOfYear } } },
      { $group: { _id: '$source', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } }
    ]);

    // Monthly expenses (last 12 months)
    const monthlyExpenses = await FarmExpense.aggregate([
      {
        $match: {
          farmer: farmerId,
          date: { $gte: new Date(new Date().setMonth(new Date().getMonth() - 11)) }
        }
      },
      {
        $group: {
          _id: { year: { $year: '$date' }, month: { $month: '$date' } },
          total: { $sum: '$amount' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // Monthly revenue (last 12 months)
    const monthlyRevenue = await FarmRevenue.aggregate([
      {
        $match: {
          farmer: farmerId,
          date: { $gte: new Date(new Date().setMonth(new Date().getMonth() - 11)) }
        }
      },
      {
        $group: {
          _id: { year: { $year: '$date' }, month: { $month: '$date' } },
          total: { $sum: '$amount' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } }
    ]);

    // Crop yield by crop type
    const cropYield = await Crop.aggregate([
      { $match: { farmer: farmerId, status: 'harvested', yield: { $exists: true, $gt: 0 } } },
      { $group: { _id: '$name', totalYield: { $sum: '$yield' }, count: { $sum: 1 } } },
      { $sort: { totalYield: -1 } },
      { $limit: 10 }
    ]);

    // Field utilization
    const fields = await Field.find({ farmer: farmerId, isActive: true });
    const fieldUtilization = await Crop.aggregate([
      { $match: { farmer: farmerId, status: { $in: ['planted', 'growing', 'harvesting'] } } },
      { $group: { _id: '$field', totalArea: { $sum: '$area' } } }
    ]);

    // Weather data (last 30 days)
    const weatherData = await WeatherRecord.find({
      farmer: farmerId,
      date: { $gte: new Date(new Date().setDate(new Date().getDate() - 30)) }
    })
      .sort({ date: 1 })
      .limit(30);

    // Crop status distribution
    const cropStatusDistribution = await Crop.aggregate([
      { $match: { farmer: farmerId } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);

    res.json({
      success: true,
      data: {
        summary: {
          totalFields,
          totalCrops,
          activeCrops,
          harvestedCrops,
          totalExpenses: totalExpenses[0]?.total || 0,
          totalRevenue: totalRevenue[0]?.total || 0,
          profit: (totalRevenue[0]?.total || 0) - (totalExpenses[0]?.total || 0),
        },
        expensesByCategory,
        revenueBySource,
        monthlyExpenses,
        monthlyRevenue,
        cropYield,
        fieldUtilization,
        weatherData,
        cropStatusDistribution,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get all fields
// @route   GET /api/farm/fields
// @access  Private (Farmer)
export const getFields = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const fields = await Field.find({ farmer: req.user._id, isActive: true })
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: fields,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create field
// @route   POST /api/farm/fields
// @access  Private (Farmer)
export const createField = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const field = await Field.create({
      ...req.body,
      farmer: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: 'Field created successfully',
      data: field,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get all crops
// @route   GET /api/farm/crops
// @access  Private (Farmer)
export const getCrops = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const crops = await Crop.find({ farmer: req.user._id })
      .populate('field', 'name area')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: crops,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create crop
// @route   POST /api/farm/crops
// @access  Private (Farmer)
export const createCrop = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const crop = await Crop.create({
      ...req.body,
      farmer: req.user._id,
    });

    const populatedCrop = await Crop.findById(crop._id)
      .populate('field', 'name area');

    res.status(201).json({
      success: true,
      message: 'Crop created successfully',
      data: populatedCrop,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get expenses
// @route   GET /api/farm/expenses
// @access  Private (Farmer)
export const getExpenses = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const expenses = await FarmExpense.find({ farmer: req.user._id })
      .populate('field', 'name')
      .populate('crop', 'name')
      .sort({ date: -1 });

    res.json({
      success: true,
      data: expenses,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create expense
// @route   POST /api/farm/expenses
// @access  Private (Farmer)
export const createExpense = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const expense = await FarmExpense.create({
      ...req.body,
      farmer: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: 'Expense recorded successfully',
      data: expense,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get revenue
// @route   GET /api/farm/revenue
// @access  Private (Farmer)
export const getRevenue = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const revenue = await FarmRevenue.find({ farmer: req.user._id })
      .populate('crop', 'name')
      .populate('product', 'name')
      .sort({ date: -1 });

    res.json({
      success: true,
      data: revenue,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create revenue
// @route   POST /api/farm/revenue
// @access  Private (Farmer)
export const createRevenue = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const revenue = await FarmRevenue.create({
      ...req.body,
      farmer: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: 'Revenue recorded successfully',
      data: revenue,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get weather records
// @route   GET /api/farm/weather
// @access  Private (Farmer)
export const getWeatherRecords = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const weather = await WeatherRecord.find({ farmer: req.user._id })
      .populate('field', 'name')
      .sort({ date: -1 })
      .limit(100);

    res.json({
      success: true,
      data: weather,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create weather record
// @route   POST /api/farm/weather
// @access  Private (Farmer)
export const createWeatherRecord = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const weather = await WeatherRecord.create({
      ...req.body,
      farmer: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: 'Weather record created successfully',
      data: weather,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

