import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Base uploads directory
const baseUploadDir = process.env.UPLOAD_PATH || './uploads';

// Create folder structure
const folderStructure = [
  'roles/farmer',
  'roles/organization',
  'roles/expert',
  'products',
  'reports',
  'chat',
  'packages',
  'cv_resume',
  'forum',
  'refunds',
  'avatars'
];

// Ensure all directories exist
folderStructure.forEach(folder => {
  const fullPath = path.join(baseUploadDir, folder);
  if (!fs.existsSync(fullPath)) {
    fs.mkdirSync(fullPath, { recursive: true });
  }
});

// Helper to generate descriptive filename
// Format: {docType}_{functionality}_{userId}_{timestamp}.{ext}
const generateFileName = (
  docType: string,
  functionality: string,
  userId: string,
  originalName: string
): string => {
  const ext = path.extname(originalName).toLowerCase();
  const timestamp = Date.now();
  const sanitizedDocType = docType.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const sanitizedFunc = functionality.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  const shortUserId = userId.slice(-12); // Last 12 chars of user ID
  return `${sanitizedDocType}_${sanitizedFunc}_${shortUserId}_${timestamp}${ext}`;
};

// Storage for role application documents
const roleStorage = multer.diskStorage({
  destination: (req: any, file, cb) => {
    const role = req.body?.role || 'general';
    const validRoles = ['farmer', 'organization', 'expert'];
    const rolePath = validRoles.includes(role) ? role : 'general';
    const uploadPath = path.join(baseUploadDir, 'roles', rolePath);

    // Ensure directory exists
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req: any, file, cb) => {
    const userId = req.user?._id?.toString() || 'unknown';
    const docType = req.body?.documentTypes?.[file.fieldname] || 'document';
    const role = req.body?.role || 'role';
    const fileName = generateFileName(docType, role, userId, file.originalname);
    cb(null, fileName);
  }
});

// Storage for product images
const productStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(baseUploadDir, 'products');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req: any, file, cb) => {
    const userId = req.user?._id?.toString() || 'unknown';
    const fileName = generateFileName('product', 'marketplace', userId, file.originalname);
    cb(null, fileName);
  }
});

// Storage for report screenshots
const reportStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(baseUploadDir, 'reports');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req: any, file, cb) => {
    const userId = req.user?._id?.toString() || 'unknown';
    const fileName = generateFileName('screenshot', 'report', userId, file.originalname);
    cb(null, fileName);
  }
});

// Storage for chat files
const chatStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(baseUploadDir, 'chat');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req: any, file, cb) => {
    const userId = req.user?._id?.toString() || 'unknown';
    // Determine file type for naming
    let fileType = 'file';
    if (file.mimetype.startsWith('image/')) fileType = 'image';
    else if (file.mimetype.startsWith('video/')) fileType = 'video';
    else if (file.mimetype.includes('pdf')) fileType = 'pdf';

    const fileName = generateFileName(fileType, 'chat', userId, file.originalname);
    cb(null, fileName);
  }
});

// File filter for documents (role applications)
const documentFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = /jpeg|jpg|png|pdf|doc|docx/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only images and documents (PDF, DOC, DOCX) are allowed'));
  }
};

// File filter for product images
const imageFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = /jpeg|jpg|png|webp|gif/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = file.mimetype.startsWith('image/');

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'));
  }
};

// File filter for chat (images, videos, files)
const chatFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp|mp4|mov|avi|pdf|doc|docx|txt|zip|rar/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype || extname) {
    return cb(null, true);
  } else {
    cb(new Error('File type not allowed. Allowed: images, videos, documents'));
  }
};

// Export upload handlers for each functionality
export const roleUpload = multer({
  storage: roleStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: documentFileFilter
});

export const productUpload = multer({
  storage: productStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: imageFileFilter
});

export const reportUpload = multer({
  storage: reportStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: documentFileFilter
});

export const chatUpload = multer({
  storage: chatStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB for chat files
  fileFilter: chatFileFilter
});

// Storage for package images
const packageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(baseUploadDir, 'packages');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req: any, file, cb) => {
    const userId = req.user?._id?.toString() || 'unknown';
    const fileName = generateFileName('package', 'consultant', userId, file.originalname);
    cb(null, fileName);
  }
});

export const packageUpload = multer({
  storage: packageStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: imageFileFilter
});

// Storage for job application documents (CV/resume)
const jobApplicationStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(baseUploadDir, 'cv_resume');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req: any, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const timestamp = Date.now();
    const userName = (req.user?.name || 'unknown').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const userId = req.user?._id?.toString() || 'unknown';
    const jobId = req.params?.id || 'unknown';
    cb(null, `${userName}_${userId}_${jobId}_${timestamp}${ext}`);
  }
});

export const jobApplicationUpload = multer({
  storage: jobApplicationStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: documentFileFilter
});

// Storage for forum attachments (images + videos)
const forumStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(baseUploadDir, 'forum');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req: any, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const timestamp = Date.now();
    const userName = (req.user?.name || 'unknown').replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
    const userId = req.user?._id?.toString() || 'unknown';
    cb(null, `${userName}_${userId}_${timestamp}${ext}`);
  }
});

const forumFileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp|mp4|mov|avi|mkv|webm/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const isImage = file.mimetype.startsWith('image/');
  const isVideo = file.mimetype.startsWith('video/');

  if ((isImage || isVideo) && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Only image and video files are allowed (jpg, png, gif, webp, mp4, mov, avi, mkv, webm)'));
  }
};

export const forumUpload = multer({
  storage: forumStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: forumFileFilter
});

// Legacy export for backward compatibility
export const upload = roleUpload;

// Helper function to extract document info from filename
export const parseFileName = (filename: string): { docType: string; functionality: string; userId: string; timestamp: string } | null => {
  const parts = filename.split('_');
  if (parts.length >= 4) {
    const [docType, functionality, userId, timestampWithExt] = parts;
    const timestamp = timestampWithExt.split('.')[0];
    return { docType, functionality, userId, timestamp };
  }
  return null;
};

// Helper to get display name for document type
export const getDocumentTypeDisplay = (docType: string): string => {
  const displayNames: { [key: string]: string } = {
    'license': 'License',
    'certificate': 'Certificate',
    'idproof': 'ID Proof',
    'registration': 'Registration Document',
    'experience': 'Experience Letter',
    'qualification': 'Qualification Document',
    'landproof': 'Land Ownership Proof',
    'businesslicense': 'Business License',
    'taxdocument': 'Tax Document',
    'document': 'Document',
    'screenshot': 'Screenshot',
    'product': 'Product Image',
    'image': 'Image',
    'video': 'Video',
    'file': 'File',
    'pdf': 'PDF Document'
  };
  return displayNames[docType.toLowerCase()] || docType.charAt(0).toUpperCase() + docType.slice(1);
};

// Storage for refund proof images
const refundStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(baseUploadDir, 'refunds');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req: any, file, cb) => {
    const userId = req.user?._id?.toString() || 'unknown';
    const fileName = generateFileName('refund', 'proof', userId, file.originalname);
    cb(null, fileName);
  }
});

export const refundUpload = multer({
  storage: refundStorage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: imageFileFilter
});

// Storage for avatar/profile pictures
const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(baseUploadDir, 'avatars');
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req: any, file, cb) => {
    const userId = req.user?._id?.toString() || 'unknown';
    const fileName = generateFileName('avatar', 'profile', userId, file.originalname);
    cb(null, fileName);
  }
});

export const avatarUpload = multer({
  storage: avatarStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: imageFileFilter
});
