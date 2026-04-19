import mongoose, { Model } from 'mongoose';
import { Response } from 'express';
import { AuthRequest } from '../../middleware/core-system/auth.js';
import User from '../../models/core-system/User.js';
import Product from '../../models/marketplace/Product.js';
import Order from '../../models/marketplace/Order.js';
import Payment from '../../models/core-system/Payment.js';
import ProductRefundRequest from '../../models/marketplace/ProductRefundRequest.js';
import ProductReview from '../../models/marketplace/ProductReview.js';
import ExpertPackage from '../../models/consultant/ExpertPackage.js';
import Booking from '../../models/consultant/Booking.js';
import Subscription from '../../models/consultant/Subscription.js';
import RefundRequest from '../../models/consultant/RefundRequest.js';
import Job from '../../models/jobs/Job.js';
import JobApplication from '../../models/jobs/JobApplication.js';
import ForumPost from '../../models/forum/ForumPost.js';
import Report from '../../models/core-system/Report.js';
import PackageRating from '../../models/consultant/PackageRating.js';
import RoleApplication from '../../models/core-system/RoleApplication.js';
import { BILLING_SITE_INFO, buildOrderBillSummary, getOrderBillingPatch } from '../../utils/orderBilling.js';

type FieldType = 'string' | 'number' | 'boolean' | 'date' | 'objectId' | 'stringArray' | 'objectIdArray';
type ReportFilterType = 'string' | 'boolean' | 'dateRange';
type ReportSortOption = 'latest' | 'oldest' | 'alphabetical';
type FilterLogic = 'and' | 'or';

interface FieldSpec {
  path: string;
  type: FieldType;
  enumValues?: string[];
}

interface CollectionSpec {
  collectionName: string;
  modelName?: string;
  fieldSpecs: Record<string, FieldSpec>;
  searchFields: string[];
  filterFields: FieldSpec[];
  referenceFields: string[];
  stringIdentityFields: string[];
  dateFields: string[];
  amountFields: string[];
  activityFields: string[];
  titleFields: string[];
  subtitleFields: string[];
  descriptionFields: string[];
}

interface ReportFilterOption {
  label: string;
  value: string | boolean;
}

interface ReportFilterDefinition {
  key: string;
  label: string;
  type: ReportFilterType;
  fieldPath?: string;
  collections: string[];
  options?: ReportFilterOption[];
  dynamic?: boolean;
  optionsLoaded?: boolean;
}

interface AppliedFilter {
  key: string;
  label?: string;
  type?: ReportFilterType;
  fieldPath?: string;
  values?: Array<string | boolean>;
  value?: string | boolean;
  from?: string;
  to?: string;
}

interface CollectionMeta {
  value: string;
  label: string;
  module: string;
}

interface ReportResult {
  id: string;
  type: string;
  module: string;
  matchedField: string;
  relevanceScore: number;
  score: number;
  title: string;
  subtitle: string;
  summary: string;
  primaryDate: string | null;
  purchaseAmount: number;
  activityCount: number;
  data: Record<string, unknown>;
}

interface ReportDetailField {
  label: string;
  value: string | number | boolean | null;
}

interface ReportDetailColumn {
  key: string;
  label: string;
}

interface ReportDetailSection {
  key: string;
  title: string;
  type: 'fields' | 'table';
  description?: string;
  fields?: ReportDetailField[];
  columns?: ReportDetailColumn[];
  rows?: Array<Record<string, string | number | boolean | null>>;
}

interface ReportDetailResponse {
  documentId: string;
  type: string;
  module: string;
  title: string;
  subtitle: string;
  status: string;
  primaryDate: string | null;
  overview: ReportDetailField[];
  sections: ReportDetailSection[];
}

interface ReportingMetadataCache {
  expiresAt: number;
  specs: CollectionSpec[];
  filters: ReportFilterDefinition[];
  collections: CollectionMeta[];
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_FILTER_OPTIONS = 12;
const FILTER_OPTIONS_CACHE_TTL_MS = 15 * 60 * 1000;
const SENSITIVE_KEYS = new Set([
  'password',
  'token',
  'refreshToken',
  'accessToken',
  'authorization',
  'otp',
  '__v',
]);
const SEARCH_EXCLUDED_FIELDS = new Set([
  'password',
  'avatar',
  'image',
  'images',
  'screenshots',
  'attachments',
  'khaltiResponse',
  'zoomJoinUrl',
  'zoomStartUrl',
  'zoomPassword',
  'path',
]);
const FILTER_EXCLUDED_FIELDS = new Set([
  'password',
  'description',
  'content',
  'message',
  'text',
  'reason',
  'adminNotes',
  'khaltiResponse',
  'avatar',
  'image',
  'images',
  'screenshots',
  'attachments',
  'path',
  'url',
]);
const FILTERABLE_NAME_PATTERN = /(role|roles|status|type|category|gender|method|mode|currency|source|city|district|state|country|issue|reportType|orderStatus|paymentStatus|is[A-Z]|is_|active|verified|deleted|premium|available|refundable|disabled)/i;
const IDENTITY_NAME_PATTERN = /(^_id$|email$|username$|reportId$|referenceId$|billNumber$|orderId$|transactionId$|pidx$|trackingNumber$|phone$)/i;
const SEARCH_PRIORITY_PATTERN = /(name|title|subject|email|username|reportId|billNumber|orderId|transactionId|pidx|issueType|organizationName|type|status|description|content|message|text|city|district|phone)/i;
const DATE_PRIORITY_FIELDS = ['selectedDate', 'scheduledAt', 'paymentDate', 'createdAt', 'updatedAt', 'startDate', 'endDate', 'deadline', 'deliveredAt'];
const TITLE_PRIORITY_FIELDS = ['billNumber', 'reportId', 'orderId', 'transactionId', 'pidx', 'title', 'name', 'subject', 'label', 'organizationName', 'email'];
const SUBTITLE_PRIORITY_FIELDS = ['orderId', 'email', 'organizationName', 'status', 'reportType', 'issueType', 'paymentType', 'orderStatus', 'paymentStatus', 'type', 'phone'];
const DESCRIPTION_PRIORITY_FIELDS = ['description', 'content', 'message', 'text', 'reason', 'adminNotes', 'issueType'];
const AMOUNT_NAME_PATTERN = /(amount|price|earning|fee|total|salary)/i;
const ACTIVITY_NAME_PATTERN = /(count|ratings|views|votes|comments|items|applicants|messages|postpone|sellers|roles|tags|paymentMethods)/i;

let reportingCache: ReportingMetadataCache | null = null;
const filterOptionsCache = new Map<string, { expiresAt: number; options: ReportFilterOption[] }>();

const isPlainObject = (value: unknown): value is Record<string, unknown> => (
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  !(value instanceof Date) &&
  !(value instanceof mongoose.Types.ObjectId)
);

const joinTextParts = (...values: unknown[]) => values
  .map((value) => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value.trim();
    if (typeof value === 'number' || typeof value === 'boolean') return String(value);
    return '';
  })
  .filter(Boolean)
  .join(', ');

const getOrderPartyDisplayName = (party: Record<string, unknown> | undefined, fallback = 'Party') => (
  String(party?.organizationName || party?.name || fallback)
);

const getOrderPartyAddress = (party: Record<string, unknown> | undefined) => {
  const deliveryAddress = isPlainObject(party?.deliveryAddress)
    ? party?.deliveryAddress as Record<string, unknown>
    : undefined;
  const location = isPlainObject(party?.location)
    ? party?.location as Record<string, unknown>
    : undefined;

  return joinTextParts(
    deliveryAddress?.addressLine1,
    party?.address,
    deliveryAddress?.city,
    deliveryAddress?.state,
    deliveryAddress?.zipCode,
    deliveryAddress?.country,
    location?.city,
    location?.district,
  ) || 'N/A';
};

const getOrderPartyContact = (party: Record<string, unknown> | undefined) => (
  joinTextParts(party?.phone, party?.email) || 'N/A'
);

const getShippingAddressText = (shippingAddress: Record<string, unknown> | undefined) => (
  joinTextParts(
    shippingAddress?.fullName,
    shippingAddress?.phone,
    shippingAddress?.addressLine1,
    shippingAddress?.city,
    shippingAddress?.state,
    shippingAddress?.zipCode,
    shippingAddress?.country,
  ) || 'N/A'
);

const ensureOrderBillingRecords = async () => {
  const orders = await Order.find({
    $or: [
      { billNumber: { $exists: false } },
      { billNumber: null },
      { deliveryCharge: { $exists: false } },
      { deliveryCharge: null },
    ],
  }).select('billNumber deliveryCharge items totalAmount');

  if (!orders.length) {
    return;
  }

  for (const order of orders) {
    const patch = getOrderBillingPatch(order);
    const patchEntries = Object.entries(patch);
    if (!patchEntries.length) {
      continue;
    }

    patchEntries.forEach(([key, value]) => {
      order.set(key, value);
    });

    await order.save();
  }
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const humanizeText = (value: string) => (
  value
    .replace(/\./g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase())
);

const toCollectionLabel = (collectionName: string) => humanizeText(collectionName);

const COLLECTION_MODULE_OVERRIDES: Record<string, string> = {
  users: 'Users',
  products: 'Marketplace',
  orders: 'Marketplace',
  payments: 'Marketplace',
  carts: 'Marketplace',
  pendingproductorders: 'Marketplace',
  productrefundrequests: 'Marketplace',
  productreviews: 'Marketplace',
  expertpackages: 'Consultation',
  bookings: 'Consultation',
  subscriptions: 'Consultation',
  consultations: 'Consultation',
  refundrequests: 'Consultation',
  withdrawalrequests: 'Consultation',
  expertavailabilities: 'Consultation',
  packageratings: 'Consultation',
  chatmessages: 'Consultation',
  conversations: 'Consultation',
  jobs: 'Jobs',
  jobapplications: 'Jobs',
  jobnotifications: 'Jobs',
  forumposts: 'Community',
  reports: 'Community',
};

const COLLECTION_FILTER_ALLOWLIST: Record<string, string[]> = {
  users: [
    'role',
    'roles',
    'paymentMethods.type',
    'expertise',
    'location.city',
    'location.district',
    'deliveryAddress.city',
    'deliveryAddress.state',
  ],
  products: [
    'category',
    'type',
    'sellerType',
    'status',
    'isDisabled',
    'isDeleted',
    'isRefundable',
  ],
  orders: [
    'paymentMethod',
    'orderStatus',
    'shippingAddress.city',
    'shippingAddress.state',
    'shippingAddress.country',
  ],
  payments: [],
  carts: [],
  pendingproductorders: [
    'paymentType',
  ],
  productrefundrequests: [
    'status',
  ],
  productreviews: [],
  expertpackages: [
    'status',
    'expertise',
  ],
  expertavailabilities: [],
  bookings: [
    'meetingStatus',
  ],
  subscriptions: [],
  consultations: [],
  refundrequests: [],
  withdrawalrequests: [],
  chatmessages: [],
  conversations: [],
  packageratings: [],
  jobs: [
    'status',
    'postedByType',
    'category',
    'salary.type',
  ],
  jobapplications: [],
  jobnotifications: [],
  forumposts: [
    'type',
    'tags',
    'isDeleted',
    'attachments.type',
    'comments.isDeleted',
    'comments.isSolution',
  ],
  reports: [
    'reportType',
    'status',
    'referenceType',
    'issueType',
  ],
};

const COLLECTION_FILTER_LABELS: Record<string, string> = {
  'users.role': 'Account Role',
  'users.roles': 'User Roles',
  'users.paymentMethods.type': 'Payment Method Type',
  'users.expertise': 'Expertise',
  'users.location.city': 'Location City',
  'users.location.district': 'Location District',
  'users.deliveryAddress.city': 'Delivery City',
  'users.deliveryAddress.state': 'Delivery State',
  'products.category': 'Product Category',
  'products.type': 'Product Type',
  'products.sellerType': 'Seller Type',
  'products.status': 'Product Status',
  'products.isDisabled': 'Disabled',
  'products.isDeleted': 'Deleted',
  'products.isRefundable': 'Refundable',
  'orders.paymentMethod': 'Payment Method',
  'orders.orderStatus': 'Order Status',
  'orders.shippingAddress.city': 'Shipping City',
  'orders.shippingAddress.state': 'Shipping State',
  'orders.shippingAddress.country': 'Shipping Country',
  'pendingproductorders.paymentType': 'Pending Payment Type',
  'productrefundrequests.status': 'Refund Status',
  'expertpackages.status': 'Package Status',
  'expertpackages.expertise': 'Package Expertise',
  'bookings.meetingStatus': 'Meeting Status',
  'jobs.status': 'Job Status',
  'jobs.postedByType': 'Posted By Type',
  'jobs.category': 'Job Category',
  'jobs.salary.type': 'Salary Type',
  'forumposts.type': 'Post Type',
  'forumposts.tags': 'Tags',
  'forumposts.isDeleted': 'Deleted Posts',
  'forumposts.attachments.type': 'Attachment Type',
  'forumposts.comments.isDeleted': 'Deleted Comments',
  'forumposts.comments.isSolution': 'Marked Solution',
  'reports.reportType': 'Report Type',
  'reports.status': 'Support Status',
  'reports.referenceType': 'Reference Type',
  'reports.issueType': 'Issue Type',
};

const COLLECTION_BOOLEAN_OPTION_LABELS: Record<string, { true: string; false: string }> = {
  'products.isDisabled': { true: 'Disabled', false: 'Enabled' },
  'products.isDeleted': { true: 'Deleted', false: 'Active' },
  'products.isRefundable': { true: 'Refundable', false: 'Not Refundable' },
  'forumposts.isDeleted': { true: 'Deleted', false: 'Active' },
  'forumposts.comments.isDeleted': { true: 'Deleted', false: 'Visible' },
  'forumposts.comments.isSolution': { true: 'Marked Solution', false: 'Not Marked' },
};

const inferModuleLabel = (collectionName: string) => {
  const mappedModule = COLLECTION_MODULE_OVERRIDES[collectionName];
  if (mappedModule) {
    return mappedModule;
  }

  const normalized = collectionName.toLowerCase();

  if (normalized.includes('user')) return 'Users';
  if (normalized.includes('product') || normalized.includes('cart') || normalized.includes('order') || normalized.includes('payment') || normalized.includes('refund')) {
    return 'Marketplace';
  }
  if (normalized.includes('job')) return 'Jobs';
  if (normalized.includes('forum') || normalized.includes('chat') || normalized.includes('conversation') || normalized.includes('report')) {
    return 'Community';
  }
  if (normalized.includes('package') || normalized.includes('booking') || normalized.includes('subscription') || normalized.includes('consultation') || normalized.includes('expert') || normalized.includes('withdrawal')) {
    return 'Consultation';
  }
  if (normalized.includes('farm') || normalized.includes('field') || normalized.includes('crop') || normalized.includes('soil') || normalized.includes('weather')) {
    return 'Farm';
  }
  return toCollectionLabel(collectionName);
};

const getFilterDefinitionKey = (collectionName: string, fieldPath: string) => `${collectionName}:${fieldPath}`;

const getFilterLabel = (collectionName: string, modelName: string | undefined, fieldPath: string) => {
  const explicitLabel = COLLECTION_FILTER_LABELS[`${collectionName}.${fieldPath}`];
  if (explicitLabel) {
    return explicitLabel;
  }

  const modelLabel = humanizeText(modelName || collectionName);
  const fieldLabel = humanizeText(fieldPath.split('.').pop() || fieldPath);
  return `${modelLabel} ${fieldLabel}`;
};

const getBooleanFilterOptions = (collectionName: string, fieldPath: string): ReportFilterOption[] => {
  const explicitLabels = COLLECTION_BOOLEAN_OPTION_LABELS[`${collectionName}.${fieldPath}`];
  if (explicitLabels) {
    return [
      { label: explicitLabels.true, value: true },
      { label: explicitLabels.false, value: false },
    ];
  }

  return [
    { label: 'True', value: true },
    { label: 'False', value: false },
  ];
};

const normalizeValue = (value: unknown): unknown => {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof mongoose.Types.ObjectId || (typeof value === 'object' && value !== null && '_bsontype' in (value as Record<string, unknown>) && (value as Record<string, unknown>)._bsontype === 'ObjectId')) {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map((entry) => normalizeValue(entry));
  }
  if (isPlainObject(value)) {
    return Object.entries(value).reduce<Record<string, unknown>>((accumulator, [key, entryValue]) => {
      if (!SENSITIVE_KEYS.has(key)) {
        accumulator[key] = normalizeValue(entryValue);
      }
      return accumulator;
    }, {});
  }
  return value;
};

