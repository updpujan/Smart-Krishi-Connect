import { Response } from 'express';
import Report from '../models/Report.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Create report
// @route   POST /api/reports
// @access  Private
export const createReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { reportType, issueType, description, referenceType, referenceId, reportedUser } = req.body;
    const files = req.files as Express.Multer.File[];
    const screenshots = files ? files.map(file => file.path) : [];

    // Create report - reportId will be auto-generated in pre-save hook
    const reportData: any = {
      reportedBy: req.user._id,
      reportType,
      issueType,
      description,
      screenshots,
    };

    // Add reference information if provided
    if (referenceType) reportData.referenceType = referenceType;
    if (referenceId) reportData.referenceId = referenceId;
    if (reportedUser) reportData.reportedUser = reportedUser;

    const report = await Report.create(reportData);
    
    // If referenceId was not provided, update it with the generated reportId
    if (!referenceId && report.reportId) {
      report.referenceId = report.reportId;
      await report.save();
    }

    res.status(201).json({
      success: true,
      message: 'Report submitted successfully',
      data: report,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get all reports (Admin)
// @route   GET /api/reports
// @access  Private/Admin
export const getAllReports = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status } = req.query;
    const query: any = {};

    if (status) {
      query.status = status;
    }

    const reports = await Report.find(query)
      .populate('reportedBy', 'name email')
      .populate('reportedUser', 'name email')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: reports,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get single report
// @route   GET /api/reports/:id
// @access  Private/Admin
export const getReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const report = await Report.findById(req.params.id)
      .populate('reportedBy', 'name email')
      .populate('reportedUser', 'name email')
      .populate('reviewedBy', 'name email');

    if (!report) {
      res.status(404).json({
        success: false,
        message: 'Report not found',
      });
      return;
    }

    res.json({
      success: true,
      data: report,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Update report status
// @route   PUT /api/reports/:id
// @access  Private/Admin
export const updateReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { status, adminNotes } = req.body;

    const report = await Report.findById(req.params.id);
    if (!report) {
      res.status(404).json({
        success: false,
        message: 'Report not found',
      });
      return;
    }

    report.status = status;
    report.adminNotes = adminNotes;
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();

    await report.save();

    res.json({
      success: true,
      message: 'Report updated successfully',
      data: report,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get user's reports
// @route   GET /api/reports/my-reports
// @access  Private
export const getMyReports = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const reports = await Report.find({ reportedBy: req.user._id })
      .populate('reportedUser', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: reports,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

