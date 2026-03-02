export interface User {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  location?: {
    latitude?: number;
    longitude?: number;
    city?: string;
    district?: string;
  };
  role: 'user' | 'admin';
  roles: ('farmer' | 'organization' | 'expert')[];
  isPremium?: boolean;
  avatar?: string;
  organizationName?: string;
  expertise?: string[];
}

export interface AuthResponse {
  success: boolean;
  message: string;
  data: {
    _id: string;
    name: string;
    email: string;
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
  category: 'seeds' | 'fertilizers' | 'pesticides' | 'equipment' | 'machinery' | 'other';
  type: 'B2B' | 'B2C' | 'rental';
  images: string[];
  seller: User;
  sellerType: 'farmer' | 'organization';
  quantity?: number;
  unit?: string;
  location?: {
    city?: string;
    district?: string;
  };
  rentalInfo?: {
    pricePerHour?: number;
    pricePerDay?: number;
    availability?: boolean;
  };
  pricePerHour?: number;
  pricePerDay?: number;
  priceB2B?: number;
  minQuantityB2B?: number;
  isAvailable: boolean;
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
  createdAt: string;
}

export interface ForumPost {
  _id: string;
  content: string;
  author: User;
  likes: string[] | User[];
  comments: ForumComment[];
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
  isActive: boolean;
  averageRating?: number;
  totalRatings?: number;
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

export interface ExpertAvailability {
  _id: string;
  expert: string;
  dateFrom: string;
  dateTo: string;
  slots: DaySlot[];
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  _id: string;
  user: User;
  expert: User;
  package: ExpertPackage;
  subscription: string;
  selectedDate: string;
  selectedDay: number;
  startTime: string;
  endTime: string;
  status: 'confirmed' | 'completed' | 'cancelled';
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
  subscription: string | Subscription;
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

export interface Field {
  _id: string;
  farmer: string | User;
  name: string;
  area: number;
  unit: 'hectares' | 'acres';
  location?: {
    latitude?: number;
    longitude?: number;
    address?: string;
  };
  soilType?: string;
  irrigationType?: 'rainfed' | 'irrigated' | 'drip' | 'sprinkler';
  notes?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface FarmExpense {
  _id: string;
  farmer: string | User;
  category: 'seeds' | 'fertilizer' | 'pesticide' | 'labor' | 'equipment' | 'irrigation' | 'fuel' | 'other';
  description: string;
  amount: number;
  currency: string;
  date: string;
  field?: string | Field;
  crop?: string | Crop;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FarmRevenue {
  _id: string;
  farmer: string | User;
  source: 'crop_sale' | 'product_sale' | 'service' | 'other';
  description: string;
  amount: number;
  currency: string;
  date: string;
  crop?: string | Crop;
  product?: string | Product;
  notes?: string;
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
    totalExpenses: number;
    totalRevenue: number;
    profit: number;
  };
  expensesByCategory: Array<{ _id: string; total: number }>;
  revenueBySource: Array<{ _id: string; total: number }>;
  monthlyExpenses: Array<{ _id: { year: number; month: number }; total: number }>;
  monthlyRevenue: Array<{ _id: { year: number; month: number }; total: number }>;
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
  createdAt?: string;
  updatedAt?: string;
}