const isMeaningfulValue = (value: unknown) => {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  return true;
};

const summarizePlainObject = (value: Record<string, unknown>): string | null => {
  const normalized = normalizeValue(value);
  if (!isPlainObject(normalized)) {
    return null;
  }

  const primaryKeys = [
    'title',
    'name',
    'label',
    'subject',
    'productName',
    'vendorName',
    'buyerName',
    'expertName',
    'organizationName',
    'email',
    'orderId',
    'reportId',
    'transactionId',
    'pidx',
    'referenceId',
    'type',
    'status',
    'paymentStatus',
    'orderStatus',
    'meetingStatus',
  ];

  const primaryParts = primaryKeys
    .map((key) => normalized[key])
    .filter((entry, index, array) => isMeaningfulValue(entry) && array.indexOf(entry) === index)
    .slice(0, 3)
    .map((entry) => String(entry));

  if (primaryParts.length > 0) {
    return primaryParts.join(' | ');
  }

  const scalarEntries = Object.entries(normalized)
    .filter(([key, entry]) => (
      !['_id', '__v', 'createdAt', 'updatedAt'].includes(key) &&
      isMeaningfulValue(entry) &&
      (typeof entry === 'string' || typeof entry === 'number' || typeof entry === 'boolean')
    ))
    .slice(0, 3)
    .map(([key, entry]) => `${humanizeText(key)}: ${String(entry)}`);

  if (scalarEntries.length > 0) {
    return scalarEntries.join(' | ');
  }

  if (isMeaningfulValue(normalized._id)) {
    return String(normalized._id);
  }

  return null;
};

const formatDetailValue = (value: unknown): string | number | boolean | null => {
  if (!isMeaningfulValue(value)) return null;

  if (value instanceof Date) {
    return value.toISOString();
  }

  if (value instanceof mongoose.Types.ObjectId) {
    return String(value);
  }

  if (Array.isArray(value)) {
    const normalizedArray = value
      .map((entry) => formatDetailValue(entry))
      .filter((entry) => entry !== null);

    if (!normalizedArray.length) return null;
    if (normalizedArray.every((entry) => typeof entry === 'string' || typeof entry === 'number' || typeof entry === 'boolean')) {
      return normalizedArray.join(', ');
    }
    return JSON.stringify(normalizeValue(value));
  }

  if (isPlainObject(value)) {
    return summarizePlainObject(value) || JSON.stringify(normalizeValue(value));
  }

  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }

  return String(value);
};

const buildDetailFields = (entries: Array<[string, unknown]>): ReportDetailField[] => (
  entries
    .map(([label, value]) => ({
      label,
      value: formatDetailValue(value),
    }))
    .filter((entry) => entry.value !== null)
);

const buildFieldsSection = (key: string, title: string, entries: Array<[string, unknown]>, description?: string): ReportDetailSection | null => {
  const fields = buildDetailFields(entries);
  if (!fields.length) return null;

  return {
    key,
    title,
    type: 'fields',
    description,
    fields,
  };
};

const flattenRecordEntries = (value: unknown, prefix = ''): Array<[string, unknown]> => {
  if (!isMeaningfulValue(value)) {
    return [];
  }

  if (Array.isArray(value)) {
    if (value.every((entry) => !isPlainObject(entry) && !Array.isArray(entry))) {
      return prefix ? [[humanizeText(prefix), value]] : [];
    }

    return prefix ? [[humanizeText(prefix), normalizeValue(value)]] : [];
  }

  if (isPlainObject(value)) {
    return Object.entries(value).flatMap(([key, entry]) => {
      if (SENSITIVE_KEYS.has(key)) {
        return [];
      }

      const nextPrefix = prefix ? `${prefix}.${key}` : key;
      return flattenRecordEntries(entry, nextPrefix);
    });
  }

  if (!prefix) {
    return [];
  }

  return [[humanizeText(prefix), value]];
};

const buildTableSection = (
  key: string,
  title: string,
  columns: ReportDetailColumn[],
  rows: Array<Record<string, unknown>>,
  description?: string,
): ReportDetailSection | null => {
  if (!rows.length) return null;

  const normalizedRows = rows.map((row) => Object.entries(row).reduce<Record<string, string | number | boolean | null>>((accumulator, [key, value]) => {
    accumulator[key] = formatDetailValue(value);
    return accumulator;
  }, {}));

  return {
    key,
    title,
    type: 'table',
    description,
    columns,
    rows: normalizedRows,
  };
};

const compactSections = (sections: Array<ReportDetailSection | null>) => sections.filter((section): section is ReportDetailSection => Boolean(section));

const getUserAccountStatus = (user: Record<string, unknown>) => {
  if (user.isActive === false) return 'Banned';

  const suspendedUntil = user.suspendedUntil ? new Date(String(user.suspendedUntil)) : null;
  if (suspendedUntil && !Number.isNaN(suspendedUntil.getTime()) && suspendedUntil > new Date()) {
    return 'Suspended';
  }

  return 'Active';
};

const isDeletedRecord = (record: Record<string, unknown>) => (
  record.isDeleted === true || String(record.status || '').toLowerCase() === 'deleted'
);

const isDisabledRecord = (record: Record<string, unknown>) => (
  record.isDisabled === true || String(record.status || '').toLowerCase() === 'disabled'
);

const getDeletionActorLabel = (value: unknown): string | null => {
  if (!isMeaningfulValue(value)) return null;

  if (value instanceof mongoose.Types.ObjectId) {
    return String(value);
  }

  if (isPlainObject(value)) {
    return summarizePlainObject(value) || String((value as Record<string, unknown>)._id || '');
  }

  return String(value);
};

const getDeletionTimestamp = (record: Record<string, unknown>) => {
  if (isMeaningfulValue(record.deletedAt)) {
    return record.deletedAt;
  }

  if (isDeletedRecord(record) && isMeaningfulValue(record.updatedAt)) {
    return record.updatedAt;
  }

  return null;
};

const getDeletionAuditEntries = (record: Record<string, unknown>): Array<[string, unknown]> => {
  if (!isDeletedRecord(record)) {
    return [];
  }

  return [
    ['Deleted By', getDeletionActorLabel(record.deletedBy)],
    ['Deleted At', getDeletionTimestamp(record)],
    ['Deletion Reason', record.deletionReason],
  ];
};

const buildDeletionAuditSection = (key: string, record: Record<string, unknown>, title = 'Deletion Audit') => (
  buildFieldsSection(key, title, getDeletionAuditEntries(record))
);

const getDisableTimestamp = (record: Record<string, unknown>) => {
  if (isMeaningfulValue(record.disabledAt)) {
    return record.disabledAt;
  }

  if (isDisabledRecord(record) && isMeaningfulValue(record.updatedAt)) {
    return record.updatedAt;
  }

  return null;
};

const getDisableAuditEntries = (record: Record<string, unknown>): Array<[string, unknown]> => {
  if (!isDisabledRecord(record)) {
    return [];
  }

  return [
    ['Disabled By', getDeletionActorLabel(record.disabledBy)],
    ['Disabled At', getDisableTimestamp(record)],
    ['Disable Reason', record.disabledReason],
  ];
};

const buildDisableAuditSection = (key: string, record: Record<string, unknown>, title = 'Disable Audit') => (
  buildFieldsSection(key, title, getDisableAuditEntries(record))
);

const getPrimaryRecordStatus = (collectionName: string, record: Record<string, unknown>) => {
  if (collectionName === 'users') {
    return getUserAccountStatus(record);
  }

  if (isDeletedRecord(record)) {
    return 'Deleted';
  }

  if (isDisabledRecord(record)) {
    return 'Disabled';
  }

  const directStatus = ['status', 'meetingStatus', 'paymentStatus', 'orderStatus']
    .map((key) => record[key])
    .find((value) => isMeaningfulValue(value));

  if (directStatus !== undefined) {
    return String(directStatus);
  }

  if (record.isDeleted === false) {
    return 'Active';
  }

  return 'Record';
};

const getModelForCollection = (collectionName: string): Model<any> | undefined => (
  Object.values(mongoose.models).find((model) => model.collection.name === collectionName)
);

const getPopulatePathsForModel = (model: Model<any>) => {
  const paths = new Set<string>();

  model.schema.eachPath((path: string, schemaType: any) => {
    if (schemaType?.options?.ref) {
      paths.add(path);
      return;
    }

    if (schemaType?.instance === 'Array' && schemaType?.caster?.options?.ref) {
      paths.add(path);
    }
  });

  return Array.from(paths);
};

const getPathValues = (document: unknown, path: string): unknown[] => {
  const segments = path.split('.');

  const walk = (value: unknown, index: number): unknown[] => {
    if (value === null || value === undefined) return [];
    if (index >= segments.length) return [value];
    if (Array.isArray(value)) {
      return value.flatMap((entry) => walk(entry, index));
    }
    if (!isPlainObject(value) && !(value instanceof mongoose.Types.ObjectId)) return [];

    const nextValue = (value as Record<string, unknown>)[segments[index]];
    return walk(nextValue, index + 1);
  };

  return walk(document, 0);
};

const getFirstPathValue = (document: unknown, paths: string[]): unknown => {
  for (const path of paths) {
    const values = getPathValues(document, path);
    const firstValue = values.find((value) => value !== null && value !== undefined && value !== '');
    if (firstValue !== undefined) {
      return firstValue;
    }
  }
  return undefined;
};

const getFirstStringValue = (document: unknown, paths: string[]): string => {
  const value = getFirstPathValue(document, paths);
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Date) return value.toISOString();
  return '';
};

