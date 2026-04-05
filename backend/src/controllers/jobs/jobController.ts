import { Response } from 'express';
import Job from '../../models/jobs/Job.js';
import JobApplication from '../../models/jobs/JobApplication.js';
import JobNotification from '../../models/jobs/JobNotification.js';
import { AuthRequest } from '../../middleware/core-system/auth.js';

// @desc    Get all jobs (public)
// @route   GET /api/jobs
// @access  Public
export const getJobs = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { search, status } = req.query;

    const query: any = {
      status: { $ne: 'deleted' },
      isDisabled: { $ne: true },
    };

    // Filter out expired open jobs (past deadline)
    const now = new Date();
    query.$and = query.$and || [];
    query.$and.push({
      $or: [
        { status: { $ne: 'open' } },
        { deadline: { $exists: false } },
        { deadline: null },
        { deadline: { $gte: now } },
      ],
    });

    // Search across title, description, and category
    if (search) {
      query.$and.push({
        $or: [
          { title: { $regex: search, $options: 'i' } },
          { description: { $regex: search, $options: 'i' } },
          { category: { $elemMatch: { $regex: search as string, $options: 'i' } } },
        ],
      });
    }

    if (status && status !== 'deleted') {
      query.status = status;
    }

    const jobs = await Job.find(query)
      .populate('postedBy', 'name email organizationName')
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
export const getJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const job = await Job.findById(req.params.id)
      .populate('postedBy', 'name email phone organizationName')
      .populate('applicants', 'name email');

    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    // Don't return deleted jobs to non-admin users
    if (job.status === 'deleted' || job.isDisabled) {
      const isAdmin = req.user?.role === 'admin';
      if (!isAdmin) {
        res.status(404).json({ success: false, message: 'Job not found' });
        return;
      }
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

// @desc    Create a job
// @route   POST /api/jobs
// @access  Private (farmers, organizations)
export const createJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;

    // Check if user has the right role
    if (!user.roles?.includes('farmer') && !user.roles?.includes('organization')) {
      res.status(403).json({
        success: false,
        message: 'Only farmers and organizations can create job posts',
      });
      return;
    }

    const {
      title,
      description,
      category,
      location,
      salary,
      requirements,
      customFields,
      deadline,
    } = req.body;

    const postedByType = user.roles?.includes('organization') ? 'organization' : 'farmer';

    const job = await Job.create({
      title,
      description,
      category: Array.isArray(category) ? category : category ? [category] : [],
      location,
      salary,
      requirements: Array.isArray(requirements) ? requirements : requirements ? [requirements] : [],
      customFields: customFields || [],
      postedBy: user._id,
      postedByType,
      deadline: deadline ? new Date(deadline) : undefined,
    });

    res.status(201).json({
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

// @desc    Apply for a job
// @route   POST /api/jobs/:id/apply
// @access  Private
export const applyForJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    if (job.status === 'deleted' || job.isDisabled) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    if (job.status !== 'open') {
      res.status(400).json({ success: false, message: 'This job is no longer accepting applications' });
      return;
    }

    // Check deadline
    if (job.deadline && new Date(job.deadline) < new Date()) {
      res.status(400).json({ success: false, message: 'Application deadline has passed' });
      return;
    }

    // Check for duplicate application
    const existingApplication = await JobApplication.findOne({
      job: job._id,
      applicant: req.user!._id,
    });

    if (existingApplication) {
      res.status(400).json({ success: false, message: 'You have already applied for this job' });
      return;
    }

    // Get document file paths from multer upload
    const documents = (req.files as Express.Multer.File[])?.map(
      (file) => `cv_resume/${file.filename}`
    ) || [];

    // Parse customFieldAnswers from body (sent as JSON string)
    let customFieldAnswers: any[] = [];
    if (req.body.customFieldAnswers) {
      try {
        customFieldAnswers = typeof req.body.customFieldAnswers === 'string'
          ? JSON.parse(req.body.customFieldAnswers)
          : req.body.customFieldAnswers;
      } catch {
        customFieldAnswers = [];
      }
    }

    // Map file-type custom field answers to actual uploaded file paths
    // The uploaded files array contains CV docs first, then custom field files in order
    const uploadedFiles = (req.files as Express.Multer.File[]) || [];
    const fileFieldCount = customFieldAnswers.filter((a: any) => a.fieldType === 'file' && a.value).length;
    // Custom field files are the last N files in the uploaded array
    const customFieldFileStart = uploadedFiles.length - fileFieldCount;
    let fileIndex = customFieldFileStart;
    customFieldAnswers = customFieldAnswers.map((answer: any) => {
      if (answer.fieldType === 'file' && answer.value && fileIndex < uploadedFiles.length) {
        const uploadedFile = uploadedFiles[fileIndex];
        fileIndex++;
        return {
          ...answer,
          originalFileName: answer.value, // Original filename for display
          value: `cv_resume/${uploadedFile.filename}`, // Server path for download
        };
      }
      return answer;
    });

    const application = await JobApplication.create({
      job: job._id,
      applicant: req.user!._id,
      documents,
      customFieldAnswers,
    });

    // Add applicant to job's applicants array
    job.applicants.push(req.user!._id);
    await job.save();

    // Create notification for the applicant (applied successfully)
    await JobNotification.create({
      user: req.user!._id,
      type: 'applied',
      job: job._id,
      application: application._id,
      message: `Successfully applied for "${job.title}"`,
    });

    res.status(201).json({
      success: true,
      data: application,
      message: 'Application submitted successfully',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get applications for a job (job poster or admin)
// @route   GET /api/jobs/:id/applications
// @access  Private
export const getJobApplications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    // Only job poster or admin can view applications
    const isAdmin = req.user!.role === 'admin';
    const isJobPoster = job.postedBy.toString() === req.user!._id.toString();

    if (!isAdmin && !isJobPoster) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const applications = await JobApplication.find({ job: job._id })
      .populate('applicant', 'name email phone')
      .populate('reviewedBy', 'name')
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

// @desc    Review a job application (approve/reject)
// @route   PUT /api/jobs/:jobId/applications/:applicationId
// @access  Private
export const reviewJobApplication = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { jobId, applicationId } = req.params;

    const job = await Job.findById(jobId);
    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    // Only job poster or admin can review
    const isAdmin = req.user!.role === 'admin';
    const isJobPoster = job.postedBy.toString() === req.user!._id.toString();

    if (!isAdmin && !isJobPoster) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const { status, appointmentDate, notes } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      res.status(400).json({ success: false, message: 'Status must be approved or rejected' });
      return;
    }

    const application = await JobApplication.findById(applicationId);
    if (!application) {
      res.status(404).json({ success: false, message: 'Application not found' });
      return;
    }

    application.status = status;
    application.reviewedBy = req.user!._id;
    application.reviewedAt = new Date();

    if (status === 'approved' && appointmentDate) {
      application.appointmentDate = new Date(appointmentDate);
    }
    if (notes) {
      application.notes = notes;
    }

    await application.save();

    // Create notification for the applicant
    await JobNotification.create({
      user: application.applicant,
      type: status,
      job: job._id,
      application: application._id,
      message: status === 'approved'
        ? `Your application for "${job.title}" has been approved${notes ? `: ${notes}` : ''}`
        : `Your application for "${job.title}" has been rejected${notes ? `: ${notes}` : ''}`,
      appointmentDate: status === 'approved' && appointmentDate ? new Date(appointmentDate) : undefined,
    });

    res.json({
      success: true,
      data: application,
      message: `Application ${status} successfully`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Update a job
// @route   PUT /api/jobs/:id
// @access  Private
export const updateJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    const isAdmin = req.user!.role === 'admin';
    const isJobPoster = job.postedBy.toString() === req.user!._id.toString();

    if (!isAdmin && !isJobPoster) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    const updatedJob = await Job.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    res.json({
      success: true,
      data: updatedJob,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Delete a job
// @route   DELETE /api/jobs/:id
// @access  Private
export const deleteJob = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const job = await Job.findById(req.params.id);
    if (!job) {
      res.status(404).json({ success: false, message: 'Job not found' });
      return;
    }

    const isAdmin = req.user!.role === 'admin';
    const isJobPoster = job.postedBy.toString() === req.user!._id.toString();

    if (!isAdmin && !isJobPoster) {
      res.status(403).json({ success: false, message: 'Not authorized' });
      return;
    }

    job.status = 'deleted';
    job.deletedBy = req.user!._id;
    job.deletedAt = new Date();
    job.deletionReason = job.deletionReason || 'Deleted by owner';
    await job.save();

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

// @desc    Get my job applications (as applicant)
// @route   GET /api/jobs/my-applications
// @access  Private
export const getMyJobApplications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const applications = await JobApplication.find({ applicant: req.user!._id })
      .populate({
        path: 'job',
        select: 'title description category status isDisabled deadline postedBy salary location',
        populate: { path: 'postedBy', select: 'name email' },
      })
      .sort({ createdAt: -1 });

    const visibleApplications = applications.filter((application: any) => (
      application.job && application.job.status !== 'deleted' && application.job.isDisabled !== true
    ));

    res.json({
      success: true,
      data: visibleApplications,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Get my posted jobs
// @route   GET /api/jobs/my-jobs
// @access  Private
export const getMyJobs = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const jobs = await Job.find({
      postedBy: req.user!._id,
      status: { $ne: 'deleted' },
      isDisabled: { $ne: true },
    }).populate('deletedBy', 'name').sort({ createdAt: -1 });

    const now = new Date();

    const jobsWithStats = await Promise.all(
      jobs.map(async (job) => {
        const applicationCount = await JobApplication.countDocuments({ job: job._id });
        const isExpired = job.deadline ? new Date(job.deadline) < now : false;
        return {
          ...job.toObject(),
          applicationCount,
          isExpired,
        };
      })
    );

    res.json({
      success: true,
      data: jobsWithStats,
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
    const userId = req.user!._id;
    const now = new Date();

    // Only count non-deleted jobs
    const myJobs = await Job.find({ postedBy: userId, status: { $ne: 'deleted' }, isDisabled: { $ne: true } });

    const totalJobs = myJobs.length;
    const openJobs = myJobs.filter((j) => j.status === 'open').length;
    const closedJobs = myJobs.filter((j) => j.status === 'closed').length;
    const filledJobs = myJobs.filter((j) => j.status === 'filled').length;
    const expiredJobs = myJobs.filter(
      (j) => j.status === 'open' && j.deadline && new Date(j.deadline) < now
    ).length;

    const jobIds = myJobs.map((j) => j._id);

    const totalApplications = await JobApplication.countDocuments({ job: { $in: jobIds } });
    const pendingApplications = await JobApplication.countDocuments({
      job: { $in: jobIds },
      status: 'pending',
    });

    const recentApplications = await JobApplication.find({ job: { $in: jobIds } })
      .populate('applicant', 'name email')
      .populate('job', 'title')
      .sort({ createdAt: -1 })
      .limit(10);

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

// @desc    Get my job notifications
// @route   GET /api/jobs/notifications
// @access  Private
export const getMyNotifications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const notifications = await JobNotification.find({ user: req.user!._id })
      .populate('job', 'title')
      .sort({ createdAt: -1 })
      .limit(50);

    const unreadCount = await JobNotification.countDocuments({
      user: req.user!._id,
      isRead: false,
    });

    res.json({
      success: true,
      data: {
        notifications,
        unreadCount,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

// @desc    Mark notifications as read
// @route   PUT /api/jobs/notifications/read
// @access  Private
export const markNotificationsRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { notificationIds } = req.body;

    if (notificationIds && Array.isArray(notificationIds)) {
      // Mark specific notifications as read
      await JobNotification.updateMany(
        { _id: { $in: notificationIds }, user: req.user!._id },
        { isRead: true }
      );
    } else {
      // Mark all notifications as read
      await JobNotification.updateMany(
        { user: req.user!._id, isRead: false },
        { isRead: true }
      );
    }

    res.json({
      success: true,
      message: 'Notifications marked as read',
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
