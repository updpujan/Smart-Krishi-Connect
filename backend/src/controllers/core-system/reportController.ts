import { Response } from 'express';
import Report, { ReportStatus } from '../../models/core-system/Report.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

const reportPopulatePaths = [
  { path: 'reportedBy', select: 'name email' },
  { path: 'reportedUser', select: 'name email' },
  { path: 'reviewedBy', select: 'name email' },
  { path: 'statusHistory.actedBy', select: 'name email' },
];

const allowedTransitions: Record<ReportStatus, ReportStatus[]> = {
  pending: ['on_work'],
  on_work: ['solved', 'rejected'],
  solved: [],
  rejected: [],
};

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
      .populate(reportPopulatePaths)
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
      .populate(reportPopulatePaths);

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

    const { status, reason } = req.body as { status?: ReportStatus; reason?: string };

    const report = await Report.findById(req.params.id);
    if (!report) {
      res.status(404).json({
        success: false,
        message: 'Report not found',
      });
      return;
    }

    if (!status || !['pending', 'on_work', 'solved', 'rejected'].includes(status)) {
      res.status(400).json({
        success: false,
        message: 'Invalid status provided',
      });
      return;
    }

    if (['solved', 'rejected'].includes(report.status)) {
      res.status(400).json({
        success: false,
        message: 'This support request has already been finalized and can no longer be changed',
      });
      return;
    }

    const nextAllowedStatuses = allowedTransitions[report.status];
    if (!nextAllowedStatuses.includes(status)) {
      res.status(400).json({
        success: false,
        message: `Invalid status transition from ${report.status} to ${status}`,
      });
      return;
    }

    const trimmedReason = reason?.trim();
    if ((status === 'solved' || status === 'rejected') && !trimmedReason) {
      res.status(400).json({
        success: false,
        message: 'A reason is required when solving or rejecting a support request',
      });
      return;
    }

    report.statusHistory.push({
      fromStatus: report.status,
      toStatus: status,
      reason: trimmedReason,
      actedBy: req.user._id,
      actedAt: new Date(),
    });

    report.status = status;
    if (trimmedReason) {
      report.adminNotes = trimmedReason;
    }
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();

    await report.save();

    const updatedReport = await Report.findById(report._id).populate(reportPopulatePaths);

    res.json({
      success: true,
      message: 'Report updated successfully',
      data: updatedReport,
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
      .populate('statusHistory.actedBy', 'name email')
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