const getFirstFiniteNumber = (document: unknown, paths: string[]): number => {
  for (const path of paths) {
    const values = getPathValues(document, path);
    for (const value of values) {
      if (typeof value === 'number' && Number.isFinite(value)) return value;
      if (typeof value === 'string') {
        const parsed = Number(value);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
  }
  return 0;
};

const getPrimaryDateValue = (document: unknown, paths: string[]): string | null => {
  for (const path of paths) {
    const values = getPathValues(document, path);
    for (const value of values) {
      const date = value instanceof Date ? value : new Date(String(value));
      if (!Number.isNaN(date.getTime())) {
        return date.toISOString();
      }
    }
  }
  return null;
};

const getActivityCountValue = (document: unknown, paths: string[]): number => {
  let total = 0;

  for (const path of paths) {
    const values = getPathValues(document, path);
    for (const value of values) {
      if (Array.isArray(value)) {
        total += value.length;
      } else if (typeof value === 'number' && Number.isFinite(value)) {
        total += value;
      }
    }
  }

  return total;
};

const getSchemaFieldSpec = (path: string, schemaType: any): FieldSpec | null => {
  if (!schemaType || path.includes('$') || path === '__v') return null;

  const fieldName = path.split('.').pop() || path;
  if (SEARCH_EXCLUDED_FIELDS.has(fieldName)) return null;

  if (schemaType.instance === 'String') {
    const enumValues = Array.isArray(schemaType.enumValues) ? schemaType.enumValues.filter(Boolean) : [];
    return { path, type: 'string', enumValues };
  }
  if (schemaType.instance === 'Number') return { path, type: 'number' };
  if (schemaType.instance === 'Boolean') return { path, type: 'boolean' };
  if (schemaType.instance === 'Date') return { path, type: 'date' };
  if (schemaType.instance === 'ObjectId') return { path, type: 'objectId' };
  if (schemaType.instance === 'Array') {
    const caster = schemaType.caster;
    if (caster?.instance === 'String') {
      const enumValues = Array.isArray(caster.enumValues) ? caster.enumValues.filter(Boolean) : [];
      return { path, type: 'stringArray', enumValues };
    }
    if (caster?.instance === 'ObjectId') {
      return { path, type: 'objectIdArray' };
    }
  }

  return null;
};

const inferFieldType = (value: unknown): FieldType | null => {
  if (typeof value === 'string') return 'string';
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  if (value instanceof Date) return 'date';
  if (value instanceof mongoose.Types.ObjectId || (typeof value === 'object' && value !== null && '_bsontype' in (value as Record<string, unknown>) && (value as Record<string, unknown>)._bsontype === 'ObjectId')) {
    return 'objectId';
  }
  if (Array.isArray(value)) {
    const firstMeaningful = value.find((entry) => entry !== null && entry !== undefined);
    if (typeof firstMeaningful === 'string') return 'stringArray';
    if (firstMeaningful instanceof mongoose.Types.ObjectId || (typeof firstMeaningful === 'object' && firstMeaningful !== null && '_bsontype' in (firstMeaningful as Record<string, unknown>) && (firstMeaningful as Record<string, unknown>)._bsontype === 'ObjectId')) {
      return 'objectIdArray';
    }
  }
  return null;
};

const inferSampleFieldSpecs = (document: Record<string, unknown>, prefix = '', depth = 0, bucket: Record<string, FieldSpec> = {}): Record<string, FieldSpec> => {
  if (depth > 2) return bucket;

  for (const [key, value] of Object.entries(document)) {
    if (SENSITIVE_KEYS.has(key)) continue;

    const path = prefix ? `${prefix}.${key}` : key;
    const fieldType = inferFieldType(value);

    if (fieldType) {
      bucket[path] = { path, type: fieldType };
      continue;
    }

    if (isPlainObject(value)) {
      inferSampleFieldSpecs(value, path, depth + 1, bucket);
    }
  }

  return bucket;
};

const getSearchFieldPriority = (path: string) => {
  const fieldName = path.split('.').pop() || path;
  if (fieldName === '_id') return 100;
  if (IDENTITY_NAME_PATTERN.test(fieldName)) return 95;
  if (SEARCH_PRIORITY_PATTERN.test(fieldName)) return 80;
  return 40;
};

const sortPathsByPriority = (paths: string[], priorityList: string[]) => {
  const uniquePaths = Array.from(new Set(paths));
  return uniquePaths.sort((left, right) => {
    const leftName = left.split('.').pop() || left;
    const rightName = right.split('.').pop() || right;
    const leftIndex = priorityList.indexOf(leftName);
    const rightIndex = priorityList.indexOf(rightName);

    if (leftIndex !== -1 || rightIndex !== -1) {
      if (leftIndex === -1) return 1;
      if (rightIndex === -1) return -1;
      return leftIndex - rightIndex;
    }

    return left.localeCompare(right);
  });
};

const buildCollectionSpec = async (collectionName: string, model: Model<any> | undefined): Promise<CollectionSpec | null> => {
  const db = mongoose.connection.db;
  if (!db) return null;

  let fieldSpecs: Record<string, FieldSpec> = {};

  if (model) {
    model.schema.eachPath((path: string, schemaType: any) => {
      const fieldSpec = getSchemaFieldSpec(path, schemaType);
      if (fieldSpec) {
        fieldSpecs[path] = fieldSpec;
      }
    });
  }

  if (Object.keys(fieldSpecs).length === 0) {
    const samples = await db.collection(collectionName).find({}, { projection: { password: 0 } }).limit(3).toArray();
    samples.forEach((sample) => {
      fieldSpecs = {
        ...fieldSpecs,
        ...inferSampleFieldSpecs(sample as Record<string, unknown>),
      };
    });
  }

  fieldSpecs._id = fieldSpecs._id || { path: '_id', type: 'objectId' };

  const fieldEntries = Object.values(fieldSpecs);
  const searchFields = fieldEntries
    .filter((field) => {
      const fieldName = field.path.split('.').pop() || field.path;
      if (SEARCH_EXCLUDED_FIELDS.has(fieldName)) return false;
      if (field.type === 'string' || field.type === 'stringArray' || field.type === 'number') return true;
      if (field.path === '_id') return true;
      return false;
    })
    .sort((left, right) => getSearchFieldPriority(right.path) - getSearchFieldPriority(left.path))
    .map((field) => field.path);

  let filterFields = fieldEntries
    .filter((field) => {
      const fieldName = field.path.split('.').pop() || field.path;
      if (FILTER_EXCLUDED_FIELDS.has(fieldName) || field.path === '_id') return false;
      if (field.type === 'boolean') return true;
      if (field.type === 'string' || field.type === 'stringArray') {
        return (field.enumValues?.length || 0) > 0 || FILTERABLE_NAME_PATTERN.test(field.path);
      }
      return false;
    });

  const collectionAllowlist = COLLECTION_FILTER_ALLOWLIST[collectionName];
  if (collectionAllowlist) {
    filterFields = filterFields.filter((field) => collectionAllowlist.includes(field.path));
  }

  const referenceFields = fieldEntries
    .filter((field) => field.type === 'objectId' || field.type === 'objectIdArray')
    .map((field) => field.path);

  const stringIdentityFields = fieldEntries
    .filter((field) => (field.type === 'string' || field.type === 'stringArray') && IDENTITY_NAME_PATTERN.test(field.path.split('.').pop() || field.path))
    .map((field) => field.path);

  const dateFields = sortPathsByPriority(
    fieldEntries.filter((field) => field.type === 'date').map((field) => field.path),
    DATE_PRIORITY_FIELDS,
  );

  const amountFields = fieldEntries
    .filter((field) => field.type === 'number' && AMOUNT_NAME_PATTERN.test(field.path.split('.').pop() || field.path))
    .map((field) => field.path);

  const activityFields = fieldEntries
    .filter((field) => ACTIVITY_NAME_PATTERN.test(field.path.split('.').pop() || field.path))
    .map((field) => field.path);

  const stringFields = fieldEntries.filter((field) => field.type === 'string').map((field) => field.path);
  const titleFields = sortPathsByPriority(stringFields.filter((path) => TITLE_PRIORITY_FIELDS.includes(path.split('.').pop() || path)), TITLE_PRIORITY_FIELDS);
  const subtitleFields = sortPathsByPriority(stringFields.filter((path) => SUBTITLE_PRIORITY_FIELDS.includes(path.split('.').pop() || path)), SUBTITLE_PRIORITY_FIELDS);
  const descriptionFields = sortPathsByPriority(stringFields.filter((path) => DESCRIPTION_PRIORITY_FIELDS.includes(path.split('.').pop() || path)), DESCRIPTION_PRIORITY_FIELDS);

  return {
    collectionName,
    modelName: model?.modelName,
    fieldSpecs,
    searchFields,
    filterFields,
    referenceFields,
    stringIdentityFields,
    dateFields,
    amountFields,
    activityFields,
    titleFields,
    subtitleFields,
    descriptionFields,
  };
};

const getFieldOptions = async (collectionName: string, field: FieldSpec, search = ''): Promise<ReportFilterOption[]> => {
  const db = mongoose.connection.db;
  if (!db) return [];

  if (field.type === 'boolean') {
    return [
      { label: 'True', value: true },
      { label: 'False', value: false },
    ];
  }

  if (field.enumValues && field.enumValues.length > 0) {
    return field.enumValues
      .slice(0, MAX_FILTER_OPTIONS)
      .map((value) => ({ label: humanizeText(value), value }));
  }

  if (field.type !== 'string' && field.type !== 'stringArray') {
    return [];
  }

  const collection = mongoose.connection.db?.collection(collectionName);
  if (!collection) return [];

  try {
    const pipeline: Record<string, unknown>[] = [];
    const matchCondition: Record<string, unknown> = {
      [field.path]: { $exists: true, $nin: ['', null] },
    };

    if (search.trim()) {
      matchCondition[field.path] = {
        ...((matchCondition[field.path] as Record<string, unknown>) || {}),
        $regex: new RegExp(escapeRegExp(search.trim()), 'i'),
      };
    }

    if (field.type === 'stringArray') {
      pipeline.push({ $unwind: `$${field.path}` });
    }

    pipeline.push({ $match: matchCondition });
    pipeline.push({
      $group: {
        _id: `$${field.path}`,
        count: { $sum: 1 },
      },
    });
    pipeline.push({ $sort: { count: -1, _id: 1 } });
    pipeline.push({ $limit: MAX_FILTER_OPTIONS });

    const options = await collection.aggregate(pipeline).toArray();

    return options
      .filter((entry) => typeof entry._id === 'string' && entry._id.trim())
      .map((entry) => ({
        label: humanizeText(entry._id as string),
        value: entry._id as string,
      }));
  } catch {
    return [];
  }
};

const buildUserStatusCondition = (rawValues: Array<string | boolean>) => {
  const now = new Date();
  const values = rawValues.map((value) => String(value).toLowerCase()).filter(Boolean);
  const conditions: Record<string, unknown>[] = [];

  values.forEach((value) => {
    if (value === 'active') {
      conditions.push({
        isActive: true,
        $or: [
          { suspendedUntil: null },
          { suspendedUntil: { $exists: false } },
          { suspendedUntil: { $lte: now } },
        ],
      });
      return;
    }

    if (value === 'suspended') {
      conditions.push({
        suspendedUntil: { $gt: now },
      });
      return;
    }

    if (value === 'banned') {
      conditions.push({
        isActive: false,
      });
    }
  });

  if (!conditions.length) return null;
  if (conditions.length === 1) return conditions[0];
  return { $or: conditions };
};

const getReportingMetadata = async (): Promise<ReportingMetadataCache> => {
  if (reportingCache && reportingCache.expiresAt > Date.now()) {
    return reportingCache;
  }

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database connection not ready');
  }

  const collectionInfos = await db.listCollections().toArray();
  const modelMap = new Map<string, Model<any>>();
  Object.values(mongoose.models).forEach((model) => {
    modelMap.set(model.collection.name, model);
  });

  const specs = (
    await Promise.all(
      collectionInfos
        .filter((entry) => !entry.name.startsWith('system.'))
        .map((entry) => buildCollectionSpec(entry.name, modelMap.get(entry.name))),
    )
  ).filter((entry): entry is CollectionSpec => Boolean(entry));

  const groupedFilterMap = new Map<string, ReportFilterDefinition>();
  groupedFilterMap.set('__collection', {
    key: '__collection',
    label: 'Collection',
    type: 'string',
    collections: specs.map((spec) => spec.collectionName),
    options: specs.map((spec) => ({
      label: toCollectionLabel(spec.collectionName),
      value: spec.collectionName,
    })),
    optionsLoaded: true,
  });

  if (specs.some((spec) => spec.dateFields.length > 0)) {
    groupedFilterMap.set('__primaryDate', {
      key: '__primaryDate',
      label: 'Date Range',
      type: 'dateRange',
      collections: specs.filter((spec) => spec.dateFields.length > 0).map((spec) => spec.collectionName),
      optionsLoaded: true,
    });
  }

  if (specs.some((spec) => spec.collectionName === 'users')) {
    groupedFilterMap.set('__userStatus', {
      key: '__userStatus',
      label: 'User Status',
      type: 'string',
      collections: ['users'],
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Suspended', value: 'suspended' },
        { label: 'Banned', value: 'banned' },
      ],
      optionsLoaded: true,
    });
  }

  for (const spec of specs) {
    for (const field of spec.filterFields) {
      const key = getFilterDefinitionKey(spec.collectionName, field.path);
      const enumOptions = (field.enumValues || [])
        .slice(0, MAX_FILTER_OPTIONS)
        .map((value) => ({
          label: humanizeText(value),
          value,
        }));
      const isBoolean = field.type === 'boolean';
      const isDynamicStringFilter = !isBoolean && enumOptions.length === 0;

      groupedFilterMap.set(key, {
        key,
        label: getFilterLabel(spec.collectionName, spec.modelName, field.path),
        type: isBoolean ? 'boolean' : 'string',
        fieldPath: field.path,
        collections: [spec.collectionName],
        options: isBoolean ? getBooleanFilterOptions(spec.collectionName, field.path) : enumOptions,
        dynamic: isDynamicStringFilter,
        optionsLoaded: isBoolean || enumOptions.length > 0,
      });
    }
  }

  const filters = Array.from(groupedFilterMap.values())
    .filter((filter) => filter.type === 'dateRange' || filter.type === 'boolean' || Boolean(filter.dynamic) || (filter.options && filter.options.length > 1))
    .sort((left, right) => {
      if (left.key === '__collection') return -1;
      if (right.key === '__collection') return 1;
      if (left.key === '__primaryDate') return -1;
      if (right.key === '__primaryDate') return 1;
      return left.label.localeCompare(right.label);
    });

  const collections = specs.map((spec) => ({
    value: spec.collectionName,
    label: toCollectionLabel(spec.collectionName),
    module: inferModuleLabel(spec.collectionName),
  }));

  reportingCache = {
    expiresAt: Date.now() + CACHE_TTL_MS,
    specs,
    filters,
    collections,
  };

  return reportingCache;
};

const getFilterOptionsFromMetadata = async (
  metadata: ReportingMetadataCache,
  filterKey: string,
  search = '',
  allowedCollections: string[] = [],
): Promise<ReportFilterOption[]> => {
  const normalizedSearch = search.trim().toLowerCase();
  const normalizedCollections = allowedCollections.slice().sort().join(',');
  const cacheKey = `${filterKey}::${normalizedSearch}::${normalizedCollections}`;
  const cached = filterOptionsCache.get(cacheKey);

  if (cached && cached.expiresAt > Date.now()) {
    return cached.options;
  }

  const definition = metadata.filters.find((filter) => filter.key === filterKey);
  if (!definition) return [];
  const scopedCollections = allowedCollections.length > 0
    ? definition.collections.filter((collectionName) => allowedCollections.includes(collectionName))
    : definition.collections;

  if (filterKey === '__collection') {
    const collectionOptions = (definition.options || []).filter((option) => (
      scopedCollections.includes(String(option.value)) &&
      (!normalizedSearch || option.label.toLowerCase().includes(normalizedSearch) || String(option.value).toLowerCase().includes(normalizedSearch))
    ));
    filterOptionsCache.set(cacheKey, {
      expiresAt: Date.now() + FILTER_OPTIONS_CACHE_TTL_MS,
      options: collectionOptions,
    });
    return collectionOptions;
  }

  if (definition.type === 'dateRange') {
    return [];
  }

  if (definition.type === 'boolean') {
    return definition.options || [
      { label: 'True', value: true },
      { label: 'False', value: false },
    ];
  }

  const relevantSpecs = metadata.specs.filter((spec) => (
    scopedCollections.includes(spec.collectionName) &&
    Boolean(spec.fieldSpecs[definition.fieldPath || definition.key])
  ));

  const optionGroups = await Promise.all(
    relevantSpecs.map(async (spec) => {
      const field = spec.fieldSpecs[definition.fieldPath || definition.key];
      if (!field) return [];

      if (field.enumValues && field.enumValues.length > 0) {
        return field.enumValues
          .filter((value) => !normalizedSearch || value.toLowerCase().includes(normalizedSearch))
          .slice(0, MAX_FILTER_OPTIONS)
          .map((value) => ({
            label: humanizeText(value),
            value,
          }));
      }

      return getFieldOptions(spec.collectionName, field, search);
    }),
  );

  const mergedOptions = Array.from(
    new Map(
      [...(definition.options || []), ...optionGroups.flat()].map((option) => [String(option.value), option]),
    ).values(),
  )
    .sort((left, right) => left.label.localeCompare(right.label))
    .slice(0, Math.max(MAX_FILTER_OPTIONS, 20));

  filterOptionsCache.set(cacheKey, {
    expiresAt: Date.now() + FILTER_OPTIONS_CACHE_TTL_MS,
    options: mergedOptions,
  });

  return mergedOptions;
};

const parseFilters = (rawFilters: unknown): AppliedFilter[] => {
  if (!rawFilters) return [];

  try {
    const parsed = typeof rawFilters === 'string' ? JSON.parse(rawFilters) : rawFilters;

    if (Array.isArray(parsed)) {
      return parsed.filter(Boolean) as AppliedFilter[];
    }

    if (isPlainObject(parsed)) {
      return Object.entries(parsed).map(([key, value]) => {
        if (Array.isArray(value)) {
          return { key, values: value as Array<string | boolean> };
        }
        if (isPlainObject(value)) {
          return { key, ...(value as Record<string, unknown>) } as AppliedFilter;
        }
        return { key, value: value as string | boolean };
      });
    }
  } catch (error) {
    return [];
  }

  return [];
};

const buildMatchCondition = (field: FieldSpec, filter: AppliedFilter): Record<string, unknown> | null => {
  const fieldPath = filter.fieldPath || field.path;
  const values = filter.values ?? (filter.value !== undefined ? [filter.value] : []);

  if (field.type === 'boolean') {
    const normalizedValues = Array.from(new Set(
      values
        .map((value) => (typeof value === 'boolean' ? value : String(value).toLowerCase() === 'true'))
        .filter((value) => typeof value === 'boolean'),
    ));

    if (!normalizedValues.length) return null;
    if (normalizedValues.length === 1) {
      return { [fieldPath]: normalizedValues[0] };
    }

    return { [fieldPath]: { $in: normalizedValues } };
  }

  if (field.type === 'string' || field.type === 'stringArray') {
    const cleanValues = values.map((value) => String(value)).filter(Boolean);
    if (!cleanValues.length) return null;
    return { [fieldPath]: cleanValues.length === 1 ? cleanValues[0] : { $in: cleanValues } };
  }

  return null;
};

