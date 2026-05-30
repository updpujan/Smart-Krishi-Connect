import { Response } from 'express';
import Field from '../../models/personal-farm-dashboard/Field.js';
import Crop from '../../models/personal-farm-dashboard/Crop.js';
import FarmCalendarEvent from '../../models/personal-farm-dashboard/FarmCalendarEvent.js';
import SoilTest from '../../models/personal-farm-dashboard/SoilTest.js';
import WeatherRecord from '../../models/weather/WeatherRecord.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

const allowedCropStatuses = ['planted', 'growing', 'harvesting', 'harvested', 'failed'] as const;

const toOptionalTrimmedString = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

const toOptionalNumber = (value: unknown): number | undefined => {
  if (value === '' || value === null || value === undefined) return undefined;

  const parsed = Number(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

const buildFieldPayload = (body: Record<string, any>) => {
  const location = {
    latitude: toOptionalNumber(body.location?.latitude),
    longitude: toOptionalNumber(body.location?.longitude),
    name: toOptionalTrimmedString(body.location?.name),
    address: toOptionalTrimmedString(body.location?.address),
  };

  const hasLocation = Object.values(location).some((value) => value !== undefined);

  return {
    name: body.name?.trim(),
    area: Number(body.area),
    unit: body.unit,
    soilType: toOptionalTrimmedString(body.soilType),
    irrigationType: body.irrigationType || undefined,
    location: hasLocation ? location : undefined,
    notes: toOptionalTrimmedString(body.notes),
  };
};

const buildCropPayload = (body: Record<string, any>) => {
  const actualHarvestDate = body.status === 'harvested'
    ? body.actualHarvestDate || new Date().toISOString().slice(0, 10)
    : undefined;

  return {
    name: body.name?.trim(),
    variety: body.variety?.trim() || undefined,
    field: body.field || undefined,
    plantingDate: body.plantingDate,
    expectedHarvestDate: body.expectedHarvestDate || undefined,
    actualHarvestDate,
    area: Number(body.area),
    unit: body.unit,
    status: body.status,
    yield: body.yield === '' || body.yield == null ? undefined : Number(body.yield),
    yieldUnit: body.yieldUnit || undefined,
    notes: body.notes?.trim() || undefined,
  };
};

const buildCropStatusPayload = (currentStatus: string, nextStatus: unknown) => {
  if (typeof nextStatus !== 'string' || !allowedCropStatuses.includes(nextStatus as typeof allowedCropStatuses[number])) {
    throw new Error('A valid crop status is required');
  }

  const updatePayload: Record<string, unknown> = {
    status: nextStatus,
  };

  if (nextStatus === 'harvested' && currentStatus !== 'harvested') {
    updatePayload.actualHarvestDate = new Date();
  }

  if (nextStatus !== 'harvested') {
    updatePayload.actualHarvestDate = undefined;
    updatePayload.yield = undefined;
    updatePayload.yieldUnit = undefined;
  }

  return updatePayload;
};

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
    // Get summary statistics
    const totalFields = await Field.countDocuments({ farmer: farmerId, isActive: true });
    const totalCrops = await Crop.countDocuments({ farmer: farmerId });
    const activeCrops = await Crop.countDocuments({ farmer: farmerId, status: { $in: ['planted', 'growing', 'harvesting'] } });
    const harvestedCrops = await Crop.countDocuments({ farmer: farmerId, status: 'harvested' });

    // Crop yield by crop type
    const cropYield = await Crop.aggregate([
      { $match: { farmer: farmerId, status: 'harvested', yield: { $exists: true, $gt: 0 } } },
      { $group: { _id: '$name', totalYield: { $sum: '$yield' }, count: { $sum: 1 } } },
      { $sort: { totalYield: -1 } },
      { $limit: 10 }
    ]);

    // Field utilization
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
        },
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
      ...buildFieldPayload(req.body),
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

// @desc    Update field
// @route   PUT /api/farm/fields/:id
// @access  Private (Farmer)
export const updateField = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const updatedField = await Field.findOneAndUpdate(
      { _id: req.params.id, farmer: req.user._id, isActive: true },
      buildFieldPayload(req.body),
      { new: true, runValidators: true }
    );

    if (!updatedField) {
      res.status(404).json({
        success: false,
        message: 'Field not found',
      });
      return;
    }

    res.json({
      success: true,
      message: 'Field updated successfully',
      data: updatedField,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete field
// @route   DELETE /api/farm/fields/:id
// @access  Private (Farmer)
export const deleteField = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const linkedCropCount = await Crop.countDocuments({
      farmer: req.user._id,
      field: req.params.id,
    });

    if (linkedCropCount > 0) {
      res.status(400).json({
        success: false,
        message: 'This field is linked to one or more crops and cannot be deleted.',
      });
      return;
    }

    const deletedField = await Field.findOneAndUpdate(
      { _id: req.params.id, farmer: req.user._id, isActive: true },
      { isActive: false },
      { new: true }
    );

    if (!deletedField) {
      res.status(404).json({
        success: false,
        message: 'Field not found',
      });
      return;
    }

    res.json({
      success: true,
      message: 'Field deleted successfully',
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
      ...buildCropPayload(req.body),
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

// @desc    Update crop
// @route   PUT /api/farm/crops/:id
// @access  Private (Farmer)
export const updateCrop = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const existingCrop = await Crop.findOne({
      _id: req.params.id,
      farmer: req.user._id,
    });

    if (!existingCrop) {
      res.status(404).json({
        success: false,
        message: 'Crop not found',
      });
      return;
    }

    if (['harvested', 'failed'].includes(existingCrop.status)) {
      res.status(400).json({
        success: false,
        message: 'Harvested or failed crops can no longer be updated.',
      });
      return;
    }

    let statusUpdatePayload: Record<string, unknown>;

    try {
      statusUpdatePayload = buildCropStatusPayload(existingCrop.status, req.body.status);
    } catch (error) {
      res.status(400).json({
        success: false,
        message: (error as Error).message,
      });
      return;
    }

    const updatedCrop = await Crop.findOneAndUpdate(
      { _id: req.params.id, farmer: req.user._id },
      statusUpdatePayload,
      { new: true, runValidators: true }
    ).populate('field', 'name area');

    res.json({
      success: true,
      message: 'Crop updated successfully',
      data: updatedCrop,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Add crop log entry
// @route   POST /api/farm/crops/:id/logs
// @access  Private (Farmer)
export const addCropLog = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const entry = typeof req.body.entry === 'string' ? req.body.entry.trim() : '';
    const loggedAt = req.body.loggedAt ? new Date(req.body.loggedAt) : new Date();

    if (!entry) {
      res.status(400).json({
        success: false,
        message: 'Log details are required',
      });
      return;
    }

    if (Number.isNaN(loggedAt.getTime())) {
      res.status(400).json({
        success: false,
        message: 'A valid log date is required',
      });
      return;
    }

    const crop = await Crop.findOne({
      _id: req.params.id,
      farmer: req.user._id,
    }).populate('field', 'name area');

    if (!crop) {
      res.status(404).json({
        success: false,
        message: 'Crop not found',
      });
      return;
    }

    crop.logs.push({
      entry,
      loggedAt,
      createdAt: new Date(),
    });

    await crop.save();

    res.status(201).json({
      success: true,
      message: 'Crop log added successfully',
      data: crop,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete crop
// @route   DELETE /api/farm/crops/:id
// @access  Private (Farmer)
export const deleteCrop = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const deletedCrop = await Crop.findOneAndDelete({
      _id: req.params.id,
      farmer: req.user._id,
    });

    if (!deletedCrop) {
      res.status(404).json({
        success: false,
        message: 'Crop not found',
      });
      return;
    }

    res.json({
      success: true,
      message: 'Crop deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get soil tests
// @route   GET /api/farm/soil
// @access  Private (Farmer)
export const getSoilTests = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const soilTests = await SoilTest.find({ farmer: req.user._id })
      .populate('field', 'name area unit')
      .sort({ testDate: -1, createdAt: -1 });

    res.json({
      success: true,
      data: soilTests,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create soil test
// @route   POST /api/farm/soil
// @access  Private (Farmer)
export const createSoilTest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const soilTest = await SoilTest.create({
      ...req.body,
      recommendations: req.body.recommendations?.trim() || undefined,
      notes: req.body.notes?.trim() || undefined,
      field: req.body.field || undefined,
      farmer: req.user._id,
    });

    const populatedSoilTest = await SoilTest.findById(soilTest._id)
      .populate('field', 'name area unit');

    res.status(201).json({
      success: true,
      message: 'Soil test saved successfully',
      data: populatedSoilTest,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete soil test
// @route   DELETE /api/farm/soil/:id
// @access  Private (Farmer)
export const deleteSoilTest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const deletedSoilTest = await SoilTest.findOneAndDelete({
      _id: req.params.id,
      farmer: req.user._id,
    });

    if (!deletedSoilTest) {
      res.status(404).json({
        success: false,
        message: 'Soil test not found',
      });
      return;
    }

    res.json({
      success: true,
      message: 'Soil test deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get calendar events
// @route   GET /api/farm/calendar
// @access  Private (Farmer)
export const getCalendarEvents = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const events = await FarmCalendarEvent.find({ farmer: req.user._id })
      .sort({ date: 1, createdAt: 1 });

    res.json({
      success: true,
      data: events,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create calendar event
// @route   POST /api/farm/calendar
// @access  Private (Farmer)
export const createCalendarEvent = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const event = await FarmCalendarEvent.create({
      ...req.body,
      title: req.body.title?.trim(),
      notes: req.body.notes?.trim() || undefined,
      field: req.body.field?.trim() || undefined,
      farmer: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: 'Calendar event created successfully',
      data: event,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete calendar event
// @route   DELETE /api/farm/calendar/:id
// @access  Private (Farmer)
export const deleteCalendarEvent = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const deletedEvent = await FarmCalendarEvent.findOneAndDelete({
      _id: req.params.id,
      farmer: req.user._id,
    });

    if (!deletedEvent) {
      res.status(404).json({
        success: false,
        message: 'Calendar event not found',
      });
      return;
    }

    res.json({
      success: true,
      message: 'Calendar event deleted successfully',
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

// @desc    Delete weather record
// @route   DELETE /api/farm/weather/:id
// @access  Private (Farmer)
export const deleteWeatherRecord = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const deletedWeatherRecord = await WeatherRecord.findOneAndDelete({
      _id: req.params.id,
      farmer: req.user._id,
    });

    if (!deletedWeatherRecord) {
      res.status(404).json({
        success: false,
        message: 'Weather record not found',
      });
      return;
    }

    res.json({
      success: true,
      message: 'Weather record deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
