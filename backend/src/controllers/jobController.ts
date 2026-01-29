import { Request, Response } from 'express';
import Job from '../models/Job.js';
import JobApplication from '../models/JobApplication.js';
import { AuthRequest } from '../middleware/auth.js';

// @desc    Get all jobs
// @route   GET /api/jobs
// @access  Public
export const getJobs = async (req: Request, res: Response): Promise<void> => {
  try {
    const { category, search, status } = req.query;
    const query: any = {};
    const now = new Date();

    if (category) query.category = category;
    if (status) query.status = status;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    // For open status, also filter out expired jobs (deadline passed)
    if (status === 'open' || !status) {
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { deadline: { $exists: false } },
          { deadline: null },
          { deadline: { $gt: now } }
        ]
      });
      if (!status) query.status = 'open';
    }

    const jobs = await Job.find(query)
      .populate('postedBy', 'name email phone organizationName')
      .populate('applicants', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: jobs,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get single job
// @route   GET /api/jobs/:id
// @access  Public
export const getJob = async (req: Request, res: Response): Promise<void> => {
  try {
    const job = await Job.findById(req.params.id)
      .populate('postedBy', 'name email phone organizationName')
      .populate('applicants', 'name email');

    if (!job) {
      res.status(404).json({
        success: false,
        message: 'Job not found',
      });
      return;
    }

    res.json({
      success: true,
      data: job,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Create job
// @route   POST /api/jobs
// @access  Private (Farmer/Organization)
export const createJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { title, description, category, location, salary, requirements, deadline } = req.body;

    // Check if user has required role
    const postedByType = req.user.roles.includes('farmer') ? 'farmer' :
      req.user.roles.includes('organization') ? 'organization' : null;

    if (!postedByType) {
      res.status(403).json({
        success: false,
        message: 'Only farmers and organizations can create jobs',
      });
      return;
    }

    const job = await Job.create({
      title,
      description,
      category,
      location,
      salary,
      requirements,
      deadline,
      postedBy: req.user._id,
      postedByType,
    });

    res.status(201).json({
      success: true,
      message: 'Job created successfully',
      data: job,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Apply for job
// @route   POST /api/jobs/:id/apply
// @access  Private
export const applyForJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { experience, additionalInfo } = req.body;
    const jobId = req.params.id;

    const job = await Job.findById(jobId);
    if (!job) {
      res.status(404).json({
        success: false,
        message: 'Job not found',
      });
      return;
    }

    if (job.status !== 'open') {
      res.status(400).json({
        success: false,
        message: 'Job is not open for applications',
      });
      return;
    }

    // Check if already applied
    const existingApplication = await JobApplication.findOne({
      job: jobId,
      applicant: req.user._id,
    });

    if (existingApplication) {
      res.status(400).json({
        success: false,
        message: 'You have already applied for this job',
      });
      return;
    }

    // Create job application
    const application = await JobApplication.create({
      job: jobId,
      applicant: req.user._id,
      experience,
      additionalInfo,
    });

    // Add to job applicants array
    job.applicants.push(req.user._id);
    await job.save();

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      data: application,
    });
  } catch (error: any) {
    if (error.code === 11000) {
      res.status(400).json({
        success: false,
        message: 'You have already applied for this job',
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get job applications (for job creator)
// @route   GET /api/jobs/:id/applications
// @access  Private
export const getJobApplications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const job = await Job.findById(req.params.id);
    if (!job) {
      res.status(404).json({
        success: false,
        message: 'Job not found',
      });
      return;
    }

    // Only job creator can see applications
    if (job.postedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to view applications for this job',
      });
      return;
    }

    const applications = await JobApplication.find({ job: req.params.id })
      .populate('applicant', 'name email phone address')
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

// @desc    Review job application (approve/reject)
// @route   PUT /api/jobs/:jobId/applications/:applicationId
// @access  Private
export const reviewJobApplication = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const { jobId, applicationId } = req.params;
    const { status, visitDate, appointmentDate, notes, rejectionReason } = req.body;

    const job = await Job.findById(jobId);
    if (!job) {
      res.status(404).json({
        success: false,
        message: 'Job not found',
      });
      return;
    }

    // Only job creator can review applications
    if (job.postedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to review applications for this job',
      });
      return;
    }

    const application = await JobApplication.findById(applicationId);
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

    if (visitDate) application.visitDate = new Date(visitDate);
    if (appointmentDate) application.appointmentDate = new Date(appointmentDate);
    if (notes) application.notes = notes;
    if (status === 'rejected' && rejectionReason) {
      application.rejectionReason = rejectionReason;
    }

    await application.save();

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

// @desc    Update job
// @route   PUT /api/jobs/:id
// @access  Private
export const updateJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const job = await Job.findById(req.params.id);
    if (!job) {
      res.status(404).json({
        success: false,
        message: 'Job not found',
      });
      return;
    }

    // Check if user is the poster or admin
    if (job.postedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to update this job',
      });
      return;
    }

    const updatedJob = await Job.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      message: 'Job updated successfully',
      data: updatedJob,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete job
// @route   DELETE /api/jobs/:id
// @access  Private
export const deleteJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const job = await Job.findById(req.params.id);
    if (!job) {
      res.status(404).json({
        success: false,
        message: 'Job not found',
      });
      return;
    }

    // Check if user is the poster or admin
    if (job.postedBy.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      res.status(403).json({
        success: false,
        message: 'Not authorized to delete this job',
      });
      return;
    }

    await Job.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Job deleted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get user's job applications
// @route   GET /api/jobs/my-applications
// @access  Private
export const getMyJobApplications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const applications = await JobApplication.find({ applicant: req.user._id })
      .populate('job', 'title description')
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

// @desc    Get jobs posted by current user
// @route   GET /api/jobs/my-jobs
// @access  Private
export const getMyJobs = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const jobs = await Job.find({ postedBy: req.user._id })
      .populate('applicants', 'name email')
      .sort({ createdAt: -1 });

    // Add application count and expired status for each job
    const jobsWithDetails = await Promise.all(
      jobs.map(async (job) => {
        const applicationCount = await JobApplication.countDocuments({ job: job._id });
        const isExpired = job.deadline && new Date(job.deadline) < new Date();
        return {
          ...job.toObject(),
          applicationCount,
          isExpired,
        };
      })
    );

    res.json({
      success: true,
      data: jobsWithDetails,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get job stats for dashboard
// @route   GET /api/jobs/stats
// @access  Private
export const getJobStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const now = new Date();

    // Get all jobs by user
    const allJobs = await Job.find({ postedBy: req.user._id });
    const totalJobs = allJobs.length;

    // Count by status
    const openJobs = allJobs.filter(j => j.status === 'open' && (!j.deadline || new Date(j.deadline) > now)).length;
    const closedJobs = allJobs.filter(j => j.status === 'closed').length;
    const filledJobs = allJobs.filter(j => j.status === 'filled').length;
    const expiredJobs = allJobs.filter(j => j.deadline && new Date(j.deadline) < now && j.status === 'open').length;

    // Get all applications for user's jobs
    const jobIds = allJobs.map(j => j._id);
    const allApplications = await JobApplication.find({ job: { $in: jobIds } })
      .populate('applicant', 'name email organizationName')
      .populate('job', 'title')
      .sort({ createdAt: -1 });

    const totalApplications = allApplications.length;
    const pendingApplications = allApplications.filter(a => a.status === 'pending').length;

    // Recent applications (last 10)
    const recentApplications = allApplications.slice(0, 10);

    res.json({
      success: true,
      data: {
        totalJobs,
        openJobs,
        closedJobs,
        filledJobs,
        expiredJobs,
        totalApplications,
        pendingApplications,
        recentApplications,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