const buildCollectionFilterQuery = (
  spec: CollectionSpec,
  filters: AppliedFilter[],
  logic: FilterLogic,
): Record<string, unknown> | null => {
  if (!filters.length) return {};

  const conditions: Record<string, unknown>[] = [];
  const scopedFilters = filters.filter((filter) => filter.key !== '__collection');
  const requestedSpecificFilterCount = scopedFilters.filter((filter) => filter.key !== '__primaryDate').length;
  let appliedSpecificFilterCount = 0;

  for (const filter of filters) {
    if (filter.key === '__collection') {
      const values = (filter.values ?? (filter.value !== undefined ? [filter.value] : [])).map((value) => String(value));
      if (!values.length) continue;
      if (!values.includes(spec.collectionName)) {
        return null;
      }
      continue;
    }

    if (filter.key === '__primaryDate') {
      if (!spec.dateFields.length) {
        return null;
      }

      const range: Record<string, Date> = {};
      if (filter.from) {
        const fromDate = new Date(filter.from);
        if (!Number.isNaN(fromDate.getTime())) {
          range.$gte = fromDate;
        }
      }
      if (filter.to) {
        const toDate = new Date(filter.to);
        if (!Number.isNaN(toDate.getTime())) {
          toDate.setHours(23, 59, 59, 999);
          range.$lte = toDate;
        }
      }

      if (Object.keys(range).length > 0) {
        conditions.push({ [spec.dateFields[0]]: range });
      }
      continue;
    }

    if (filter.key === '__userStatus') {
      if (spec.collectionName !== 'users') {
        continue;
      }

      appliedSpecificFilterCount += 1;
      const userStatusValues = filter.values ?? (filter.value !== undefined ? [filter.value] : []);
      const userStatusCondition = buildUserStatusCondition(userStatusValues);

      if (userStatusCondition) {
        conditions.push(userStatusCondition);
      }
      continue;
    }

    const fieldPath = filter.fieldPath || filter.key;
    const field = spec.fieldSpecs[fieldPath];
    if (!field) {
      continue;
    }

    appliedSpecificFilterCount += 1;
    const condition = buildMatchCondition(field, filter);
    if (condition) {
      conditions.push(condition);
    }
  }

  if (requestedSpecificFilterCount > 0 && appliedSpecificFilterCount === 0) {
    return null;
  }

  if (!conditions.length) return {};
  if (logic === 'or') return { $or: conditions };
  return { $and: conditions };
};

const buildCollectionSearchQuery = (spec: CollectionSpec, search: string): Record<string, unknown> => {
  if (!search) return {};

  const trimmedSearch = search.trim();
  if (!trimmedSearch) return {};

  const conditions: Record<string, unknown>[] = [];
  const regex = new RegExp(escapeRegExp(trimmedSearch), 'i');
  const looksLikeObjectId = mongoose.isValidObjectId(trimmedSearch);
  const objectIdValue = looksLikeObjectId ? new mongoose.Types.ObjectId(trimmedSearch) : null;
  const numericValue = Number(trimmedSearch);

  if (objectIdValue) {
    conditions.push({ _id: objectIdValue });
    spec.referenceFields.forEach((fieldPath) => {
      conditions.push({ [fieldPath]: objectIdValue });
    });
  }

  spec.searchFields.forEach((fieldPath) => {
    if (fieldPath === '_id') return;
    const field = spec.fieldSpecs[fieldPath];
    if (!field) return;

    if (field.type === 'string' || field.type === 'stringArray') {
      if (IDENTITY_NAME_PATTERN.test(fieldPath.split('.').pop() || fieldPath)) {
        conditions.push({ [fieldPath]: trimmedSearch });
      }
      conditions.push({ [fieldPath]: regex });
    }

    if (field.type === 'number' && Number.isFinite(numericValue)) {
      conditions.push({ [fieldPath]: numericValue });
    }
  });

  if (!conditions.length) return {};
  return { $or: conditions };
};

const combineQueries = (...queries: Array<Record<string, unknown> | null>): Record<string, unknown> => {
  const validQueries = queries.filter((query) => query && Object.keys(query).length > 0) as Record<string, unknown>[];
  if (!validQueries.length) return {};
  if (validQueries.length === 1) return validQueries[0];
  return { $and: validQueries };
};

const getCollectionSort = (spec: CollectionSpec, sort: ReportSortOption): Record<string, 1 | -1> => {
  const primaryDateField = spec.dateFields[0];
  const primaryTextField = spec.titleFields[0] || spec.subtitleFields[0];

  if (sort === 'oldest' && primaryDateField) {
    return { [primaryDateField]: 1 };
  }
  if (sort === 'alphabetical' && primaryTextField) {
    if (primaryDateField) {
      return { [primaryTextField]: 1, [primaryDateField]: -1 };
    }
    return { [primaryTextField]: 1 };
  }
  if (primaryDateField) {
    return { [primaryDateField]: -1 };
  }
  return { _id: -1 };
};

const getValueMatchScore = (value: unknown, search: string): { matched: boolean; score: number } => {
  if (value === null || value === undefined) return { matched: false, score: 0 };

  const normalizedSearch = search.trim().toLowerCase();

  if (value instanceof mongoose.Types.ObjectId) {
    const stringValue = value.toString().toLowerCase();
    if (stringValue === normalizedSearch) return { matched: true, score: 1 };
    return { matched: false, score: 0 };
  }

  if (value instanceof Date) {
    const stringValue = value.toISOString().toLowerCase();
    if (stringValue.includes(normalizedSearch)) return { matched: true, score: 0.55 };
    return { matched: false, score: 0 };
  }

  if (typeof value === 'string') {
    const normalizedValue = value.toLowerCase();
    if (normalizedValue === normalizedSearch) return { matched: true, score: 0.98 };
    if (normalizedValue.startsWith(normalizedSearch)) return { matched: true, score: 0.9 };
    if (normalizedValue.includes(normalizedSearch)) return { matched: true, score: 0.75 };
    return { matched: false, score: 0 };
  }

  if (typeof value === 'number') {
    const normalizedValue = String(value);
    if (normalizedValue === search.trim()) return { matched: true, score: 0.88 };
  }

  if (typeof value === 'boolean') {
    const normalizedValue = String(value).toLowerCase();
    if (normalizedValue === normalizedSearch) return { matched: true, score: 0.7 };
  }

  return { matched: false, score: 0 };
};

const getDirectMatchMeta = (document: Record<string, unknown>, spec: CollectionSpec, search: string) => {
  if (!search) {
    return { matchedField: 'latest', score: 0.45 };
  }

  let bestField = 'search';
  let bestScore = 0.4;

  for (const fieldPath of spec.searchFields) {
    const values = getPathValues(document, fieldPath);
    for (const value of values) {
      const match = getValueMatchScore(value, search);
      if (!match.matched) continue;

      const fieldName = fieldPath.split('.').pop() || fieldPath;
      const priorityBoost = IDENTITY_NAME_PATTERN.test(fieldName) ? 0.08 : SEARCH_PRIORITY_PATTERN.test(fieldName) ? 0.04 : 0;
      const score = Math.min(1, match.score + priorityBoost);
      if (score > bestScore) {
        bestScore = score;
        bestField = fieldPath;
      }
    }
  }

  return { matchedField: bestField, score: bestScore };
};

const getRelationMatchMeta = (
  document: Record<string, unknown>,
  spec: CollectionSpec,
  objectIds: string[],
  stringTokens: string[],
) => {
  for (const fieldPath of spec.referenceFields) {
    const values = getPathValues(document, fieldPath).map((value) => String(value));
    if (values.some((value) => objectIds.includes(value))) {
      return { matchedField: `${fieldPath} (related)`, score: 0.58 };
    }
  }

  for (const fieldPath of spec.stringIdentityFields) {
    const values = getPathValues(document, fieldPath).map((value) => String(value));
    if (values.some((value) => stringTokens.includes(value))) {
      return { matchedField: `${fieldPath} (related)`, score: 0.55 };
    }
  }

  return { matchedField: 'related record', score: 0.5 };
};

const buildPreview = (document: Record<string, unknown>, spec: CollectionSpec) => {
  const title = getFirstStringValue(document, spec.titleFields) || `${toCollectionLabel(spec.collectionName)} Record`;
  const subtitle = getFirstStringValue(document, spec.subtitleFields);
  const summary = getFirstStringValue(document, spec.descriptionFields).slice(0, 220);

  return {
    title,
    subtitle,
    summary,
  };
};

const buildResultItem = (
  document: Record<string, unknown>,
  spec: CollectionSpec,
  matchedField: string,
  score: number,
): ReportResult => {
  const preview = buildPreview(document, spec);
  const normalizedDocument = normalizeValue(document) as Record<string, unknown>;
  const primaryDate = getPrimaryDateValue(document, spec.dateFields);
  const purchaseAmount = getFirstFiniteNumber(document, spec.amountFields);
  const activityCount = getActivityCountValue(document, spec.activityFields);
  const normalizedId = String(document._id || `${spec.collectionName}-${Math.random().toString(36).slice(2)}`);

  return {
    id: `${spec.collectionName}:${normalizedId}`,
    type: spec.collectionName,
    module: inferModuleLabel(spec.collectionName),
    matchedField,
    relevanceScore: score,
    score,
    title: preview.title,
    subtitle: preview.subtitle,
    summary: preview.summary,
    primaryDate,
    purchaseAmount,
    activityCount,
    data: normalizedDocument,
  };
};

const shouldExpandRelations = (search: string, results: ReportResult[]) => {
  if (!search.trim()) return false;

  return results.some((result) => {
    const normalizedField = result.matchedField.toLowerCase();
    return result.relevanceScore >= 0.92 && (normalizedField.includes('_id') || normalizedField.includes('email') || normalizedField.includes('username') || normalizedField.includes('reportid') || normalizedField.includes('orderid') || normalizedField.includes('transactionid') || normalizedField.includes('pidx') || normalizedField.includes('phone'));
  });
};

const buildRelationTokens = (results: ReportResult[], specs: CollectionSpec[]) => {
  const objectIds = new Set<string>();
  const stringTokens = new Set<string>();
  const specMap = new Map(specs.map((spec) => [spec.collectionName, spec]));

  results.forEach((result) => {
    const spec = specMap.get(result.type);
    if (!spec) return;

    const document = result.data as Record<string, unknown>;
    if (document._id && mongoose.isValidObjectId(String(document._id))) {
      objectIds.add(String(document._id));
    }

    spec.stringIdentityFields.forEach((fieldPath) => {
      const value = getFirstStringValue(document, [fieldPath]);
      if (value) {
        stringTokens.add(value);
      }
    });
  });

  return {
    objectIds: Array.from(objectIds),
    stringTokens: Array.from(stringTokens),
  };
};

const sortResults = (results: ReportResult[], sort: ReportSortOption) => {
  const clone = [...results];

  clone.sort((left, right) => {
    if (sort === 'oldest') {
      return (left.primaryDate || '').localeCompare(right.primaryDate || '');
    }
    if (sort === 'latest') {
      return (right.primaryDate || '').localeCompare(left.primaryDate || '');
    }
    if (sort === 'alphabetical') {
      const titleCompare = left.title.localeCompare(right.title, undefined, { sensitivity: 'base' });
      if (titleCompare !== 0) return titleCompare;
      const subtitleCompare = left.subtitle.localeCompare(right.subtitle, undefined, { sensitivity: 'base' });
      if (subtitleCompare !== 0) return subtitleCompare;
      return (right.primaryDate || '').localeCompare(left.primaryDate || '');
    }

    return (right.primaryDate || '').localeCompare(left.primaryDate || '');
  });

  return clone;
};

const buildResults = async ({
  specs,
  search,
  filters,
  logic,
  sort,
  page,
  limit,
}: {
  specs: CollectionSpec[];
  search: string;
  filters: AppliedFilter[];
  logic: FilterLogic;
  sort: ReportSortOption;
  page: number;
  limit: number;
}) => {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database connection not ready');
  }

  const hasQuery = Boolean(search.trim() || filters.length);
  if (!hasQuery) {
    return {
      results: [],
      total: 0,
      page,
      limit,
      totalPages: 1,
    };
  }

  const resultsMap = new Map<string, ReportResult>();

  const directResults = await Promise.all(
    specs.map(async (spec) => {
      const collection = db.collection(spec.collectionName);
      const filterQuery = buildCollectionFilterQuery(spec, filters, logic);
      if (filterQuery === null) return [];

      const searchQuery = buildCollectionSearchQuery(spec, search);
      const query = combineQueries(filterQuery, searchQuery);
      const documents = await collection.find(query).sort(getCollectionSort(spec, sort)).toArray();

      return documents.map((document) => {
        const { matchedField, score } = getDirectMatchMeta(document as Record<string, unknown>, spec, search);
        return buildResultItem(document as Record<string, unknown>, spec, matchedField, score);
      });
    }),
  );

  directResults.flat().forEach((result) => {
    resultsMap.set(result.id, result);
  });

  if (search.trim() && shouldExpandRelations(search, Array.from(resultsMap.values()))) {
    const relationTokens = buildRelationTokens(Array.from(resultsMap.values()), specs);

    if (relationTokens.objectIds.length || relationTokens.stringTokens.length) {
      const relatedResults = await Promise.all(
        specs.map(async (spec) => {
          const collection = db.collection(spec.collectionName);
          const filterQuery = buildCollectionFilterQuery(spec, filters, logic);
          if (filterQuery === null) return [];

          const relationConditions: Record<string, unknown>[] = [];

          if (relationTokens.objectIds.length > 0) {
            const validObjectIds = relationTokens.objectIds
              .filter((value) => mongoose.isValidObjectId(value))
              .map((value) => new mongoose.Types.ObjectId(value));

            if (validObjectIds.length > 0) {
              spec.referenceFields.forEach((fieldPath) => {
                relationConditions.push({ [fieldPath]: { $in: validObjectIds } });
              });
            }
          }

          if (relationTokens.stringTokens.length > 0) {
            spec.stringIdentityFields.forEach((fieldPath) => {
              relationConditions.push({ [fieldPath]: { $in: relationTokens.stringTokens } });
            });
          }

          if (!relationConditions.length) return [];

          const query = combineQueries(filterQuery, { $or: relationConditions });
          const documents = await collection.find(query).sort(getCollectionSort(spec, 'latest')).toArray();

          return documents.map((document) => {
            const { matchedField, score } = getRelationMatchMeta(document as Record<string, unknown>, spec, relationTokens.objectIds, relationTokens.stringTokens);
            return buildResultItem(document as Record<string, unknown>, spec, matchedField, score);
          });
        }),
      );

      relatedResults.flat().forEach((result) => {
        const existing = resultsMap.get(result.id);
        if (!existing || result.relevanceScore > existing.relevanceScore) {
          resultsMap.set(result.id, result);
        }
      });
    }
  }

  const sortedResults = sortResults(Array.from(resultsMap.values()), sort);
  const total = sortedResults.length;
  const startIndex = (page - 1) * limit;
  const paginatedResults = sortedResults.slice(startIndex, startIndex + limit);

  return {
    results: paginatedResults,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
};

