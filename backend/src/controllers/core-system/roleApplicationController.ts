import { Response } from 'express';
import RoleApplication, { IDocumentMeta } from '../../models/core-system/RoleApplication.js';
import User from '../../models/core-system/User.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';
import { getDocumentTypeDisplay } from '../../config/upload.js';

// @desc    Apply for role
// @route   POST /api/role-applications
// @access  Private
export const applyForRole = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { role, additionalInfo, documentTypes } = req.body;
    const files = req.files as Express.Multer.File[];

    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    // Check if user already has this role
    if (req.user.roles.includes(role)) {
      res.status(400).json({
        success: false,
        message: 'User already has this role',
      });
      return;
    }

    // Check if there's already a pending application for this role
    const existingApplication = await RoleApplication.findOne({
      user: req.user._id,
      role,
      status: 'pending',
    });

    if (existingApplication) {
      res.status(400).json({
        success: false,
        message: 'You already have a pending application for this role',
      });
      return;
    }

    // Parse document types if sent as JSON string
    let parsedDocTypes: string[] = [];
    if (documentTypes) {
      try {
        parsedDocTypes = typeof documentTypes === 'string'
          ? JSON.parse(documentTypes)
          : documentTypes;
      } catch (e) {
        parsedDocTypes = [];
      }
    }

    // Create document metadata with types
    const documents: IDocumentMeta[] = files
      ? files.map((file, index) => ({
        path: file.path,
        documentType: parsedDocTypes[index] || 'document',
        originalName: file.originalname,
      }))
      : [];

    const application = await RoleApplication.create({
      user: req.user._id,
      role,
      additionalInfo,
      documents,
    });

    res.status(201).json({
      success: true,
      message: 'Role application submitted successfully',
      data: application,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get all role applications (Admin)
// @route   GET /api/role-applications
// @access  Private/Admin
export const getAllApplications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const applications = await RoleApplication.find()
      .populate('user', 'name email phone')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    // Transform documents to include display names
    const transformedApps = applications.map(app => {
      const appObj = app.toObject();
      if (appObj.documents && Array.isArray(appObj.documents)) {
        appObj.documents = appObj.documents.map((doc: any) => {
          // Handle both old format (string) and new format (object)
          if (typeof doc === 'string') {
            return {
              path: doc,
              documentType: 'document',
              documentTypeDisplay: 'Document',
              originalName: doc.split('/').pop() || doc,
            };
          }
          return {
            ...doc,
            documentTypeDisplay: getDocumentTypeDisplay(doc.documentType || 'document'),
          };
        });
      }
      return appObj;
    });

    res.json({
      success: true,
      data: transformedApps,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get user's role applications
// @route   GET /api/role-applications/my-applications
// @access  Private
export const getMyApplications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const applications = await RoleApplication.find({ user: req.user._id })
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: applications,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Approve/Reject role application
// @route   PUT /api/role-applications/:id
// @access  Private/Admin
export const reviewApplication = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, rejectionReason } = req.body;
    const { id } = req.params;

    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const application = await RoleApplication.findById(id);
    if (!application) {
      res.status(404).json({
        success: false,
        message: 'Application not found',
      });
      return;
    }

    application.status = status;
    application.reviewedBy = req.user._id;
    application.reviewedAt = new Date();
    if (status === 'rejected' && rejectionReason) {
      application.rejectionReason = rejectionReason;
    }

    await application.save();

    // If approved, add role to user (users can have multiple roles)
    if (status === 'approved') {
      const user = await User.findById(application.user);
      if (user && !user.roles.includes(application.role)) {
        user.roles.push(application.role);
        await user.save();
      }
    }

    res.json({
      success: true,
      message: `Application ${status} successfully`,
      data: application,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
