export interface PaymentMethod {
  _id: string;
  type: 'bank' | 'esewa' | 'khalti' | 'other';
  label: string;
  holderName: string;
  accountNumber?: string;
  bankName?: string;
  branchName?: string;
  phoneNumber?: string;
  additionalInfo?: string;
}

export interface DeliveryAddress {
  fullName?: string;
  phone?: string;
  addressLine1?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
  latitude?: number;
  longitude?: number;
  locationName?: string;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  isVerified?: boolean;
  phone?: string;
  address?: string;
  location?: {
    latitude?: number;
    longitude?: number;
    name?: string;
    city?: string;
    district?: string;
  };
  role: 'user' | 'admin';
  roles: ('farmer' | 'organization' | 'expert')[];
  isPremium?: boolean;
  avatar?: string;
  organizationName?: string;
  expertise?: string[];
  paymentMethods?: PaymentMethod[];
  deliveryAddress?: DeliveryAddress;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data: {
    _id: string;
    name: string;
    email: string;
    isVerified?: boolean;
    role: 'user' | 'admin';
    roles?: ('farmer' | 'organization' | 'expert')[];
    token: string;
  };
}

export interface Product {
  _id: string;
  name: string;
  description: string;
  price: number;
  finalPrice?: number;
  serviceCharge?: number;
  category: 'seeds' | 'fertilizers' | 'pesticides' | 'equipment' | 'machinery' | 'other';
  type: 'B2B' | 'B2C';
  images: string[];
  seller: User;
  sellerType: 'farmer' | 'organization';
  quantity?: number;
  unit?: string;
  priceB2B?: number;
  minQuantityB2B?: number;
  isAvailable: boolean;
  isRefundable?: boolean;
  isDisabled?: boolean;
  isDeleted?: boolean;
}

export interface CustomField {
  label: string;
  type: 'text' | 'textarea' | 'file' | 'dropdown' | 'number' | 'date';
  options?: string[];
  required: boolean;
}

export interface Job {
  _id: string;
  title: string;
  description: string;
  category: string[];
  location?: {
    city?: string;
    district?: string;
  };
  salary?: {
    type: 'negotiable' | 'amount' | 'both';
    amount?: number;
    currency?: string;
  };
  requirements?: string[];
  customFields?: CustomField[];
  postedBy: User;
  postedByType: 'farmer' | 'organization';
  applicants: string[];
  status: 'open' | 'closed' | 'filled' | 'deleted';
  deadline?: string;
}

// Document metadata for role applications
export interface DocumentMeta {
  path: string;
  documentType: string;
  documentTypeDisplay?: string;
  originalName: string;
}

export interface RoleApplication {
  _id: string;
  user: User;
  role: 'farmer' | 'organization' | 'expert';
  status: 'pending' | 'approved' | 'rejected';
  documents: DocumentMeta[] | string[]; // Support both new and legacy format
  additionalInfo?: {
    organizationName?: string;
    expertise?: string[];
    farmSize?: string;
    yearsOfExperience?: number;
    [key: string]: any;
  };
  reviewedBy?: User;
  reviewedAt?: string;
  rejectionReason?: string;
  createdAt?: string;
}

export interface Consultation {
  _id: string;
  expert: User;
  farmer: User;
  subject: string;
  description: string;
  status: 'pending' | 'accepted' | 'completed' | 'cancelled';
  messages?: Array<{
    sender: string;
    message: string;
    timestamp: string;
  }>;
  scheduledAt?: string;
}

export interface CustomFieldAnswer {
  fieldLabel: string;
  fieldType: string;
  value: string;
  originalFileName?: string;
}

export interface JobApplication {
  _id: string;
  job: string | Job;
  applicant: User;
  documents?: string[];
  customFieldAnswers?: CustomFieldAnswer[];
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: User;
  reviewedAt?: string;
  appointmentDate?: string;
  notes?: string;
  createdAt?: string;
}