const buildGenericReportDetail = async (
  collectionName: string,
  documentId: string,
  spec: CollectionSpec,
): Promise<ReportDetailResponse | null> => {
  const model = getModelForCollection(collectionName);
  if (!model || !mongoose.isValidObjectId(documentId)) {
    return null;
  }

  const populatePaths = getPopulatePathsForModel(model);
  let query = model.findById(documentId);
  populatePaths.forEach((path) => {
    query = query.populate({ path, select: 'name email title type status orderId reportId paymentStatus orderStatus' });
  });

  const record = await query.lean<Record<string, unknown>>();
  if (!record) {
    return null;
  }

  const preview = buildPreview(record, spec);
  const flattenedEntries = flattenRecordEntries(normalizeValue(record)).filter(([label]) => !['Id', '_id'].includes(label));
  const baseSection = buildFieldsSection(
    'record',
    'All Stored Fields',
    flattenedEntries.length > 0
      ? flattenedEntries
      : Object.entries(record).map(([key, value]) => [humanizeText(key), value]),
  );

  return {
    documentId,
    type: collectionName,
    module: inferModuleLabel(collectionName),
    title: preview.title,
    subtitle: preview.subtitle,
    status: getPrimaryRecordStatus(collectionName, record),
    primaryDate: getPrimaryDateValue(record, spec.dateFields),
    overview: buildDetailFields([
      ['Record Type', toCollectionLabel(collectionName)],
      ['Status', getPrimaryRecordStatus(collectionName, record)],
      ['Disabled By', getDeletionActorLabel(record.disabledBy)],
      ['Disabled At', getDisableTimestamp(record)],
      ['Disable Reason', record.disabledReason],
      ['Deleted By', getDeletionActorLabel(record.deletedBy)],
      ['Deleted At', getDeletionTimestamp(record)],
      ['Deletion Reason', record.deletionReason],
      ['Created At', record.createdAt],
      ['Updated At', record.updatedAt],
    ]),
    sections: compactSections([
      buildDisableAuditSection('disable-audit', record),
      buildDeletionAuditSection('deletion-audit', record),
      baseSection,
    ]),
  };
};

const buildUserReportDetail = async (documentId: string, spec: CollectionSpec): Promise<ReportDetailResponse | null> => {
  if (!mongoose.isValidObjectId(documentId)) {
    return null;
  }

  const [
    user,
    soldProducts,
    salesOrders,
    purchaseOrders,
    createdJobs,
    jobApplications,
    forumPosts,
    expertPackages,
    customerBookings,
    expertBookings,
    roleApplications,
  ] = await Promise.all([
    User.findById(documentId)
      .populate('moderationHistory.performedBy', 'name email')
      .lean<Record<string, unknown>>(),
    Product.find({ seller: documentId })
      .select('name type category quantity status finalPrice createdAt isDisabled isDeleted isRefundable')
      .lean<Array<Record<string, unknown>>>(),
    Order.find({ seller: documentId })
      .select('orderId items orderStatus paymentStatus createdAt totalAmount buyer')
      .populate('buyer', 'name email')
      .populate('items.product', 'name type')
      .lean<Array<Record<string, unknown>>>(),
    Order.find({ buyer: documentId })
      .select('orderId items orderStatus paymentStatus createdAt totalAmount seller')
      .populate('seller', 'name email')
      .populate('items.product', 'name type category')
      .lean<Array<Record<string, unknown>>>(),
    Job.find({ postedBy: documentId })
      .select('title category status isDisabled postedByType deadline createdAt applicants')
      .lean<Array<Record<string, unknown>>>(),
    JobApplication.find({ applicant: documentId })
      .select('status appointmentDate createdAt notes job')
      .populate('job', 'title category status')
      .lean<Array<Record<string, unknown>>>(),
    ForumPost.find({ author: documentId })
      .select('title type tags isDeleted isDisabled createdAt comments upvotes downvotes')
      .lean<Array<Record<string, unknown>>>(),
    ExpertPackage.find({ expert: documentId })
      .select('title status price duration expertise totalRatings averageRating createdAt')
      .lean<Array<Record<string, unknown>>>(),
    Booking.find({ user: documentId })
      .select('selectedDate startTime endTime status meetingStatus amountPaid createdAt expert package')
      .populate('expert', 'name email')
      .populate('package', 'title')
      .lean<Array<Record<string, unknown>>>(),
    Booking.find({ expert: documentId })
      .select('selectedDate startTime endTime status meetingStatus amountPaid createdAt user package')
      .populate('user', 'name email')
      .populate('package', 'title')
      .lean<Array<Record<string, unknown>>>(),
    RoleApplication.find({ user: documentId })
      .select('role status createdAt reviewedAt')
      .lean<Array<Record<string, unknown>>>(),
  ]);

  if (!user) {
    return null;
  }

  const preview = buildPreview(user, spec);
  const salesStats = new Map<string, { units: number; orders: Set<string>; delivered: number; revenue: number }>();

  salesOrders.forEach((order) => {
    const items = Array.isArray(order.items) ? order.items : [];
    items.forEach((item: any) => {
      const productValue = item?.product;
      const productId = String((productValue && typeof productValue === 'object' && '_id' in productValue ? productValue._id : productValue) || '');
      if (!productId) return;

      const current = salesStats.get(productId) || { units: 0, orders: new Set<string>(), delivered: 0, revenue: 0 };
      current.units += Number(item?.quantity || 0);
      current.revenue += Number(item?.quantity || 0) * Number(item?.price || 0);
      current.orders.add(String(order.orderId || order._id || ''));
      if (order.orderStatus === 'delivered') {
        current.delivered += 1;
      }
      salesStats.set(productId, current);
    });
  });

  const soldProductRows = soldProducts.map((product) => {
    const productId = String(product._id || '');
    const stats = salesStats.get(productId);

    return {
      product: product.name,
      type: product.type,
      category: product.category,
      stockLeft: product.quantity,
      status: getPrimaryRecordStatus('products', product),
      unitsSold: stats?.units || 0,
      orders: stats?.orders.size || 0,
      delivered: stats?.delivered || 0,
      revenue: stats?.revenue || 0,
      createdAt: product.createdAt,
    };
  });

  const purchaseRows = purchaseOrders.flatMap((order) => {
    const items = Array.isArray(order.items) ? order.items : [];
    return items.map((item: any) => ({
      orderId: order.orderId,
      product: item?.product?.name || item?.product,
      type: item?.product?.type || null,
      category: item?.product?.category || null,
      quantity: item?.quantity,
      unitPrice: item?.price,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      purchasedAt: order.createdAt,
    }));
  });

  const createdJobRows = createdJobs.map((job) => ({
    title: job.title,
    category: Array.isArray(job.category) ? job.category.join(', ') : job.category,
    status: getPrimaryRecordStatus('jobs', job),
    postedByType: job.postedByType,
    applicants: Array.isArray(job.applicants) ? job.applicants.length : 0,
    deadline: job.deadline,
    createdAt: job.createdAt,
  }));

  const applicationRows = jobApplications.map((application: any) => ({
    jobTitle: application?.job?.title || 'Job',
    category: Array.isArray(application?.job?.category) ? application.job.category.join(', ') : application?.job?.category,
    status: application.status,
    appointmentDate: application.appointmentDate,
    appliedAt: application.createdAt,
  }));

  const forumRows = forumPosts.map((post) => ({
    title: post.title,
    type: post.type,
    tags: Array.isArray(post.tags) ? post.tags.join(', ') : null,
    comments: Array.isArray(post.comments) ? post.comments.length : 0,
    votes: (Array.isArray(post.upvotes) ? post.upvotes.length : 0) - (Array.isArray(post.downvotes) ? post.downvotes.length : 0),
    status: getPrimaryRecordStatus('forumposts', post),
    createdAt: post.createdAt,
  }));

  const packageRows = expertPackages.map((pkg) => ({
    title: pkg.title,
    status: getPrimaryRecordStatus('expertpackages', pkg),
    price: pkg.price,
    duration: pkg.duration,
    expertise: Array.isArray(pkg.expertise) ? pkg.expertise.join(', ') : null,
    ratings: pkg.totalRatings,
    createdAt: pkg.createdAt,
  }));

  const customerMeetingRows = customerBookings.map((booking: any) => ({
    package: booking?.package?.title || 'Package',
    expert: booking?.expert?.name || booking?.expert?.email || 'Expert',
    date: booking.selectedDate,
    time: `${booking.startTime || ''} - ${booking.endTime || ''}`,
    status: booking.meetingStatus || booking.status,
    amountPaid: booking.amountPaid,
  }));

  const expertMeetingRows = expertBookings.map((booking: any) => ({
    package: booking?.package?.title || 'Package',
    customer: booking?.user?.name || booking?.user?.email || 'Customer',
    date: booking.selectedDate,
    time: `${booking.startTime || ''} - ${booking.endTime || ''}`,
    status: booking.meetingStatus || booking.status,
    amountPaid: booking.amountPaid,
  }));

  const roleApplicationRows = roleApplications.map((application) => ({
    role: application.role,
    status: application.status,
    appliedAt: application.createdAt,
    reviewedAt: application.reviewedAt,
  }));

  const moderationRows = (Array.isArray(user.moderationHistory) ? user.moderationHistory : []).map((entry: any) => ({
    action: entry?.action,
    reason: entry?.reason,
    details: entry?.details,
    performedBy: entry?.performedBy?.name || entry?.performedBy?.email || entry?.performedBy || 'Admin',
    date: entry?.date,
  }));

  return {
    documentId,
    type: 'users',
    module: 'Users',
    title: preview.title,
    subtitle: preview.subtitle,
    status: getUserAccountStatus(user),
    primaryDate: getPrimaryDateValue(user, spec.dateFields),
    overview: buildDetailFields([
      ['Account Status', getUserAccountStatus(user)],
      ['Roles', Array.isArray(user.roles) ? user.roles.join(', ') : null],
      ['Warnings', user.warningCount],
      ['Products Listed', soldProducts.length],
      ['Products Bought', purchaseRows.length],
      ['Jobs Created', createdJobs.length],
      ['Jobs Applied', jobApplications.length],
      ['Forum Posts', forumPosts.length],
      ['Packages', expertPackages.length],
    ]),
    sections: compactSections([
      buildFieldsSection('profile', 'Profile', [
        ['Name', user.name],
        ['Email', user.email],
        ['Phone', user.phone],
        ['Account Role', user.role],
        ['User Roles', Array.isArray(user.roles) ? user.roles.join(', ') : null],
        ['Organization Name', user.organizationName],
        ['Address', user.address],
        ['Location City', (user.location as Record<string, unknown> | undefined)?.city],
        ['Location District', (user.location as Record<string, unknown> | undefined)?.district],
        ['Warning Count', user.warningCount],
        ['Blocked Features', Array.isArray(user.blockedFeatures) ? user.blockedFeatures.join(', ') : null],
        ['Suspended Until', user.suspendedUntil],
        ['Account Created', user.createdAt],
      ]),
      buildTableSection('moderation-history', 'Moderation History', [
        { key: 'action', label: 'Action' },
        { key: 'reason', label: 'Reason' },
        { key: 'details', label: 'Details' },
        { key: 'performedBy', label: 'Performed By' },
        { key: 'date', label: 'Date' },
      ], moderationRows),
      buildTableSection('products-sold', 'Products Listed / Sold', [
        { key: 'product', label: 'Product' },
        { key: 'type', label: 'Type' },
        { key: 'category', label: 'Category' },
        { key: 'stockLeft', label: 'Stock Left' },
        { key: 'status', label: 'Status' },
        { key: 'unitsSold', label: 'Units Sold' },
        { key: 'orders', label: 'Orders' },
        { key: 'delivered', label: 'Completed' },
        { key: 'revenue', label: 'Revenue' },
        { key: 'createdAt', label: 'Created At' },
      ], soldProductRows),
      buildTableSection('purchases', 'Purchase History', [
        { key: 'orderId', label: 'Order ID' },
        { key: 'product', label: 'Product' },
        { key: 'type', label: 'Type' },
        { key: 'category', label: 'Category' },
        { key: 'quantity', label: 'Quantity' },
        { key: 'unitPrice', label: 'Unit Price' },
        { key: 'orderStatus', label: 'Order Status' },
        { key: 'paymentStatus', label: 'Payment Status' },
        { key: 'purchasedAt', label: 'Purchased At' },
      ], purchaseRows),
      buildTableSection('jobs-created', 'Jobs Created', [
        { key: 'title', label: 'Title' },
        { key: 'category', label: 'Category' },
        { key: 'status', label: 'Status' },
        { key: 'postedByType', label: 'Posted By Type' },
        { key: 'applicants', label: 'Applicants' },
        { key: 'deadline', label: 'Deadline' },
        { key: 'createdAt', label: 'Created At' },
      ], createdJobRows),
      buildTableSection('job-applications', 'Job Applications', [
        { key: 'jobTitle', label: 'Job' },
        { key: 'category', label: 'Category' },
        { key: 'status', label: 'Status' },
        { key: 'appointmentDate', label: 'Appointment Date' },
        { key: 'appliedAt', label: 'Applied At' },
      ], applicationRows),
      buildTableSection('forum-posts', 'Forum Activity', [
        { key: 'title', label: 'Title' },
        { key: 'type', label: 'Type' },
        { key: 'tags', label: 'Tags' },
        { key: 'comments', label: 'Comments' },
        { key: 'votes', label: 'Votes' },
        { key: 'status', label: 'Status' },
        { key: 'createdAt', label: 'Created At' },
      ], forumRows),
      buildTableSection('packages', 'Consultant Packages', [
        { key: 'title', label: 'Package' },
        { key: 'status', label: 'Status' },
        { key: 'price', label: 'Price' },
        { key: 'duration', label: 'Duration' },
        { key: 'expertise', label: 'Expertise' },
        { key: 'ratings', label: 'Ratings' },
        { key: 'createdAt', label: 'Created At' },
      ], packageRows),
      buildTableSection('customer-meetings', 'Meetings As User', [
        { key: 'package', label: 'Package' },
        { key: 'expert', label: 'Expert' },
        { key: 'date', label: 'Date' },
        { key: 'time', label: 'Time' },
        { key: 'status', label: 'Status' },
        { key: 'amountPaid', label: 'Amount Paid' },
      ], customerMeetingRows),
      buildTableSection('expert-meetings', 'Meetings As Expert', [
        { key: 'package', label: 'Package' },
        { key: 'customer', label: 'Customer' },
        { key: 'date', label: 'Date' },
        { key: 'time', label: 'Time' },
        { key: 'status', label: 'Status' },
        { key: 'amountPaid', label: 'Amount Paid' },
      ], expertMeetingRows),
      buildTableSection('role-applications', 'Role Applications', [
        { key: 'role', label: 'Requested Role' },
        { key: 'status', label: 'Status' },
        { key: 'appliedAt', label: 'Applied At' },
        { key: 'reviewedAt', label: 'Reviewed At' },
      ], roleApplicationRows),
    ]),
  };
};

