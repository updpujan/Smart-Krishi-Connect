import { Request, Response } from 'express';
import Consultation from '../models/Consultation.js';
import User from '../models/User.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Get all consultations
// @route   GET /api/consultations
// @access  Private
export const getConsultations = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    let query: any = {};
    
    // Experts see consultations where they are the expert
    if (req.user.roles.includes('expert')) {
      query.expert = req.user._id;
    }
    // Farmers see consultations where they are the farmer
    else if (req.user.roles.includes('farmer')) {
      query.farmer = req.user._id;
    }

    const consultations = await Consultation.find(query)
      .populate('expert', 'name email expertise')
      .populate('farmer', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: consultations,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get single consultation
// @route   GET /api/consultations/:id
// @access  Private
export const getConsultation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const consultation = await Consultation.findById(req.params.id)
      .populate('expert', 'name email expertise')
      .populate('farmer', 'name email');

    if (!consultation) {
      res.status(404).json({
        success: false,
        message: 'Consultation not found',
      });
      return;
    }

    // Check if user is part of this consultation
    if (consultation.expert.toString() !== req.user._id.toString() && 
        consultation.farmer.toString() !== req.user._id.toString()) {
      res.status(403).json({
        success: false,
        message: 'Not authorized to view this consultation',
      });
      return;
    }

    res.json({
      success: true,
      data: consultation,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create consultation request
// @route   POST /api/consultations
// @access  Private (Farmer)
export const createConsultation = async (req: AuthRequest, res: Response): Promise<void> => {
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
        message: 'Only farmers can create consultation requests',
      });
      return;
    }

    const { expertId, subject, description, scheduledAt } = req.body;

    // Verify expert exists and has expert role
    const expert = await User.findById(expertId);
    if (!expert || !expert.roles.includes('expert')) {
      res.status(404).json({
        success: false,
        message: 'Expert not found',
      });
      return;
    }

    const consultation = await Consultation.create({
      expert: expertId,
      farmer: req.user._id,
      subject,
      description,
      scheduledAt,
    });

    res.status(201).json({
      success: true,
      message: 'Consultation request created successfully',
      data: consultation,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

import { Request, Response } from 'express';
import Consultation from '../models/Consultation.js';
import User from '../models/User.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Get available experts
// @route   GET /api/consultations/experts
// @access  Public
export const getExperts = async (req: Request, res: Response): Promise<void> => {
  try {
    const experts = await User.find({ 
      roles: 'expert',
      isActive: true,
    }).select('name email expertise organizationName avatar');

    res.json({
      success: true,
      data: experts,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Update consultation status
// @route   PUT /api/consultations/:id
// @access  Private
export const updateConsultation = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const consultation = await Consultation.findById(req.params.id);
    if (!consultation) {
      res.status(404).json({
        success: false,
        message: 'Consultation not found',
      });
      return;
    }

    // Check if user is part of this consultation
    if (consultation.expert.toString() !== req.user._id.toString() && 
        consultation.farmer.toString() !== req.user._id.toString()) {
      res.status(403).json({
        success: false,
        message: 'Not authorized to update this consultation',
      });
      return;
    }

    const updatedConsultation = await Consultation.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Consultation updated successfully',
      data: updatedConsultation,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