export interface JobNotification {
  _id: string;
  user: string;
  type: 'applied' | 'approved' | 'rejected';
  job: { _id: string; title: string } | string;
  application?: string;
  message?: string;
  appointmentDate?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ForumComment {
  _id: string;
  user: User;
  text: string;
  parentComment: string | null;
  depth: number;
  upvotes: string[];
  downvotes: string[];
  isDeleted: boolean;
  isSolution: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ForumPost {
  _id: string;
  title: string;
  description: string;
  author: User;
  type: 'qa' | 'discussion' | 'article';
  tags: string[];
  attachments: { url: string; type: 'image' | 'video'; originalName: string }[];
  upvotes: string[];
  downvotes: string[];
  views: number;
  isDeleted: boolean;
  deletedBy?: User | null;
  comments: ForumComment[];
  upvoteCount: number;
  downvoteCount: number;
  voteScore: number;
  commentCount: number;
  hasUpvoted: boolean;
  hasDownvoted: boolean;
  hasSolution?: boolean;
  bestSolution?: {
    _id: string;
    text: string;
    voteScore: number;
    user: User | null;
    createdAt: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExpertPackage {
  _id: string;
  expert: User;
  title: string;
  description: string;
  price: number;
  currency: string;
  duration: number; // Duration in hours
  expertise: string[];
  image?: string;
  status: 'active' | 'disabled' | 'deleted';
  isActive: boolean; // virtual
  customFields: { topic: string; description: string }[];
  serviceCharge: number;
  finalPrice: number;
  averageRating?: number;
  totalRatings?: number;
  ratings?: { user: User | string; rating: number; review?: string; createdAt: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface TimeRange {
  startTime: string;
  endTime: string;
}

export interface DaySlot {
  dayOfWeek: number;
  timeRanges: TimeRange[];
}

export interface DateSlot {
  date: string;
  timeRanges: TimeRange[];
}

export interface ExpertAvailability {
  _id: string;
  expert: string;
  mode: 'weekly' | 'specific_date';
  slots: DaySlot[];
  dateSlots: DateSlot[];
  createdAt: string;
  updatedAt: string;
}

export interface PostponeEntry {
  _id: string;
  postponedBy: 'consultant' | 'user' | 'admin';
  reason: string;
  oldDate: string;
  oldStartTime: string;
  oldEndTime: string;
  newDate: string;
  newStartTime: string;
  newEndTime: string;
  status: 'applied' | 'pending' | 'accepted' | 'rejected';
  rejectionReason?: string;
  requestedAt: string;
  respondedAt?: string;
}

export interface Booking {
  _id: string;
  user: User;
  expert: User;
  package: ExpertPackage;
  subscription?: string;
  selectedDate: string;
  selectedDay: number;
  startTime: string;
  endTime: string;
  status: 'confirmed' | 'completed' | 'cancelled' | 'missed';
  meetingStatus: 'upcoming' | 'ongoing' | 'completed' | 'missed';
  meetingStartedAt?: string;
  meetingEndedAt?: string;
  chatExpiresAt?: string;
  amountPaid: number;
  consultantEarning: number;
  postponeHistory: PostponeEntry[];
  postponeCount: number;
  zoomMeetingId?: string;
  zoomJoinUrl?: string;
  zoomStartUrl?: string;
  zoomPassword?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Subscription {
  _id: string;
  package: string | ExpertPackage;
  user: User;
  expert: User;
  startDate: string;
  endDate: string;
  isActive: boolean;
  paymentStatus: 'pending' | 'completed' | 'failed' | 'refunded';
  paymentDate?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PackageRating {
  _id: string;
  package: string | ExpertPackage;
  user: User;
  expert: string | User;
  rating: number; // 1-5
  comment?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  _id: string;
  subscription?: string | Subscription;
  booking?: string | Booking;
  conversation?: string;
  sender: User;
  receiver: User;
  message: string;
  messageType: 'text' | 'image' | 'video' | 'file' | 'emoji';
  imageUrl?: string;
  fileUrl?: string;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface WithdrawalRequest {
  _id: string;
  consultant: string | User;
  amount: number;
  status: 'pending' | 'completed' | 'rejected';
  requestedAt: string;
  completedAt?: string;
  completedBy?: string | User;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Field {
  _id: string;
  farmer: string | User;
  name: string;
  area: number;
  unit: 'hectares' | 'acres';
  location?: {
    latitude?: number;
    longitude?: number;
    name?: string;
    address?: string;
  };
  soilType?: string;
  irrigationType?: 'rainfed' | 'irrigated' | 'drip' | 'sprinkler';
  notes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CropLog {
  _id: string;
  entry: string;
  loggedAt: string;
  createdAt: string;
}

export interface Crop {
  _id: string;
  farmer: string | User;
  name: string;
  variety?: string;
  field: string | Field;
  plantingDate: string;
  expectedHarvestDate?: string;
  actualHarvestDate?: string;
  area: number;
  unit: 'hectares' | 'acres';
  status: 'planted' | 'growing' | 'harvesting' | 'harvested' | 'failed';
  yield?: number;
  yieldUnit?: 'kg' | 'tons';
  notes?: string;
  logs: CropLog[];
  createdAt: string;
  updatedAt: string;
}

export interface WeatherRecord {
  _id: string;
  farmer: string | User;
  field?: string | Field;
  date: string;
  temperature: number;
  humidity: number;
  rainfall: number;
  windSpeed?: number;
  weatherCode?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FarmDashboardAnalytics {
  summary: {
    totalFields: number;
    totalCrops: number;
    activeCrops: number;
    harvestedCrops: number;
  };
  cropYield: Array<{ _id: string; totalYield: number; count: number }>;
  fieldUtilization: Array<{ _id: string; totalArea: number }>;
  weatherData: WeatherRecord[];
  cropStatusDistribution: Array<{ _id: string; count: number }>;
}

export interface Report {
  _id: string;
  reportId: string;
  reportedBy: User;
  reportType: 'user' | 'system' | 'content';
  issueType: string;
  description: string;
  screenshots: string[];
  referenceType?: 'job' | 'product' | 'comment' | 'chat' | 'post' | 'user' | 'other';
  referenceId?: string;
  reportedUser?: User;
  status: 'pending' | 'on_work' | 'solved' | 'rejected';
  adminNotes?: string;
  reviewedBy?: User;
  reviewedAt?: string;
  statusHistory?: Array<{
    fromStatus: 'pending' | 'on_work' | 'solved' | 'rejected';
    toStatus: 'pending' | 'on_work' | 'solved' | 'rejected';
    reason?: string;
    actedBy?: User;
    actedAt: string;
  }>;
  createdAt?: string;
  updatedAt?: string;
}