const buildProductReportDetail = async (documentId: string, spec: CollectionSpec): Promise<ReportDetailResponse | null> => {
  if (!mongoose.isValidObjectId(documentId)) {
    return null;
  }

  const [product, orders, refundRequests, reviews, payments] = await Promise.all([
    Product.findById(documentId)
      .populate('seller', 'name email phone organizationName roles')
      .populate('disabledBy', 'name email')
      .populate('deletedBy', 'name email')
      .lean<Record<string, unknown>>(),
    Order.find({ 'items.product': documentId })
      .select('orderId buyer items totalAmount paymentStatus orderStatus createdAt')
      .populate('buyer', 'name email')
      .lean<Array<Record<string, unknown>>>(),
    ProductRefundRequest.find({ product: documentId })
      .populate('buyer', 'name email')
      .populate('seller', 'name email')
      .lean<Array<Record<string, unknown>>>(),
    ProductReview.find({ product: documentId })
      .populate('user', 'name email')
      .lean<Array<Record<string, unknown>>>(),
    Payment.find({ 'items.product': documentId })
      .select('transactionId paymentType amount fee buyerName buyerEmail createdAt status items')
      .lean<Array<Record<string, unknown>>>(),
  ]);

  if (!product) {
    return null;
  }

  const preview = buildPreview(product, spec);
  const matchingOrderRows = orders.flatMap((order: any) => {
    const items = Array.isArray(order.items) ? order.items : [];
    return items
      .filter((item: any) => String(item?.product) === documentId || String(item?.product?._id || '') === documentId)
      .map((item: any) => ({
        orderId: order.orderId,
        buyer: order?.buyer?.name || order?.buyer?.email || 'Buyer',
        quantity: item?.quantity,
        unitPrice: item?.price,
        paymentStatus: order.paymentStatus,
        orderStatus: order.orderStatus,
        createdAt: order.createdAt,
      }));
  });

  const totalOrders = new Set(matchingOrderRows.map((row) => String(row.orderId))).size;
  const totalUnitsSold = matchingOrderRows.reduce((sum, row) => sum + Number(row.quantity || 0), 0);
  const completedOrders = matchingOrderRows.filter((row) => row.orderStatus === 'delivered').length;

  const refundRows = refundRequests.map((request: any) => ({
    buyer: request?.buyer?.name || request?.buyer?.email || 'Buyer',
    seller: request?.seller?.name || request?.seller?.email || 'Seller',
    amount: request.amount,
    status: request.status,
    reason: request.reason,
    reviewedAt: request.reviewedAt,
    createdAt: request.createdAt,
  }));

  const reviewRows = reviews.map((review: any) => ({
    user: review?.user?.name || review?.user?.email || 'User',
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt,
  }));

  const paymentRows = payments.map((payment: any) => ({
    transactionId: payment.transactionId,
    paymentType: payment.paymentType,
    buyer: payment.buyerName || payment.buyerEmail,
    amount: payment.amount,
    fee: payment.fee,
    status: payment.status,
    createdAt: payment.createdAt,
  }));

  return {
    documentId,
    type: 'products',
    module: 'Marketplace',
    title: preview.title,
    subtitle: preview.subtitle,
    status: getPrimaryRecordStatus('products', product),
    primaryDate: getPrimaryDateValue(product, spec.dateFields),
    overview: buildDetailFields([
      ['Product Type', product.type],
      ['Category', product.category],
      ['Stock Left', product.quantity],
      ['Record Status', getPrimaryRecordStatus('products', product)],
      ['Verification Status', product.status],
      ['Disabled By', getDeletionActorLabel(product.disabledBy)],
      ['Disabled At', getDisableTimestamp(product)],
      ['Disable Reason', product.disabledReason],
      ['Deleted By', getDeletionActorLabel(product.deletedBy)],
      ['Deleted At', getDeletionTimestamp(product)],
      ['Deletion Reason', product.deletionReason],
      ['Orders', totalOrders],
      ['Completed Orders', completedOrders],
      ['Units Sold', totalUnitsSold],
    ]),
    sections: compactSections([
      buildFieldsSection('product-details', 'Product Details', [
        ['Name', product.name],
        ['Type', product.type],
        ['Category', product.category],
        ['Description', product.description],
        ['Base Price', product.price],
        ['Final Price', product.finalPrice],
        ['Service Charge', product.serviceCharge],
        ['Stock Left', product.quantity],
        ['Record Status', getPrimaryRecordStatus('products', product)],
        ['Verification Status', product.status],
        ['Refundable', product.isRefundable],
        ['Created At', product.createdAt],
      ]),
      buildDisableAuditSection('product-disable-audit', product),
      buildDeletionAuditSection('product-deletion-audit', product),
      buildFieldsSection('seller', 'Seller', [
        ['Name', (product.seller as Record<string, unknown> | undefined)?.name],
        ['Email', (product.seller as Record<string, unknown> | undefined)?.email],
        ['Phone', (product.seller as Record<string, unknown> | undefined)?.phone],
        ['Organization', (product.seller as Record<string, unknown> | undefined)?.organizationName],
        ['Roles', Array.isArray((product.seller as Record<string, unknown> | undefined)?.roles) ? ((product.seller as Record<string, unknown>).roles as unknown[]).join(', ') : null],
      ]),
      buildTableSection('orders', 'Orders For This Product', [
        { key: 'orderId', label: 'Order ID' },
        { key: 'buyer', label: 'Buyer' },
        { key: 'quantity', label: 'Quantity' },
        { key: 'unitPrice', label: 'Unit Price' },
        { key: 'paymentStatus', label: 'Payment Status' },
        { key: 'orderStatus', label: 'Order Status' },
        { key: 'createdAt', label: 'Created At' },
      ], matchingOrderRows),
      buildTableSection('payments', 'Related Payment Records', [
        { key: 'transactionId', label: 'Transaction ID' },
        { key: 'paymentType', label: 'Payment Type' },
        { key: 'buyer', label: 'Buyer' },
        { key: 'amount', label: 'Amount' },
        { key: 'fee', label: 'Fee' },
        { key: 'status', label: 'Status' },
        { key: 'createdAt', label: 'Created At' },
      ], paymentRows),
      buildTableSection('refunds', 'Refund Requests', [
        { key: 'buyer', label: 'Buyer' },
        { key: 'seller', label: 'Seller' },
        { key: 'amount', label: 'Amount' },
        { key: 'status', label: 'Status' },
        { key: 'reason', label: 'Reason' },
        { key: 'reviewedAt', label: 'Reviewed At' },
        { key: 'createdAt', label: 'Created At' },
      ], refundRows),
      buildTableSection('reviews', 'Reviews', [
        { key: 'user', label: 'User' },
        { key: 'rating', label: 'Rating' },
        { key: 'comment', label: 'Comment' },
        { key: 'createdAt', label: 'Created At' },
      ], reviewRows),
    ]),
  };
};

const buildOrderReportDetail = async (documentId: string, spec: CollectionSpec): Promise<ReportDetailResponse | null> => {
  if (!mongoose.isValidObjectId(documentId)) {
    return null;
  }

  const order = await Order.findById(documentId)
    .populate('buyer', 'name email phone')
    .populate('seller', 'name email phone organizationName address deliveryAddress location')
    .populate('items.product', 'name type category')
    .lean<Record<string, unknown>>();

  if (!order) {
    return null;
  }

  const [payment, refunds] = await Promise.all([
    Payment.findOne({ orderId: order.orderId }).lean<Record<string, unknown>>(),
    ProductRefundRequest.find({ order: documentId })
      .populate('product', 'name')
      .populate('buyer', 'name email')
      .lean<Array<Record<string, unknown>>>(),
  ]);

  const preview = buildPreview(order, spec);
  const buyerRecord = isPlainObject(order.buyer) ? order.buyer as Record<string, unknown> : undefined;
  const sellerRecord = isPlainObject(order.seller) ? order.seller as Record<string, unknown> : undefined;
  const shippingAddress = isPlainObject(order.shippingAddress) ? order.shippingAddress as Record<string, unknown> : undefined;
  const vendorName = getOrderPartyDisplayName(sellerRecord, 'Seller');
  const vendorAddress = getOrderPartyAddress(sellerRecord);
  const vendorContact = getOrderPartyContact(sellerRecord);
  const paymentMethodLabel = order.paymentMethod ? humanizeText(String(order.paymentMethod)) : null;
  const paidVia = String(order.paymentMethod || '').toLowerCase() === 'cash_on_delivery'
    ? 'Cash On Delivery'
    : `Online via ${paymentMethodLabel || 'Online'}`;
  const billSummary = buildOrderBillSummary(order);
  const itemRows = billSummary.rows.map((row: {
    productName: string;
    quantity: number;
    taxableUnitAmount: number;
    lineTotal: number;
  }) => ({
    vendor: vendorName,
    vendorAddress,
    vendorContact,
    product: row.productName,
    quantity: row.quantity,
    amount: row.taxableUnitAmount,
    total: row.lineTotal,
  }));

  const refundRows = refunds.map((request: any) => ({
    product: request?.product?.name || 'Product',
    buyer: request?.buyer?.name || request?.buyer?.email || 'Buyer',
    amount: request.amount,
    status: request.status,
    createdAt: request.createdAt,
  }));

  return {
    documentId,
    type: 'orders',
    module: 'Marketplace',
    title: preview.title || String(order.orderId || 'Order'),
    subtitle: String(order.orderStatus || ''),
    status: getPrimaryRecordStatus('orders', order),
    primaryDate: getPrimaryDateValue(order, spec.dateFields),
    overview: buildDetailFields([
      ['Bill Number', order.billNumber],
      ['Order ID', order.orderId],
      ['Payment Status', order.paymentStatus],
      ['Order Status', order.orderStatus],
      ['Items', itemRows.length],
      ['Total Amount', order.totalAmount],
    ]),
    sections: compactSections([
      buildFieldsSection('invoice', 'Invoice Details', [
        ['Bill Number', order.billNumber],
        ['Website', BILLING_SITE_INFO.name],
        ['Support Email', BILLING_SITE_INFO.email],
        ['Support Number', BILLING_SITE_INFO.phone],
        ['Order ID', order.orderId],
        ['Payment Method', paymentMethodLabel],
        ['Paid Via', paidVia],
        ['Payment Status', order.paymentStatus],
        ['Order Status', order.orderStatus],
        ['Tracking Number', order.trackingNumber],
        ['Delivered At', order.deliveredAt],
        ['Created At', order.createdAt],
      ]),
      buildFieldsSection('buyer', 'Buyer', [
        ['Name', buyerRecord?.name || shippingAddress?.fullName],
        ['Email', buyerRecord?.email],
        ['Phone', buyerRecord?.phone || shippingAddress?.phone],
      ]),
      buildFieldsSection('seller', 'Seller', [
        ['Name', sellerRecord?.name],
        ['Email', sellerRecord?.email],
        ['Phone', sellerRecord?.phone],
        ['Organization', sellerRecord?.organizationName],
        ['Address', vendorAddress],
      ]),
      buildFieldsSection('delivery-location', 'Delivery Location', [
        ['Recipient', shippingAddress?.fullName],
        ['Phone', shippingAddress?.phone],
        ['Location', getShippingAddressText(shippingAddress)],
      ]),
      buildTableSection('invoice-lines', 'Bill Items', [
        { key: 'vendor', label: 'Vendor' },
        { key: 'vendorAddress', label: 'Vendor Address' },
        { key: 'vendorContact', label: 'Contact' },
        { key: 'product', label: 'Product Name' },
        { key: 'quantity', label: 'Quantity' },
        { key: 'amount', label: 'Amount' },
        { key: 'total', label: 'Total' },
      ], itemRows),
      buildFieldsSection('totals', 'Billing Totals', [
        ['Subtotal', billSummary.subtotal],
        ['VAT (13%)', billSummary.vatAmount],
        ['Delivery Charge', billSummary.deliveryCharge],
        ['Grand Total', billSummary.total],
        ...(Math.abs(Number(order.totalAmount || 0) - billSummary.total) > 0.01
          ? [['Recorded Order Total', order.totalAmount] as [string, unknown]]
          : []),
      ]),
      payment ? buildFieldsSection('payment', 'Payment Record', [
        ['Transaction ID', payment.transactionId],
        ['Payment Type', payment.paymentType],
        ['Amount', payment.amount],
        ['Fee', payment.fee],
        ['Created At', payment.createdAt],
      ]) : null,
      buildTableSection('refunds', 'Refund Requests', [
        { key: 'product', label: 'Product' },
        { key: 'buyer', label: 'Buyer' },
        { key: 'amount', label: 'Amount' },
        { key: 'status', label: 'Status' },
        { key: 'createdAt', label: 'Created At' },
      ], refundRows),
    ]),
  };
};

