import React, { useEffect, useState } from 'react';
import api from '../../utils/api';
import { getEffectiveMeetingStatus, getEffectiveMeetingStatusLabel } from '../../utils/meetingStatus';
import { formatCoordinateLocation } from '../../utils/locationNames';

type PaymentType = 'product' | 'subscription' | 'consultation' | 'rental';

interface PaymentSummarySeller {
  sellerName: string;
  sellerEmail: string;
  amount: number;
}

interface PaymentSummary {
  _id: string;
  transactionId: string;
  pidx: string;
  amount: number; // paisa
  fee: number; // paisa
  paymentType: PaymentType;
  status: string;
  payerPhone: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  sellers: PaymentSummarySeller[];
  orderId?: string;
  expertName?: string;
  createdAt: string;
  isRecovered?: boolean;
  source?: string;
}

interface PaymentMethod {
  _id?: string;
  type: string;
  label: string;
  holderName: string;
  accountNumber?: string;
  bankName?: string;
  branchName?: string;
  phoneNumber?: string;
  additionalInfo?: string;
}

interface DeliveryAddress {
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

interface PaymentUser {
  _id?: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  role?: string;
  roles?: string[];
  organizationName?: string;
  location?: {
    name?: string;
    city?: string;
    district?: string;
    latitude?: number;
    longitude?: number;
  };
  deliveryAddress?: DeliveryAddress;
  paymentMethods?: PaymentMethod[];
}

interface PaymentProduct {
  _id?: string;
  name?: string;
  description?: string;
  images?: string[];
  category?: string;
  customCategory?: string;
  type?: string;
  seller?: PaymentUser;
  sellerType?: string;
  quantity?: number;
  unit?: string;
  price?: number;
  serviceCharge?: number;
  finalPrice?: number;
  status?: string;
  isAvailable?: boolean;
  priceB2B?: number;
  minQuantityB2B?: number;
}

interface PaymentItemDetail {
  product?: PaymentProduct;
  productName: string;
  vendor?: string | PaymentUser;
  vendorName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  vendorUnitPrice?: number;
  vendorTotalPrice?: number;
}

interface PaymentSellerDetail {
  seller?: PaymentUser;
  sellerName: string;
  sellerEmail: string;
  amount: number;
}

interface OrderItemDetail {
  product: PaymentProduct;
  quantity: number;
  price: number;
}

interface RelatedOrder {
  _id: string;
  orderId: string;
  buyer?: PaymentUser;
  seller?: PaymentUser;
  items: OrderItemDetail[];
  totalAmount: number;
  shippingAddress?: DeliveryAddress;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  trackingNumber?: string;
  createdAt: string;
  updatedAt: string;
}

interface ExpertPackage {
  _id?: string;
  title?: string;
  description?: string;
  price?: number;
  currency?: string;
  duration?: number;
  expertise?: string[];
  image?: string;
  status?: string;
  serviceCharge?: number;
  finalPrice?: number;
  customFields?: Array<{
    topic: string;
    description: string;
  }>;
  expert?: PaymentUser;
}

interface BookingDetails {
  _id?: string;
  user?: PaymentUser;
  expert?: PaymentUser;
  package?: ExpertPackage;
  selectedDate?: string;
  selectedDay?: number;
  startTime?: string;
  endTime?: string;
  status?: string;
  meetingStatus?: string;
  meetingStartedAt?: string;
  meetingEndedAt?: string;
  chatExpiresAt?: string;
  amountPaid?: number;
  consultantEarning?: number;
  postponeCount?: number;
  postponeHistory?: Array<{
    postponedBy: string;
    oldDate: string;
    oldStartTime: string;
    oldEndTime: string;
    newDate?: string;
    newStartTime?: string;
    newEndTime?: string;
    reason: string;
    requestedAt: string;
    status: string;
    rejectionReason?: string;
    respondedAt?: string;
  }>;
  zoomMeetingId?: string;
  zoomJoinUrl?: string;
  zoomStartUrl?: string;
  zoomPassword?: string;
}

interface SubscriptionDetails {
  _id?: string;
  user?: PaymentUser;
  expert?: PaymentUser;
  package?: ExpertPackage;
  startDate?: string;
  endDate?: string;
  isActive?: boolean;
  paymentStatus?: string;
  paymentDate?: string;
}

interface PaymentRecord extends PaymentSummary {
  buyer?: PaymentUser;
  sellers: PaymentSellerDetail[];
  items?: PaymentItemDetail[];
  subscriptionId?: SubscriptionDetails;
  bookingId?: BookingDetails;
  packageId?: ExpertPackage;
  expertId?: PaymentUser;
  serviceCharge?: number;
}

interface PaymentDetailsResponse {
  payment: PaymentRecord;
  relatedOrders: RelatedOrder[];
  summary: {
    totalPaid: number;
    khaltiFee: number;
    netAfterKhalti: number;
    itemSubtotal: number;
    shippingFee: number;
    sellerPayout: number;
    platformServiceCharge: number;
  };
}

const formatDate = (dateString?: string) => {
  if (!dateString) {
    return 'N/A';
  }

  return new Date(dateString).toLocaleString('en-NP', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const formatCurrencyFromPaisa = (amount?: number) => `Rs. ${((amount || 0) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const formatCurrencyFromRupees = (amount?: number) => `Rs. ${(amount || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

const getPaymentTypeLabel = (paymentType: PaymentType) => {
  if (paymentType === 'consultation') {
    return 'Consultation';
  }
  if (paymentType === 'subscription') {
    return 'Subscription';
  }
  if (paymentType === 'rental') {
    return 'Rental';
  }
  return 'Product';
};

const getPaymentTypeColor = (type: PaymentType) => {
  switch (type) {
    case 'product':
      return 'bg-blue-100 text-blue-800';
    case 'consultation':
      return 'bg-emerald-100 text-emerald-800';
    case 'subscription':
      return 'bg-purple-100 text-purple-800';
    case 'rental':
      return 'bg-orange-100 text-orange-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

const getPaymentStatusColor = (status?: string) => {
  const normalized = (status || '').toLowerCase();

  if (normalized === 'completed') {
    return 'bg-green-100 text-green-800';
  }

  if (normalized === 'refunded' || normalized === 'failed' || normalized === 'cancelled') {
    return 'bg-red-100 text-red-800';
  }

  return 'bg-amber-100 text-amber-800';
};

const isMaskedPhone = (value?: string) => {
  if (!value) {
    return false;
  }

  return /[xX*]/.test(value);
};

const getPreferredPhone = (...values: Array<string | undefined>) => {
  const normalizedValues = values.filter((value): value is string => Boolean(value && value.trim()));
  const unmaskedValue = normalizedValues.find((value) => !isMaskedPhone(value));

  return unmaskedValue || normalizedValues[0] || 'N/A';
};

const formatRoles = (roles?: string[]) => {
  if (!roles || roles.length === 0) {
    return 'N/A';
  }

  return roles.join(', ');
};

const formatLocation = (user?: PaymentUser) => {
  if (!user?.location) {
    return 'N/A';
  }

  const parts = [user.location.name, user.location.city, user.location.district].filter(Boolean);
  if (user.location.latitude != null && user.location.longitude != null) {
    return formatCoordinateLocation(user.location.latitude, user.location.longitude, parts.join(', ') || undefined);
  }

  if (parts.length === 0) {
    return 'N/A';
  }

  return parts.join(', ');
};

const formatDeliveryAddress = (address?: DeliveryAddress) => {
  if (!address) {
    return 'N/A';
  }

  const parts = [
    address.fullName,
    address.phone,
    address.addressLine1,
    address.city,
    address.state,
    address.zipCode,
    address.country,
  ].filter(Boolean);
  if (address.latitude != null && address.longitude != null) {
    parts.push(formatCoordinateLocation(address.latitude, address.longitude, address.locationName));
  }

  return parts.length > 0 ? parts.join(', ') : 'N/A';
};

const FieldCard: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p>
    <div className="break-words text-sm leading-6 text-gray-800">{value}</div>
  </div>
);

const PersonSection: React.FC<{ title: string; person?: PaymentUser }> = ({ title, person }) => {
  if (!person) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 sm:p-5">
      <h3 className="mb-4 text-lg font-semibold text-[#2d5016]">{title}</h3>
      <div className="grid gap-4 md:grid-cols-2">
        <FieldCard label="Name" value={person.name || 'N/A'} />
        <FieldCard label="Email" value={person.email || 'N/A'} />
        <FieldCard label="Phone" value={person.phone || 'N/A'} />
        <FieldCard label="Address" value={person.address || 'N/A'} />
        <FieldCard label="Primary Role" value={person.role || 'N/A'} />
        <FieldCard label="Domain Roles" value={formatRoles(person.roles)} />
        <FieldCard label="Organization" value={person.organizationName || 'N/A'} />
        <FieldCard label="Location" value={formatLocation(person)} />
        <FieldCard label="Delivery Address" value={formatDeliveryAddress(person.deliveryAddress)} />
        <FieldCard
          label="Saved Payment Methods"
          value={
            person.paymentMethods && person.paymentMethods.length > 0 ? (
              <div className="space-y-2">
                {person.paymentMethods.map((method, index) => (
                  <div key={`${method.label}-${index}`} className="rounded border border-gray-200 bg-white p-2">
                    <p className="font-medium text-gray-800">{method.label}</p>
                    <p className="text-xs leading-5 text-gray-500">
                      {method.type} | {method.holderName}
                      {method.bankName ? ` | ${method.bankName}` : ''}
                      {method.phoneNumber ? ` | ${method.phoneNumber}` : ''}
                    </p>
                  </div>
                ))}
              </div>
            ) : 'None saved'
          }
        />
      </div>
    </div>
  );
};

interface PaymentDetailsModalProps {
  open: boolean;
  paymentSummary: PaymentSummary | null;
  details: PaymentDetailsResponse | null;
  loading: boolean;
  error: string;
  onClose: () => void;
}

const PaymentDetailsModal: React.FC<PaymentDetailsModalProps> = ({
  open,
  paymentSummary,
  details,
  loading,
  error,
  onClose,
}) => {
  if (!open) {
    return null;
  }

  const payment = details?.payment;
  const relatedOrders = details?.relatedOrders || [];
  const summary = details?.summary;
  const packageDetails = payment?.packageId || payment?.bookingId?.package || payment?.subscriptionId?.package;
  const expertDetails = payment?.expertId || packageDetails?.expert || payment?.bookingId?.expert || payment?.subscriptionId?.expert;
  const consultationBooking = payment?.bookingId;
  const displayPayerPhone = getPreferredPhone(payment?.buyer?.phone, payment?.buyerPhone, payment?.payerPhone);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="mx-auto my-3 max-h-[calc(100vh-1.5rem)] w-full max-w-6xl overflow-y-auto rounded-2xl bg-[#f5f7f1] shadow-2xl sm:my-4 sm:max-h-[calc(100vh-2rem)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex flex-col gap-4 border-b border-gray-200 bg-white px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-5">
          <div>
            <h2 className="text-xl font-bold text-gray-800 sm:text-2xl">Payment Details</h2>
            <p className="mt-1 text-sm leading-6 text-gray-500">
              {paymentSummary ? `Transaction ${paymentSummary.transactionId}` : 'Loading transaction'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-100"
          >
            Close
          </button>
        </div>

        <div className="p-4 sm:p-6">
          {loading && (
            <div className="flex min-h-[280px] items-center justify-center">
              <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#2d5016] border-t-transparent"></div>
            </div>
          )}

          {!loading && error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-700">
              {error}
            </div>
          )}

          {!loading && !error && payment && summary && (
            <div className="space-y-6">
              <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
                <FieldCard label="Total Paid" value={<span className="font-semibold text-[#2d5016]">{formatCurrencyFromRupees(summary.totalPaid)}</span>} />
                <FieldCard label="Seller Payout" value={<span className="font-semibold text-blue-700">{formatCurrencyFromRupees(summary.sellerPayout)}</span>} />
                <FieldCard label="Platform Charge" value={formatCurrencyFromRupees(summary.platformServiceCharge)} />
                <FieldCard label="Shipping Fee" value={formatCurrencyFromRupees(summary.shippingFee)} />
                <FieldCard label="Khalti Fee" value={formatCurrencyFromRupees(summary.khaltiFee)} />
                <FieldCard label="Net After Fee" value={formatCurrencyFromRupees(summary.netAfterKhalti)} />
              </div>

              <div className="rounded-xl border border-gray-200 bg-white p-5">
                <h3 className="mb-4 text-lg font-semibold text-[#2d5016]">Transaction Details</h3>
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                  <FieldCard label="Transaction ID" value={<span className="font-mono break-all">{payment.transactionId}</span>} />
                  <FieldCard label="PIDX" value={<span className="font-mono break-all">{payment.pidx}</span>} />
                  <FieldCard label="Payment Type" value={getPaymentTypeLabel(payment.paymentType)} />
                  <FieldCard label="Status" value={<span className={`rounded-full px-2 py-1 text-xs font-semibold ${getPaymentStatusColor(payment.status)}`}>{payment.status}</span>} />
                  <FieldCard label="Created At" value={formatDate(payment.createdAt)} />
                  <FieldCard label="Payer Phone" value={displayPayerPhone} />
                  <FieldCard label="Order Group ID" value={payment.orderId || 'N/A'} />
                </div>
              </div>

              <PersonSection title="Buyer Record" person={payment.buyer} />

              {payment.sellers && payment.sellers.length > 0 && (
                <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
                  <h3 className="mb-4 text-lg font-semibold text-[#2d5016]">Seller / Expert Breakdown</h3>
                  <p className="mb-3 text-xs text-gray-500 sm:hidden">Swipe sideways to see all columns.</p>
                  <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                    <table className="w-full min-w-[760px] divide-y divide-gray-200 text-sm">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-4 py-3 text-left font-semibold text-gray-600">Seller</th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-600">Email</th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-600">Phone</th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-600">Roles</th>
                          <th className="px-4 py-3 text-right font-semibold text-gray-600">Amount Vendor Gets</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {payment.sellers.map((seller, index) => {
                          const sellerPayoutAmount = payment.paymentType === 'product' ? seller.amount : summary.sellerPayout;

                          return (
                            <tr key={`${seller.sellerEmail}-${index}`} className="bg-white">
                              <td className="px-4 py-3 font-medium text-gray-800">{seller.seller?.name || seller.sellerName}</td>
                              <td className="px-4 py-3 text-gray-600">{seller.seller?.email || seller.sellerEmail}</td>
                              <td className="px-4 py-3 text-gray-600">{seller.seller?.phone || 'N/A'}</td>
                              <td className="px-4 py-3 text-gray-600">{formatRoles(seller.seller?.roles)}</td>
                              <td className="px-4 py-3 text-right font-semibold text-blue-700">{formatCurrencyFromRupees(sellerPayoutAmount)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {payment.items && payment.items.length > 0 && (
                <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
                  <h3 className="mb-4 text-lg font-semibold text-[#2d5016]">Purchased Products Breakdown</h3>
                  <p className="mb-3 text-xs text-gray-500 sm:hidden">Swipe sideways to see all columns.</p>
                  <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                    <table className="w-full min-w-[1080px] divide-y divide-gray-200 text-sm">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="px-4 py-3 text-left font-semibold text-gray-600">Product</th>
                          <th className="px-4 py-3 text-left font-semibold text-gray-600">Vendor</th>
                          <th className="px-4 py-3 text-center font-semibold text-gray-600">Qty</th>
                          <th className="px-4 py-3 text-right font-semibold text-gray-600">Buyer Unit Price</th>
                          <th className="px-4 py-3 text-right font-semibold text-gray-600">Buyer Total</th>
                          <th className="px-4 py-3 text-right font-semibold text-gray-600">Vendor Unit Price</th>
                          <th className="px-4 py-3 text-right font-semibold text-gray-600">Vendor Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200">
                        {payment.items.map((item, index) => {
                          const vendorUnitPrice = typeof item.vendorUnitPrice === 'number'
                            ? item.vendorUnitPrice
                            : item.product?.price;
                          const vendorTotalPrice = typeof item.vendorTotalPrice === 'number'
                            ? item.vendorTotalPrice
                            : (typeof vendorUnitPrice === 'number' ? vendorUnitPrice * item.quantity : undefined);

                          return (
                            <tr key={`${item.productName}-${index}`} className="bg-white">
                              <td className="px-4 py-3">
                                <p className="font-medium text-gray-800">{item.productName}</p>
                                <p className="text-xs text-gray-500">
                                  {item.product?.category || 'N/A'} {item.product?.type ? `| ${item.product.type}` : ''}
                                </p>
                              </td>
                              <td className="px-4 py-3 text-gray-600">{item.vendorName}</td>
                              <td className="px-4 py-3 text-center">{item.quantity}</td>
                              <td className="px-4 py-3 text-right">{formatCurrencyFromRupees(item.unitPrice)}</td>
                              <td className="px-4 py-3 text-right font-semibold text-[#2d5016]">{formatCurrencyFromRupees(item.totalPrice)}</td>
                              <td className="px-4 py-3 text-right">
                                {typeof vendorUnitPrice === 'number' ? formatCurrencyFromRupees(vendorUnitPrice) : 'N/A'}
                              </td>
                              <td className="px-4 py-3 text-right font-semibold text-blue-700">
                                {typeof vendorTotalPrice === 'number' ? formatCurrencyFromRupees(vendorTotalPrice) : 'N/A'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {relatedOrders.length > 0 && (
                <div className="rounded-xl border border-gray-200 bg-white p-4 sm:p-5">
                  <h3 className="mb-4 text-lg font-semibold text-[#2d5016]">Related Orders</h3>
                  <div className="space-y-4">
                    {relatedOrders.map((order) => (
                      <div key={order._id} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                          <FieldCard label="Order ID" value={order.orderId} />
                          <FieldCard label="Seller" value={order.seller?.name || 'N/A'} />
                          <FieldCard label="Order Status" value={order.orderStatus} />
                          <FieldCard label="Payment Status" value={order.paymentStatus} />
                          <FieldCard label="Payment Method" value={order.paymentMethod} />
                          <FieldCard label="Tracking Number" value={order.trackingNumber || 'N/A'} />
                          <FieldCard label="Order Total" value={formatCurrencyFromRupees(order.totalAmount)} />
                          <FieldCard label="Shipping Address" value={formatDeliveryAddress(order.shippingAddress)} />
                        </div>

                        <p className="mt-4 mb-2 text-xs text-gray-500 sm:hidden">Swipe sideways to see all order columns.</p>
                        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                          <table className="w-full min-w-[720px] divide-y divide-gray-200 text-sm">
                            <thead>
                              <tr className="bg-white">
                                <th className="px-4 py-3 text-left font-semibold text-gray-600">Product</th>
                                <th className="px-4 py-3 text-center font-semibold text-gray-600">Qty</th>
                                <th className="px-4 py-3 text-right font-semibold text-gray-600">Price At Purchase</th>
                                <th className="px-4 py-3 text-right font-semibold text-gray-600">Total</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                              {order.items.map((item, index) => (
                                <tr key={`${order.orderId}-${index}`} className="bg-white">
                                  <td className="px-4 py-3">
                                    <p className="font-medium text-gray-800">{item.product?.name || 'Product'}</p>
                                    <p className="text-xs text-gray-500">{item.product?.category || 'N/A'}</p>
                                  </td>
                                  <td className="px-4 py-3 text-center">{item.quantity}</td>
                                  <td className="px-4 py-3 text-right">{formatCurrencyFromRupees(item.price)}</td>
                                  <td className="px-4 py-3 text-right font-semibold">{formatCurrencyFromRupees(item.price * item.quantity)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {packageDetails && (
                <div className="rounded-xl border border-gray-200 bg-white p-5">
                  <h3 className="mb-4 text-lg font-semibold text-[#2d5016]">Consultation Package Details</h3>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <FieldCard label="Package Title" value={packageDetails.title || 'N/A'} />
                    <FieldCard label="Status" value={packageDetails.status || 'N/A'} />
                    <FieldCard label="Duration" value={packageDetails.duration ? `${packageDetails.duration} hour(s)` : 'N/A'} />
                    <FieldCard label="Currency" value={packageDetails.currency || 'N/A'} />
                    <FieldCard label="Base Price" value={typeof packageDetails.price === 'number' ? formatCurrencyFromRupees(packageDetails.price) : 'N/A'} />
                    <FieldCard label="Service Charge" value={typeof packageDetails.serviceCharge === 'number' ? formatCurrencyFromRupees(packageDetails.serviceCharge) : 'N/A'} />
                    <FieldCard label="Final Price" value={typeof packageDetails.finalPrice === 'number' ? formatCurrencyFromRupees(packageDetails.finalPrice) : 'N/A'} />
                    <FieldCard label="Expertise" value={packageDetails.expertise && packageDetails.expertise.length > 0 ? packageDetails.expertise.join(', ') : 'N/A'} />
                  </div>
                  <div className="mt-4 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm leading-7 text-gray-700">
                    <p className="font-medium text-gray-800">Description</p>
                    <p className="mt-1">{packageDetails.description || 'No description stored'}</p>
                  </div>
                  {packageDetails.customFields && packageDetails.customFields.length > 0 && (
                    <div className="mt-4 grid gap-3 md:grid-cols-2">
                      {packageDetails.customFields.map((field, index) => (
                        <div key={`${field.topic}-${index}`} className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                          <p className="font-medium text-gray-800">{field.topic}</p>
                          <p className="mt-1 text-sm leading-6 text-gray-600">{field.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {consultationBooking && (
                <div className="rounded-xl border border-gray-200 bg-white p-5">
                  {(() => {
                    const effectiveMeetingStatus = getEffectiveMeetingStatus(consultationBooking);
                    return (
                      <>
                  <h3 className="mb-4 text-lg font-semibold text-[#2d5016]">Booking Details</h3>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <FieldCard label="Selected Date" value={formatDate(consultationBooking.selectedDate)} />
                    <FieldCard label="Time Slot" value={consultationBooking.startTime && consultationBooking.endTime ? `${consultationBooking.startTime} - ${consultationBooking.endTime}` : 'N/A'} />
                    <FieldCard label="Booking Status" value={consultationBooking.status || 'N/A'} />
                    <FieldCard label="Meeting Status" value={getEffectiveMeetingStatusLabel(effectiveMeetingStatus)} />
                    <FieldCard label="Chat Expires" value={formatDate(consultationBooking.chatExpiresAt)} />
                    <FieldCard label="Postpone Count" value={typeof consultationBooking.postponeCount === 'number' ? consultationBooking.postponeCount : 'N/A'} />
                    <FieldCard label="Zoom Meeting ID" value={consultationBooking.zoomMeetingId || 'N/A'} />
                    <FieldCard
                      label="Zoom Join URL"
                      value={consultationBooking.zoomJoinUrl ? <a className="text-[#2d5016] underline" href={consultationBooking.zoomJoinUrl} target="_blank" rel="noreferrer">join link</a> : 'N/A'}
                    />
                    <FieldCard
                      label="Zoom Start URL"
                      value={consultationBooking.zoomStartUrl ? <a className="text-[#2d5016] underline" href={consultationBooking.zoomStartUrl} target="_blank" rel="noreferrer">start link</a> : 'N/A'}
                    />
                    <FieldCard label="Zoom Password" value={consultationBooking.zoomPassword || 'N/A'} />
                  </div>

                  {consultationBooking.postponeHistory && consultationBooking.postponeHistory.length > 0 && (
                    <div className="mt-4 space-y-3">
                      <p className="font-medium text-gray-800">Postpone History</p>
                      {consultationBooking.postponeHistory.map((entry, index) => (
                        <div key={`${entry.requestedAt}-${index}`} className="rounded-lg border border-gray-200 bg-gray-50 p-4">
                          <p className="font-medium text-gray-800">{entry.postponedBy} | {entry.status}</p>
                          <p className="mt-1 text-sm leading-6 text-gray-600">Old Slot: {formatDate(entry.oldDate)} | {entry.oldStartTime} - {entry.oldEndTime}</p>
                          <p className="mt-1 text-sm leading-6 text-gray-600">New Slot: {entry.newDate ? formatDate(entry.newDate) : 'N/A'} {entry.newStartTime && entry.newEndTime ? `| ${entry.newStartTime} - ${entry.newEndTime}` : ''}</p>
                          <p className="mt-1 text-sm leading-6 text-gray-600">Reason: {entry.reason}</p>
                          {entry.rejectionReason && <p className="mt-1 text-sm text-red-600">Rejection: {entry.rejectionReason}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                      </>
                    );
                  })()}
                </div>
              )}

              {payment.subscriptionId && (
                <div className="rounded-xl border border-gray-200 bg-white p-5">
                  <h3 className="mb-4 text-lg font-semibold text-[#2d5016]">Subscription Details</h3>
                  <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                    <FieldCard label="Start Date" value={formatDate(payment.subscriptionId.startDate)} />
                    <FieldCard label="End Date" value={formatDate(payment.subscriptionId.endDate)} />
                    <FieldCard label="Is Active" value={payment.subscriptionId.isActive ? 'Yes' : 'No'} />
                    <FieldCard label="Payment Status" value={payment.subscriptionId.paymentStatus || 'N/A'} />
                    <FieldCard label="Payment Date" value={formatDate(payment.subscriptionId.paymentDate)} />
                  </div>
                </div>
              )}

              <PersonSection title="Expert Record" person={expertDetails} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const AdminPaymentsPage: React.FC = () => {
  const [payments, setPayments] = useState<PaymentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<string>('all');
  const [selectedPayment, setSelectedPayment] = useState<PaymentSummary | null>(null);
  const [paymentDetails, setPaymentDetails] = useState<PaymentDetailsResponse | null>(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);

  useEffect(() => {
    fetchPayments();
  }, [filter]);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      setError('');
      const params = filter !== 'all' ? { paymentType: filter, limit: 100 } : { limit: 100 };
      const response = await api.get('/payments', { params });
      if (response.data.success) {
        setPayments(response.data.data as PaymentSummary[]);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch payments');
    } finally {
      setLoading(false);
    }
  };

  const openPaymentDetails = async (payment: PaymentSummary) => {
    setSelectedPayment(payment);
    setPaymentDetails(null);
    setDetailsError('');
    setDetailsLoading(true);
    setDetailsOpen(true);

    try {
      const response = await api.get(`/payments/${payment._id}`);
      if (response.data.success) {
        setPaymentDetails(response.data.data as PaymentDetailsResponse);
      }
    } catch (err: any) {
      setDetailsError(err.response?.data?.message || 'Failed to fetch payment details');
    } finally {
      setDetailsLoading(false);
    }
  };

  const consultationCount = payments.filter((payment) => (
    payment.paymentType === 'consultation' || payment.paymentType === 'subscription'
  )).length;

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-[#2d5016] border-t-transparent"></div>
      </div>
    );
  }

  return (
    <div className="page-shell-wide space-y-6">
      <div className="mb-6 flex flex-col items-start justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 sm:text-3xl">Payment Records</h1>
          <p className="text-gray-500">View all successful Khalti payments and inspect the full transaction details.</p>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2 focus:outline-none focus:ring-2 focus:ring-[#2d5016]"
          >
            <option value="all">All Payments</option>
            <option value="product">Products</option>
            <option value="consultation">Consultations</option>
            <option value="subscription">Subscriptions</option>
          </select>
          <button
            onClick={fetchPayments}
            className="rounded-lg bg-[#2d5016] px-4 py-2 text-white transition-colors hover:bg-[#1e3a0f]"
          >
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 p-4 text-red-600">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">Swipe sideways to see all columns.</p>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Date</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Transaction ID</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Type</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Buyer</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Seller(s)</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-600">Amount</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-gray-600">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    No payments found
                  </td>
                </tr>
              ) : (
                payments.map((payment) => {
                  const displayPhone = getPreferredPhone(payment.buyerPhone, payment.payerPhone);

                  return (
                  <tr key={payment._id} className="hover:bg-gray-50">
                    <td className="px-4 py-4 text-sm text-gray-600">{formatDate(payment.createdAt)}</td>
                    <td className="px-4 py-4">
                      <p className="max-w-[170px] truncate font-mono text-sm text-gray-800" title={payment.transactionId}>
                        {payment.transactionId}
                      </p>
                      {payment.orderId && (
                        <p className="mt-1 text-xs text-gray-500">Order: {payment.orderId}</p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span className={`rounded-full px-2 py-1 text-xs font-medium ${getPaymentTypeColor(payment.paymentType)}`}>
                        {getPaymentTypeLabel(payment.paymentType)}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-gray-800">{payment.buyerName}</p>
                      <p className="text-xs text-gray-500">{payment.buyerEmail}</p>
                      <p className="text-xs text-gray-400">{displayPhone}</p>
                    </td>
                    <td className="px-4 py-4">
                      {payment.paymentType === 'product' ? (
                        <>
                          {payment.sellers.slice(0, 2).map((seller, index) => (
                            <p key={`${seller.sellerEmail}-${index}`} className="text-sm text-gray-800">
                              {seller.sellerName}
                            </p>
                          ))}
                          {payment.sellers.length > 2 && (
                            <p className="text-xs text-gray-500">+{payment.sellers.length - 2} more</p>
                          )}
                        </>
                      ) : (
                        <p className="text-sm text-gray-800">{payment.expertName || payment.sellers?.[0]?.sellerName || 'Expert'}</p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <p className="font-semibold text-[#2d5016]">{formatCurrencyFromPaisa(payment.amount)}</p>
                      {payment.fee > 0 && (
                        <p className="text-xs text-gray-400">Fee: {formatCurrencyFromPaisa(payment.fee)}</p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-center">
                      <button
                        onClick={() => openPaymentDetails(payment)}
                        className="text-sm font-medium text-[#2d5016] hover:underline"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">Total Payments</p>
          <p className="text-2xl font-bold text-gray-800">{payments.length}</p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">Total Revenue</p>
          <p className="text-2xl font-bold text-[#2d5016]">
            {formatCurrencyFromPaisa(payments.reduce((sum, payment) => sum + payment.amount, 0))}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">Product Sales</p>
          <p className="text-2xl font-bold text-blue-600">
            {payments.filter((payment) => payment.paymentType === 'product').length}
          </p>
        </div>
        <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <p className="text-sm text-gray-500">Consultation Packages</p>
          <p className="text-2xl font-bold text-emerald-600">{consultationCount}</p>
        </div>
      </div>

      <PaymentDetailsModal
        open={detailsOpen}
        paymentSummary={selectedPayment}
        details={paymentDetails}
        loading={detailsLoading}
        error={detailsError}
        onClose={() => {
          setDetailsOpen(false);
          setSelectedPayment(null);
          setPaymentDetails(null);
          setDetailsError('');
        }}
      />
    </div>
  );
};

export default AdminPaymentsPage;