const buildJobReportDetail = async (documentId: string, spec: CollectionSpec): Promise<ReportDetailResponse | null> => {
  if (!mongoose.isValidObjectId(documentId)) {
    return null;
  }

  const [job, applications] = await Promise.all([
    Job.findById(documentId)
      .populate('postedBy', 'name email phone organizationName')
      .populate('disabledBy', 'name email')
      .populate('deletedBy', 'name email')
      .lean<Record<string, unknown>>(),
    JobApplication.find({ job: documentId })
      .populate('applicant', 'name email phone')
      .populate('reviewedBy', 'name email')
      .lean<Array<Record<string, unknown>>>(),
  ]);

  if (!job) {
    return null;
  }

  const preview = buildPreview(job, spec);
  const approvedApplications = applications.filter((application: any) => application.status === 'approved').length;
  const rejectedApplications = applications.filter((application: any) => application.status === 'rejected').length;
  const pendingApplications = applications.filter((application: any) => application.status === 'pending').length;
  const applicationRows = applications.map((application: any) => ({
    applicant: application?.applicant?.name || application?.applicant?.email || 'Applicant',
    email: application?.applicant?.email || null,
    phone: application?.applicant?.phone || null,
    status: application.status,
    decisionNote: application.notes || null,
    appointmentDate: application.appointmentDate,
    reviewedBy: application?.reviewedBy?.name || application?.reviewedBy?.email || null,
    reviewedAt: application.reviewedAt,
    appliedAt: application.createdAt,
  }));

  return {
    documentId,
    type: 'jobs',
    module: 'Jobs',
    title: preview.title,
    subtitle: preview.subtitle,
    status: getPrimaryRecordStatus('jobs', job),
    primaryDate: getPrimaryDateValue(job, spec.dateFields),
    overview: buildDetailFields([
      ['Job Status', job.status],
      ['Record Status', getPrimaryRecordStatus('jobs', job)],
      ['Disabled By', getDeletionActorLabel(job.disabledBy)],
      ['Disabled At', getDisableTimestamp(job)],
      ['Disable Reason', job.disabledReason],
      ['Posted By Type', job.postedByType],
      ['Categories', Array.isArray(job.category) ? job.category.join(', ') : null],
      ['Deleted By', getDeletionActorLabel(job.deletedBy)],
      ['Deleted At', getDeletionTimestamp(job)],
      ['Deletion Reason', job.deletionReason],
      ['Applications', applications.length],
      ['Accepted', approvedApplications],
      ['Rejected', rejectedApplications],
      ['Pending', pendingApplications],
      ['Deadline', job.deadline],
    ]),
    sections: compactSections([
      buildFieldsSection('job', 'Job Details', [
        ['Title', job.title],
        ['Description', job.description],
        ['Categories', Array.isArray(job.category) ? job.category.join(', ') : null],
        ['Posted By Type', job.postedByType],
        ['Status', getPrimaryRecordStatus('jobs', job)],
        ['City', (job.location as Record<string, unknown> | undefined)?.city],
        ['District', (job.location as Record<string, unknown> | undefined)?.district],
        ['Salary Type', (job.salary as Record<string, unknown> | undefined)?.type],
        ['Salary Amount', (job.salary as Record<string, unknown> | undefined)?.amount],
        ['Deadline', job.deadline],
        ['Created At', job.createdAt],
      ]),
      buildDisableAuditSection('job-disable-audit', job),
      buildDeletionAuditSection('job-deletion-audit', job),
      buildFieldsSection('poster', 'Posted By', [
        ['Name', (job.postedBy as Record<string, unknown> | undefined)?.name],
        ['Email', (job.postedBy as Record<string, unknown> | undefined)?.email],
        ['Phone', (job.postedBy as Record<string, unknown> | undefined)?.phone],
        ['Organization', (job.postedBy as Record<string, unknown> | undefined)?.organizationName],
      ]),
      buildTableSection('applications', 'Applications', [
        { key: 'applicant', label: 'Applicant' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Phone' },
        { key: 'status', label: 'Status' },
        { key: 'decisionNote', label: 'Reason / Note' },
        { key: 'appointmentDate', label: 'Appointment Date' },
        { key: 'reviewedBy', label: 'Reviewed By' },
        { key: 'reviewedAt', label: 'Reviewed At' },
        { key: 'appliedAt', label: 'Applied At' },
      ], applicationRows),
    ]),
  };
};

const buildForumPostReportDetail = async (documentId: string, spec: CollectionSpec): Promise<ReportDetailResponse | null> => {
  if (!mongoose.isValidObjectId(documentId)) {
    return null;
  }

  const post = await ForumPost.findById(documentId)
    .populate('author', 'name email')
    .populate('comments.user', 'name email')
    .populate('comments.deletedBy', 'name email')
    .populate('disabledBy', 'name email')
    .populate('deletedBy', 'name email')
    .lean<Record<string, unknown>>();

  if (!post) {
    return null;
  }

  const preview = buildPreview(post, spec);
  const commentRows = (Array.isArray(post.comments) ? post.comments : []).map((comment: any) => ({
    commentId: String(comment?._id || ''),
    user: comment?.user?.name || comment?.user?.email || 'User',
    text: comment?.text,
    solution: comment?.isSolution ? 'Yes' : 'No',
    status: comment?.isDeleted ? 'Deleted' : 'Visible',
    deletedBy: getDeletionActorLabel(comment?.deletedBy),
    deletedAt: comment?.deletedAt || null,
    deletedReason: comment?.deletedReason || null,
    createdAt: comment?.createdAt,
  }));

  return {
    documentId,
    type: 'forumposts',
    module: 'Community',
    title: preview.title,
    subtitle: preview.subtitle,
    status: getPrimaryRecordStatus('forumposts', post),
    primaryDate: getPrimaryDateValue(post, spec.dateFields),
    overview: buildDetailFields([
      ['Post Type', post.type],
      ['Record Status', getPrimaryRecordStatus('forumposts', post)],
      ['Tags', Array.isArray(post.tags) ? post.tags.join(', ') : null],
      ['Comments', Array.isArray(post.comments) ? post.comments.length : 0],
      ['Upvotes', Array.isArray(post.upvotes) ? post.upvotes.length : 0],
      ['Downvotes', Array.isArray(post.downvotes) ? post.downvotes.length : 0],
      ['Views', Array.isArray(post.viewedBy) ? post.viewedBy.length : 0],
      ['Disabled By', getDeletionActorLabel(post.disabledBy)],
      ['Disabled At', getDisableTimestamp(post)],
      ['Disable Reason', post.disabledReason],
      ['Deleted By', getDeletionActorLabel(post.deletedBy)],
      ['Deleted At', getDeletionTimestamp(post)],
      ['Deletion Reason', post.deletionReason],
    ]),
    sections: compactSections([
      buildFieldsSection('post', 'Post Details', [
        ['Title', post.title],
        ['Type', post.type],
        ['Description', post.description],
        ['Tags', Array.isArray(post.tags) ? post.tags.join(', ') : null],
        ['Status', getPrimaryRecordStatus('forumposts', post)],
        ['Created At', post.createdAt],
      ]),
      buildDisableAuditSection('forum-post-disable-audit', post),
      buildDeletionAuditSection('forum-post-deletion-audit', post),
      buildFieldsSection('author', 'Author', [
        ['Name', (post.author as Record<string, unknown> | undefined)?.name],
        ['Email', (post.author as Record<string, unknown> | undefined)?.email],
      ]),
      buildTableSection('comments', 'Comments', [
        { key: 'user', label: 'User' },
        { key: 'text', label: 'Comment' },
        { key: 'solution', label: 'Solution' },
        { key: 'status', label: 'Status' },
        { key: 'deletedBy', label: 'Deleted By' },
        { key: 'deletedAt', label: 'Deleted At' },
        { key: 'deletedReason', label: 'Delete Reason' },
        { key: 'createdAt', label: 'Created At' },
      ], commentRows),
    ]),
  };
};

const buildExpertPackageReportDetail = async (documentId: string, spec: CollectionSpec): Promise<ReportDetailResponse | null> => {
  if (!mongoose.isValidObjectId(documentId)) {
    return null;
  }

  const [pkg, bookings, subscriptions, ratings] = await Promise.all([
    ExpertPackage.findById(documentId)
      .populate('expert', 'name email phone organizationName')
      .populate('disabledBy', 'name email')
      .populate('deletedBy', 'name email')
      .lean<Record<string, unknown>>(),
    Booking.find({ package: documentId }).populate('user', 'name email').lean<Array<Record<string, unknown>>>(),
    Subscription.find({ package: documentId }).populate('user', 'name email').lean<Array<Record<string, unknown>>>(),
    PackageRating.find({ package: documentId }).populate('user', 'name email').lean<Array<Record<string, unknown>>>(),
  ]);

  if (!pkg) {
    return null;
  }

  const preview = buildPreview(pkg, spec);
  const purchasedByUserIds = new Set<string>();

  bookings.forEach((booking: any) => {
    const userId = String(booking?.user?._id || booking?.user || '');
    if (userId) {
      purchasedByUserIds.add(userId);
    }
  });

  subscriptions.forEach((subscription: any) => {
    const userId = String(subscription?.user?._id || subscription?.user || '');
    if (userId) {
      purchasedByUserIds.add(userId);
    }
  });

  const purchaseRows = [
    ...bookings.map((booking: any) => ({
      user: booking?.user?.name || booking?.user?.email || 'User',
      source: 'Booking',
      status: booking.meetingStatus || booking.status,
      amount: booking.amountPaid ?? pkg.finalPrice ?? pkg.price,
      purchasedAt: booking.createdAt,
    })),
    ...subscriptions.map((subscription: any) => ({
      user: subscription?.user?.name || subscription?.user?.email || 'User',
      source: 'Subscription',
      status: subscription.paymentStatus,
      amount: pkg.finalPrice ?? pkg.price,
      purchasedAt: subscription.paymentDate || subscription.createdAt,
    })),
  ];

  const bookingRows = bookings.map((booking: any) => ({
    user: booking?.user?.name || booking?.user?.email || 'User',
    date: booking.selectedDate,
    time: `${booking.startTime || ''} - ${booking.endTime || ''}`,
    status: booking.meetingStatus || booking.status,
    amountPaid: booking.amountPaid,
  }));
  const subscriptionRows = subscriptions.map((subscription: any) => ({
    user: subscription?.user?.name || subscription?.user?.email || 'User',
    startDate: subscription.startDate,
    endDate: subscription.endDate,
    paymentStatus: subscription.paymentStatus,
    active: subscription.isActive ? 'Active' : 'Inactive',
  }));
  const ratingRows = ratings.map((rating: any) => ({
    user: rating?.user?.name || rating?.user?.email || 'User',
    rating: rating.rating,
    comment: rating.comment,
    createdAt: rating.createdAt,
  }));

  return {
    documentId,
    type: 'expertpackages',
    module: 'Consultation',
    title: preview.title,
    subtitle: preview.subtitle,
    status: getPrimaryRecordStatus('expertpackages', pkg),
    primaryDate: getPrimaryDateValue(pkg, spec.dateFields),
    overview: buildDetailFields([
      ['Package Status', pkg.status],
      ['Record Status', getPrimaryRecordStatus('expertpackages', pkg)],
      ['Disabled By', getDeletionActorLabel(pkg.disabledBy)],
      ['Disabled At', getDisableTimestamp(pkg)],
      ['Disable Reason', pkg.disabledReason],
      ['Price', pkg.price],
      ['Duration', pkg.duration],
      ['Deleted By', getDeletionActorLabel(pkg.deletedBy)],
      ['Deleted At', getDeletionTimestamp(pkg)],
      ['Deletion Reason', pkg.deletionReason],
      ['Bought By Users', purchasedByUserIds.size],
      ['Bookings', bookings.length],
      ['Subscriptions', subscriptions.length],
      ['Ratings', ratings.length],
    ]),
    sections: compactSections([
      buildFieldsSection('package', 'Package Details', [
        ['Title', pkg.title],
        ['Description', pkg.description],
        ['Status', pkg.status],
        ['Price', pkg.price],
        ['Final Price', pkg.finalPrice],
        ['Duration', pkg.duration],
        ['Expertise', Array.isArray(pkg.expertise) ? pkg.expertise.join(', ') : null],
        ['Created At', pkg.createdAt],
      ]),
      buildDisableAuditSection('package-disable-audit', pkg),
      buildDeletionAuditSection('package-deletion-audit', pkg),
      buildFieldsSection('expert', 'Expert', [
        ['Name', (pkg.expert as Record<string, unknown> | undefined)?.name],
        ['Email', (pkg.expert as Record<string, unknown> | undefined)?.email],
        ['Phone', (pkg.expert as Record<string, unknown> | undefined)?.phone],
        ['Organization', (pkg.expert as Record<string, unknown> | undefined)?.organizationName],
      ]),
      buildTableSection('purchases', 'Who Bought This Package', [
        { key: 'user', label: 'User' },
        { key: 'source', label: 'Purchase Type' },
        { key: 'status', label: 'Status' },
        { key: 'amount', label: 'Amount' },
        { key: 'purchasedAt', label: 'Purchased At' },
      ], purchaseRows),
      buildTableSection('bookings', 'Bookings', [
        { key: 'user', label: 'User' },
        { key: 'date', label: 'Date' },
        { key: 'time', label: 'Time' },
        { key: 'status', label: 'Status' },
        { key: 'amountPaid', label: 'Amount Paid' },
      ], bookingRows),
      buildTableSection('subscriptions', 'Subscriptions', [
        { key: 'user', label: 'User' },
        { key: 'startDate', label: 'Start Date' },
        { key: 'endDate', label: 'End Date' },
        { key: 'paymentStatus', label: 'Payment Status' },
        { key: 'active', label: 'Active' },
      ], subscriptionRows),
      buildTableSection('ratings', 'Ratings', [
        { key: 'user', label: 'User' },
        { key: 'rating', label: 'Rating' },
        { key: 'comment', label: 'Comment' },
        { key: 'createdAt', label: 'Created At' },
      ], ratingRows),
    ]),
  };
};

const buildBookingReportDetail = async (documentId: string, spec: CollectionSpec): Promise<ReportDetailResponse | null> => {
  if (!mongoose.isValidObjectId(documentId)) {
    return null;
  }

  const [booking, refundRequests] = await Promise.all([
    Booking.findById(documentId)
      .populate('user', 'name email phone')
      .populate('expert', 'name email phone')
      .populate('package', 'title price duration')
      .populate('subscription')
      .lean<Record<string, unknown>>(),
    RefundRequest.find({ booking: documentId })
      .populate('createdBy', 'name email')
      .populate('completedBy', 'name email')
      .lean<Array<Record<string, unknown>>>(),
  ]);

  if (!booking) {
    return null;
  }

  const preview = buildPreview(booking, spec);
  const postponeRows = (Array.isArray(booking.postponeHistory) ? booking.postponeHistory : []).map((entry: any) => ({
    postponedBy: entry?.postponedBy,
    oldDate: entry?.oldDate,
    newDate: entry?.newDate,
    oldTime: `${entry?.oldStartTime || ''} - ${entry?.oldEndTime || ''}`,
    newTime: entry?.newStartTime ? `${entry?.newStartTime || ''} - ${entry?.newEndTime || ''}` : null,
    status: entry?.status,
    reason: entry?.reason,
  }));
  const refundRows = refundRequests.map((request: any) => ({
    type: request.type,
    status: request.status,
    amount: request.amount,
    reason: request.reason,
    createdBy: request?.createdBy?.name || request?.createdBy?.email || 'Admin',
    completedBy: request?.completedBy?.name || request?.completedBy?.email || null,
    createdAt: request.createdAt,
  }));

  return {
    documentId,
    type: 'bookings',
    module: 'Consultation',
    title: preview.title || String((booking.package as Record<string, unknown> | undefined)?.title || 'Booking'),
    subtitle: String(booking.meetingStatus || booking.status || ''),
    status: getPrimaryRecordStatus('bookings', booking),
    primaryDate: getPrimaryDateValue(booking, spec.dateFields),
    overview: buildDetailFields([
      ['Meeting Status', booking.meetingStatus],
      ['Booking Status', booking.status],
      ['Selected Date', booking.selectedDate],
      ['Amount Paid', booking.amountPaid],
      ['Postpones', booking.postponeCount],
      ['Refund Requests', refundRequests.length],
    ]),
    sections: compactSections([
      buildFieldsSection('booking', 'Booking Details', [
        ['Selected Date', booking.selectedDate],
        ['Time', `${booking.startTime || ''} - ${booking.endTime || ''}`],
        ['Status', booking.status],
        ['Meeting Status', booking.meetingStatus],
        ['Amount Paid', booking.amountPaid],
        ['Consultant Earning', booking.consultantEarning],
        ['Meeting Started At', booking.meetingStartedAt],
        ['Meeting Ended At', booking.meetingEndedAt],
        ['Created At', booking.createdAt],
      ]),
      buildFieldsSection('user', 'User', [
        ['Name', (booking.user as Record<string, unknown> | undefined)?.name],
        ['Email', (booking.user as Record<string, unknown> | undefined)?.email],
        ['Phone', (booking.user as Record<string, unknown> | undefined)?.phone],
      ]),
      buildFieldsSection('expert', 'Expert', [
        ['Name', (booking.expert as Record<string, unknown> | undefined)?.name],
        ['Email', (booking.expert as Record<string, unknown> | undefined)?.email],
        ['Phone', (booking.expert as Record<string, unknown> | undefined)?.phone],
      ]),
      buildFieldsSection('package', 'Package', [
        ['Title', (booking.package as Record<string, unknown> | undefined)?.title],
        ['Price', (booking.package as Record<string, unknown> | undefined)?.price],
        ['Duration', (booking.package as Record<string, unknown> | undefined)?.duration],
      ]),
      buildTableSection('postpones', 'Postpone History', [
        { key: 'postponedBy', label: 'Postponed By' },
        { key: 'oldDate', label: 'Old Date' },
        { key: 'newDate', label: 'New Date' },
        { key: 'oldTime', label: 'Old Time' },
        { key: 'newTime', label: 'New Time' },
        { key: 'status', label: 'Status' },
        { key: 'reason', label: 'Reason' },
      ], postponeRows),
      buildTableSection('refunds', 'Refund Requests', [
        { key: 'type', label: 'Type' },
        { key: 'status', label: 'Status' },
        { key: 'amount', label: 'Amount' },
        { key: 'reason', label: 'Reason' },
        { key: 'createdBy', label: 'Created By' },
        { key: 'completedBy', label: 'Completed By' },
        { key: 'createdAt', label: 'Created At' },
      ], refundRows),
    ]),
  };
};

const buildSupportReportDetail = async (documentId: string, spec: CollectionSpec): Promise<ReportDetailResponse | null> => {
  if (!mongoose.isValidObjectId(documentId)) {
    return null;
  }

  const report = await Report.findById(documentId)
    .populate('reportedBy', 'name email')
    .populate('reportedUser', 'name email')
    .populate('reviewedBy', 'name email')
    .populate('statusHistory.actedBy', 'name email')
    .lean<Record<string, unknown>>();

  if (!report) {
    return null;
  }

  const preview = buildPreview(report, spec);
  const historyRows = (Array.isArray(report.statusHistory) ? report.statusHistory : []).map((entry: any) => ({
    fromStatus: entry?.fromStatus,
    toStatus: entry?.toStatus,
    reason: entry?.reason,
    actedBy: entry?.actedBy?.name || entry?.actedBy?.email || 'Admin',
    actedAt: entry?.actedAt,
  }));

  return {
    documentId,
    type: 'reports',
    module: 'Community',
    title: preview.title || String(report.reportId || 'Support Report'),
    subtitle: String(report.issueType || ''),
    status: getPrimaryRecordStatus('reports', report),
    primaryDate: getPrimaryDateValue(report, spec.dateFields),
    overview: buildDetailFields([
      ['Report ID', report.reportId],
      ['Support Status', report.status],
      ['Report Type', report.reportType],
      ['Issue Type', report.issueType],
      ['Reference Type', report.referenceType],
    ]),
    sections: compactSections([
      buildFieldsSection('report', 'Support Details', [
        ['Report ID', report.reportId],
        ['Report Type', report.reportType],
        ['Issue Type', report.issueType],
        ['Description', report.description],
        ['Reference Type', report.referenceType],
        ['Reference ID', report.referenceId],
        ['Status', report.status],
        ['Admin Notes', report.adminNotes],
        ['Reviewed At', report.reviewedAt],
        ['Created At', report.createdAt],
      ]),
      buildFieldsSection('reported-by', 'Reported By', [
        ['Name', (report.reportedBy as Record<string, unknown> | undefined)?.name],
        ['Email', (report.reportedBy as Record<string, unknown> | undefined)?.email],
      ]),
      buildFieldsSection('reported-user', 'Reported User', [
        ['Name', (report.reportedUser as Record<string, unknown> | undefined)?.name],
        ['Email', (report.reportedUser as Record<string, unknown> | undefined)?.email],
      ]),
      buildTableSection('history', 'Status History', [
        { key: 'fromStatus', label: 'From' },
        { key: 'toStatus', label: 'To' },
        { key: 'reason', label: 'Reason' },
        { key: 'actedBy', label: 'Acted By' },
        { key: 'actedAt', label: 'Acted At' },
      ], historyRows),
    ]),
  };
};

const getReportingDetailPayload = async (
  metadata: ReportingMetadataCache,
  collectionName: string,
  documentId: string,
): Promise<ReportDetailResponse | null> => {
  const spec = metadata.specs.find((entry) => entry.collectionName === collectionName);
  if (!spec) {
    return null;
  }

  if (collectionName === 'users') {
    return buildUserReportDetail(documentId, spec);
  }

  if (collectionName === 'products') {
    return buildProductReportDetail(documentId, spec);
  }

  if (collectionName === 'orders') {
    return buildOrderReportDetail(documentId, spec);
  }

  if (collectionName === 'jobs') {
    return buildJobReportDetail(documentId, spec);
  }

  if (collectionName === 'forumposts') {
    return buildForumPostReportDetail(documentId, spec);
  }

  if (collectionName === 'expertpackages') {
    return buildExpertPackageReportDetail(documentId, spec);
  }

  if (collectionName === 'bookings') {
    return buildBookingReportDetail(documentId, spec);
  }

  if (collectionName === 'reports') {
    return buildSupportReportDetail(documentId, spec);
  }

  return buildGenericReportDetail(collectionName, documentId, spec);
};

export const getReportingMeta = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const metadata = await getReportingMetadata();

    res.json({
      success: true,
      data: {
        filters: metadata.filters,
        collections: metadata.collections,
        sortOptions: [
          { value: 'latest', label: 'Latest' },
          { value: 'oldest', label: 'Oldest' },
          { value: 'alphabetical', label: 'Alphabetical' },
        ],
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getReportingFilterOptions = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const metadata = await getReportingMetadata();
    const key = typeof req.query.key === 'string' ? req.query.key : '';
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const allowedCollections = typeof req.query.collections === 'string'
      ? req.query.collections.split(',').map((value) => value.trim()).filter(Boolean)
      : [];

    if (!key) {
      res.status(400).json({
        success: false,
        message: 'Filter key is required',
      });
      return;
    }

    const options = await getFilterOptionsFromMetadata(metadata, key, search, allowedCollections);

    res.json({
      success: true,
      data: {
        key,
        options,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getReportingResults = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await ensureOrderBillingRecords();
    const metadata = await getReportingMetadata();
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const logic = req.query.logic === 'or' ? 'or' : 'and';
    const sort = (typeof req.query.sort === 'string' ? req.query.sort : 'latest') as ReportSortOption;
    const page = Math.max(parseInt(req.query.page as string, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit as string, 10) || 20, 1), 50);
    const filters = parseFilters(req.query.filters);

    const resultPayload = await buildResults({
      specs: metadata.specs,
      search,
      filters,
      logic,
      sort,
      page,
      limit,
    });

    res.json({
      success: true,
      data: {
        results: resultPayload.results,
        total: resultPayload.total,
        page: resultPayload.page,
        limit: resultPayload.limit,
        totalPages: resultPayload.totalPages,
        filtersApplied: filters,
        search,
        sort,
        logic,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const getReportingDetail = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await ensureOrderBillingRecords();
    const metadata = await getReportingMetadata();
    const collectionName = typeof req.query.type === 'string' ? req.query.type : '';
    const documentId = typeof req.query.documentId === 'string' ? req.query.documentId : '';

    if (!collectionName || !documentId) {
      res.status(400).json({
        success: false,
        message: 'Record type and documentId are required',
      });
      return;
    }

    const detail = await getReportingDetailPayload(metadata, collectionName, documentId);
    if (!detail) {
      res.status(404).json({
        success: false,
        message: 'Record details not found',
      });
      return;
    }

    res.json({
      success: true,
      data: detail,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};

export const applyReportingAction = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: 'Not authenticated',
      });
      return;
    }

    const type = typeof req.body.type === 'string' ? req.body.type : '';
    const documentId = typeof req.body.documentId === 'string' ? req.body.documentId : '';
    const action = typeof req.body.action === 'string' ? req.body.action : '';
    const targetId = typeof req.body.targetId === 'string' ? req.body.targetId : '';
    const reason = typeof req.body.reason === 'string' ? req.body.reason.trim() : '';

    if (!type || !documentId || !action) {
      res.status(400).json({
        success: false,
        message: 'type, documentId, and action are required',
      });
      return;
    }

    if (!reason) {
      res.status(400).json({
        success: false,
        message: 'A reason is required for this action',
      });
      return;
    }

    const adminUserId = req.user._id;
    const now = new Date();
    let message = 'Action applied successfully';

    if (type === 'users') {
      const user = await User.findById(documentId);
      if (!user) {
        res.status(404).json({ success: false, message: 'User not found' });
        return;
      }

      if (action === 'warn') {
        if (user.warningCount >= 5) {
          res.status(400).json({ success: false, message: 'This user already has 5 warnings' });
          return;
        }

        user.warningCount += 1;
        user.moderationHistory.push({
          action: 'warning',
          reason,
          performedBy: adminUserId,
          date: now,
        } as any);
        message = 'Warning added successfully';
      } else if (action === 'suspend') {
        user.suspendedUntil = new Date(now.getTime() + (3 * 24 * 60 * 60 * 1000));
        user.moderationHistory.push({
          action: 'suspend',
          reason,
          performedBy: adminUserId,
          date: now,
          details: 'Suspended for 3 days',
        } as any);
        message = 'User suspended for 3 days';
      } else if (action === 'ban') {
        user.isActive = false;
        user.suspendedUntil = undefined;
        user.moderationHistory.push({
          action: 'ban',
          reason,
          performedBy: adminUserId,
          date: now,
          details: 'Permanent ban',
        } as any);
        message = 'User permanently banned';
      } else {
        res.status(400).json({ success: false, message: 'Unsupported user action' });
        return;
      }

      await user.save();
    } else if (type === 'expertpackages') {
      const pkg = await ExpertPackage.findById(documentId);
      if (!pkg) {
        res.status(404).json({ success: false, message: 'Package not found' });
        return;
      }

      if (action === 'disable') {
        if (pkg.status === 'deleted') {
          res.status(400).json({ success: false, message: 'Deleted packages cannot be disabled' });
          return;
        }
        pkg.status = 'disabled';
        pkg.disabledBy = adminUserId;
        pkg.disabledAt = now;
        pkg.disabledReason = reason;
        message = 'Package disabled successfully';
      } else if (action === 'enable') {
        if (pkg.status === 'deleted') {
          res.status(400).json({ success: false, message: 'Deleted packages cannot be enabled' });
          return;
        }
        pkg.status = 'active';
        pkg.disabledBy = undefined;
        pkg.disabledAt = undefined;
        pkg.disabledReason = undefined;
        message = 'Package enabled successfully';
      } else if (action === 'delete') {
        pkg.status = 'deleted';
        pkg.deletedBy = adminUserId;
        pkg.deletedAt = now;
        pkg.deletionReason = reason;
        message = 'Package deleted successfully';
      } else {
        res.status(400).json({ success: false, message: 'Unsupported consultant action' });
        return;
      }

      await pkg.save();
    } else if (type === 'products') {
      const product = await Product.findById(documentId);
      if (!product) {
        res.status(404).json({ success: false, message: 'Product not found' });
        return;
      }

      if (action === 'disable') {
        if (product.isDeleted) {
          res.status(400).json({ success: false, message: 'Deleted products cannot be disabled' });
          return;
        }
        product.isDisabled = true;
        product.isAvailable = false;
        product.disabledBy = adminUserId;
        product.disabledAt = now;
        product.disabledReason = reason;
        message = 'Product disabled successfully';
      } else if (action === 'enable') {
        if (product.isDeleted) {
          res.status(400).json({ success: false, message: 'Deleted products cannot be enabled' });
          return;
        }
        product.isDisabled = false;
        product.isAvailable = true;
        product.disabledBy = undefined;
        product.disabledAt = undefined;
        product.disabledReason = undefined;
        message = 'Product enabled successfully';
      } else if (action === 'delete') {
        product.isDeleted = true;
        product.isAvailable = false;
        product.deletedBy = adminUserId;
        product.deletedAt = now;
        product.deletionReason = reason;
        message = 'Product deleted successfully';
      } else {
        res.status(400).json({ success: false, message: 'Unsupported marketplace action' });
        return;
      }

      await product.save();
    } else if (type === 'jobs') {
      const job = await Job.findById(documentId);
      if (!job) {
        res.status(404).json({ success: false, message: 'Job not found' });
        return;
      }

      if (action === 'disable') {
        if (job.status === 'deleted') {
          res.status(400).json({ success: false, message: 'Deleted jobs cannot be disabled' });
          return;
        }
        job.isDisabled = true;
        job.disabledBy = adminUserId;
        job.disabledAt = now;
        job.disabledReason = reason;
        message = 'Job disabled successfully';
      } else if (action === 'enable') {
        if (job.status === 'deleted') {
          res.status(400).json({ success: false, message: 'Deleted jobs cannot be enabled' });
          return;
        }
        job.isDisabled = false;
        job.disabledBy = undefined;
        job.disabledAt = undefined;
        job.disabledReason = undefined;
        message = 'Job enabled successfully';
      } else if (action === 'delete') {
        job.status = 'deleted';
        job.deletedBy = adminUserId;
        job.deletedAt = now;
        job.deletionReason = reason;
        message = 'Job deleted successfully';
      } else {
        res.status(400).json({ success: false, message: 'Unsupported job action' });
        return;
      }

      await job.save();
    } else if (type === 'forumposts') {
      const post = await ForumPost.findById(documentId);
      if (!post) {
        res.status(404).json({ success: false, message: 'Forum post not found' });
        return;
      }

      if (action === 'disable') {
        if (post.isDeleted) {
          res.status(400).json({ success: false, message: 'Deleted posts cannot be disabled' });
          return;
        }
        post.isDisabled = true;
        post.disabledBy = adminUserId;
        post.disabledAt = now;
        post.disabledReason = reason;
        message = 'Forum post disabled successfully';
      } else if (action === 'enable') {
        if (post.isDeleted) {
          res.status(400).json({ success: false, message: 'Deleted posts cannot be enabled' });
          return;
        }
        post.isDisabled = false;
        post.disabledBy = null;
        post.disabledAt = null;
        post.disabledReason = null;
        message = 'Forum post enabled successfully';
      } else if (action === 'delete') {
        post.isDeleted = true;
        post.deletedBy = adminUserId;
        post.deletedAt = now;
        post.deletionReason = reason;
        message = 'Forum post deleted successfully';
      } else if (action === 'delete-comment') {
        if (!targetId) {
          res.status(400).json({ success: false, message: 'targetId is required for comment deletion' });
          return;
        }

        const comment = (post.comments as mongoose.Types.DocumentArray<any>).id(targetId);
        if (!comment) {
          res.status(404).json({ success: false, message: 'Comment not found' });
          return;
        }

        comment.isDeleted = true;
        comment.deletedBy = adminUserId;
        comment.deletedAt = now;
        comment.deletedReason = reason;

        const cascadeDelete = (parentId: string) => {
          post.comments.forEach((entry: any) => {
            if (entry.parentComment?.toString() === parentId && !entry.isDeleted) {
              entry.isDeleted = true;
              entry.deletedBy = adminUserId;
              entry.deletedAt = now;
              entry.deletedReason = reason;
              cascadeDelete(entry._id.toString());
            }
          });
        };

        cascadeDelete(targetId);
        message = 'Forum comment deleted successfully';
      } else {
        res.status(400).json({ success: false, message: 'Unsupported forum action' });
        return;
      }

      await post.save();
    } else {
      res.status(400).json({
        success: false,
        message: 'This record type does not support moderation actions here',
      });
      return;
    }

    res.json({
      success: true,
      message,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: (error as Error).message,
    });
  }
};
