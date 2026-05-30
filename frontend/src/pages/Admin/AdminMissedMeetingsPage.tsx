import React, { useEffect, useState } from 'react';
import api from '../../utils/api';
import { getEffectiveMeetingStatus, getEffectiveMeetingStatusLabel } from '../../utils/meetingStatus';
import { showErrorToast, showSuccessToast } from '@/lib/feedback';
import { formatCoordinateLocation } from '../../utils/locationNames';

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

interface MeetingPerson {
  _id?: string;
  name?: string;
  email?: string;
  phone?: string;
  avatar?: string;
  address?: string;
  organizationName?: string;
  roles?: string[];
  expertise?: string[];
  location?: {
    name?: string;
    city?: string;
    district?: string;
    latitude?: number;
    longitude?: number;
  };
  deliveryAddress?: DeliveryAddress;
}

interface MeetingPackage {
  _id?: string;
  title?: string;
  description?: string;
  price?: number;
  finalPrice?: number;
  serviceCharge?: number;
  duration?: number;
  image?: string;
  currency?: string;
  expertise?: string[];
  status?: string;
  customFields?: Array<{
    topic: string;
    description: string;
  }>;
}

interface PostponeHistoryEntry {
  _id?: string;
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
}

interface MissedMeetingRecord {
  _id: string;
  user?: MeetingPerson;
  expert?: MeetingPerson;
  package?: MeetingPackage | null;
  selectedDate: string;
  selectedDay?: number;
  startTime: string;
  endTime: string;
  status: string;
  meetingStatus: string;
  meetingStartedAt?: string;
  meetingEndedAt?: string;
  chatExpiresAt?: string;
  amountPaid?: number;
  consultantEarning?: number;
  postponeCount?: number;
  postponeHistory?: PostponeHistoryEntry[];
  zoomMeetingId?: string;
  zoomJoinUrl?: string;
  zoomStartUrl?: string;
  zoomPassword?: string;
  resolvedFromMissedMeeting?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface MeetingCounts {
  pending: number;
  completed: number;
  all: number;
}

const formatCurrency = (amount?: number) => `NRS ${(amount || 0).toLocaleString()}`;

const formatDate = (value?: string) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

const formatDateTime = (value?: string) => {
  if (!value) return 'N/A';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'N/A';
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getMeetingEndDate = (meeting: MissedMeetingRecord) => {
  const dateOnly = meeting.selectedDate ? new Date(meeting.selectedDate) : null;
  if (!dateOnly || Number.isNaN(dateOnly.getTime())) return null;
  const [hours, minutes] = meeting.endTime.split(':').map(Number);
  const endDate = new Date(dateOnly);
  endDate.setHours(hours || 0, minutes || 0, 0, 0);
  return endDate;
};

const getMeetingDateOnly = (meeting: MissedMeetingRecord) => {
  const meetingDate = meeting.selectedDate ? new Date(meeting.selectedDate) : null;
  if (!meetingDate || Number.isNaN(meetingDate.getTime())) return null;
  meetingDate.setHours(0, 0, 0, 0);
  return meetingDate;
};

const isCompletedMissedRecord = (meeting: MissedMeetingRecord) => {
  if (meeting.status !== 'completed' || meeting.meetingStatus !== 'completed') return false;
  if (meeting.resolvedFromMissedMeeting) return true;

  return !meeting.meetingStartedAt && !meeting.meetingEndedAt;
};

const isPendingMissedRecord = (meeting: MissedMeetingRecord) => {
  if (meeting.status === 'cancelled' || isCompletedMissedRecord(meeting)) return false;
  if (meeting.meetingStatus === 'missed' || meeting.status === 'missed') return true;
  if (meeting.meetingStatus !== 'upcoming') return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const meetingDate = getMeetingDateOnly(meeting);
  if (meetingDate && meetingDate < today) return true;

  const endDate = getMeetingEndDate(meeting);
  if (!endDate) return false;
  return new Date() > endDate;
};

const getDisplayMeetingStatus = (meeting: MissedMeetingRecord) => {
  if (meeting.status === 'cancelled') return 'Canceled';
  if (meeting.meetingStatus === 'completed' || meeting.status === 'completed') return 'Completed';
  if (isPendingMissedRecord(meeting)) return 'Missed';
  return getEffectiveMeetingStatusLabel(getEffectiveMeetingStatus(meeting));
};

const getMeetingStatusClasses = (meeting: MissedMeetingRecord) => {
  if (meeting.status === 'cancelled') return 'border border-gray-300 bg-gray-100 text-gray-700';
  if (meeting.meetingStatus === 'completed' || meeting.status === 'completed') return 'border border-green-200 bg-green-50 text-green-700';
  if (isPendingMissedRecord(meeting)) return 'border border-red-200 bg-red-50 text-red-700';
  return 'border border-yellow-200 bg-yellow-50 text-yellow-700';
};

const formatRoles = (roles?: string[]) => {
  if (!roles || roles.length === 0) return 'N/A';
  return roles.join(', ');
};

const formatLocation = (person?: MeetingPerson) => {
  if (!person?.location) return 'N/A';
  const parts = [person.location.name, person.location.city, person.location.district].filter(Boolean);
  if (person.location.latitude != null && person.location.longitude != null) {
    return formatCoordinateLocation(person.location.latitude, person.location.longitude, parts.join(', ') || undefined);
  }
  return parts.length > 0 ? parts.join(', ') : 'N/A';
};

const formatDeliveryAddress = (address?: DeliveryAddress) => {
  if (!address) return 'N/A';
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

const DetailItem: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <div className="border-b border-gray-100 py-3 last:border-b-0">
    <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{label}</p>
    <div className="mt-1 text-sm leading-6 text-gray-700">{value || 'N/A'}</div>
  </div>
);

const SummaryCard: React.FC<{ label: string; value: React.ReactNode; valueClassName?: string }> = ({
  label,
  value,
  valueClassName = 'text-gray-900',
}) => (
  <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
    <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">{label}</p>
    <div className={`mt-2 text-lg font-semibold leading-7 ${valueClassName}`}>{value}</div>
  </div>
);

const SectionCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
    <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500">{title}</h3>
    <div className="mt-4">{children}</div>
  </div>
);

const AdminMissedMeetingsPage: React.FC = () => {
  const [meetings, setMeetings] = useState<MissedMeetingRecord[]>([]);
  const [counts, setCounts] = useState<MeetingCounts>({ pending: 0, completed: 0, all: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'pending' | 'completed' | 'all'>('all');
  const [selectedMeeting, setSelectedMeeting] = useState<MissedMeetingRecord | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [action, setAction] = useState<'reschedule' | 'cancel' | 'complete' | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleStart, setRescheduleStart] = useState('');
  const [rescheduleEnd, setRescheduleEnd] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    fetchMeetings();
  }, [statusFilter]);

  const fetchMeetings = async (filterOverride?: 'pending' | 'completed' | 'all') => {
    try {
      setLoading(true);
      setError('');
      const activeFilter = filterOverride || statusFilter;
      const response = await api.get('/admin/missed-meetings', {
        params: { status: activeFilter },
      });
      if (response.data.success) {
        setMeetings(response.data.data as MissedMeetingRecord[]);
        setCounts(response.data.counts || { pending: 0, completed: 0, all: response.data.data.length || 0 });
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch missed meetings');
    } finally {
      setLoading(false);
    }
  };

  const resetActionState = () => {
    setAction(null);
    setRescheduleDate('');
    setRescheduleStart('');
    setRescheduleEnd('');
  };

  const closeDetails = () => {
    setDetailsOpen(false);
    setSelectedMeeting(null);
    resetActionState();
  };

  const openMeetingDetails = (meeting: MissedMeetingRecord) => {
    setSelectedMeeting(meeting);
    setDetailsOpen(true);
    resetActionState();
  };

  const startReschedule = () => {
    if (!selectedMeeting) return;
    setAction('reschedule');
    setRescheduleDate(selectedMeeting.selectedDate ? selectedMeeting.selectedDate.split('T')[0] : '');
    setRescheduleStart(selectedMeeting.startTime || '');
    setRescheduleEnd(selectedMeeting.endTime || '');
  };

  const handleMissedAction = async () => {
    if (!selectedMeeting || !action) return;

    try {
      setActionLoading(true);
      let updatedMeeting: MissedMeetingRecord | null = null;
      let nextFilter: 'pending' | 'completed' | 'all' = statusFilter;

      if (action === 'reschedule') {
        if (!rescheduleDate || !rescheduleStart || !rescheduleEnd) {
          showErrorToast('Please fill in the new date and both time fields.');
          return;
        }

        const response = await api.put(`/admin/missed-meetings/${selectedMeeting._id}/reschedule`, {
          newDate: rescheduleDate,
          newStartTime: rescheduleStart,
          newEndTime: rescheduleEnd,
        });
        updatedMeeting = (response.data.data || null) as MissedMeetingRecord | null;
        nextFilter = 'all';
        showSuccessToast('Meeting rescheduled successfully.');
      }

      if (action === 'cancel') {
        const response = await api.put(`/admin/missed-meetings/${selectedMeeting._id}/cancel`);
        updatedMeeting = (response.data.data?.booking || null) as MissedMeetingRecord | null;
        nextFilter = 'all';
        showSuccessToast('Meeting cancelled. Refund request created.');
      }

      if (action === 'complete') {
        const response = await api.put(`/admin/missed-meetings/${selectedMeeting._id}/complete`);
        updatedMeeting = (response.data.data || null) as MissedMeetingRecord | null;
        nextFilter = 'completed';
        showSuccessToast('Meeting marked as completed.');
      }

      if (updatedMeeting) {
        setSelectedMeeting(updatedMeeting);
      }

      if (nextFilter !== statusFilter) {
        setStatusFilter(nextFilter);
      }

      await fetchMeetings(nextFilter);
      window.setTimeout(() => {
        closeDetails();
      }, 1200);
    } catch (err: any) {
      showErrorToast(err.response?.data?.message || 'Failed to process this meeting action.');
    } finally {
      setActionLoading(false);
    }
  };

  const filteredMeetings = meetings.filter((meeting) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;

    const haystack = [
      meeting.package?.title,
      meeting.user?.name,
      meeting.user?.email,
      meeting.expert?.name,
      meeting.expert?.email,
      meeting.expert?.organizationName,
      meeting.selectedDate,
      meeting.startTime,
      meeting.endTime,
      meeting._id,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(query);
  });

  const isCompletedView = selectedMeeting ? isCompletedMissedRecord(selectedMeeting) : false;

  return (
    <div className="page-shell-wide space-y-6">
      <div className="mb-6 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="w-full overflow-x-auto">
            <div className="flex min-w-max gap-2">
              {([
                { key: 'all', label: 'All', count: counts.all },
                { key: 'pending', label: 'Missed', count: counts.pending },
                { key: 'completed', label: 'Completed', count: counts.completed },
              ] as const).map((option) => (
              <button
                key={option.key}
                onClick={() => setStatusFilter(option.key)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  statusFilter === option.key
                    ? option.key === 'pending'
                      ? 'bg-red-600 text-white'
                      : option.key === 'completed'
                        ? 'bg-green-600 text-white'
                        : 'bg-[#2d5016] text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {option.label} ({option.count})
              </button>
            ))}
            </div>
          </div>

          <div className="relative w-full max-w-md">
            <svg className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by expert, buyer, package, or booking id"
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-[#2d5016]/30"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-600">
          {error}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <p className="px-4 pt-3 text-xs text-gray-500 sm:hidden">Swipe sideways to see all columns.</p>
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          <table className="w-full min-w-[1100px]">
            <thead>
              <tr className="border-b bg-gray-50">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Scheduled</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Package</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Expert</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Booked By</th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-600">Meeting Status</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-gray-600">Amount Paid</th>
                <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-gray-600">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                    Loading meeting records...
                  </td>
                </tr>
              ) : filteredMeetings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                    No {statusFilter === 'all' ? '' : `${statusFilter === 'pending' ? 'missed' : statusFilter} `}meeting records found.
                  </td>
                </tr>
              ) : (
                filteredMeetings.map((meeting) => (
                  <tr key={meeting._id} className="hover:bg-gray-50">
                    <td className="px-4 py-4 text-sm text-gray-700">
                      <p className="font-medium text-gray-800">{formatDate(meeting.selectedDate)}</p>
                      <p className="text-xs text-gray-500">{meeting.startTime} - {meeting.endTime}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-gray-800">{meeting.package?.title || 'Package Deleted'}</p>
                      <p className="text-xs text-gray-500">{meeting.package?.duration ? `${meeting.package.duration} hr package` : 'Package details unavailable'}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-gray-800">{meeting.expert?.name || 'Unknown Expert'}</p>
                      <p className="text-xs text-gray-500">{meeting.expert?.email || 'N/A'}</p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-gray-800">{meeting.user?.name || 'Unknown User'}</p>
                      <p className="text-xs text-gray-500">{meeting.user?.email || 'N/A'}</p>
                    </td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getMeetingStatusClasses(meeting)}`}>
                        {getDisplayMeetingStatus(meeting)}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className="font-semibold text-[#2d5016]">{formatCurrency(meeting.amountPaid)}</span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <button
                        onClick={() => openMeetingDetails(meeting)}
                        className="text-sm font-medium text-[#2d5016] hover:underline"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detailsOpen && selectedMeeting && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-3 sm:p-4" onClick={closeDetails}>
          <div className="flex min-h-full items-start justify-center sm:items-center">
          <div
            className="max-h-[calc(100vh-1.5rem)] w-full max-w-6xl overflow-y-auto rounded-3xl bg-gray-50 shadow-2xl sm:max-h-[calc(100vh-2rem)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex flex-col gap-4 border-b border-gray-200 bg-white px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div>
                <h2 className="text-xl font-bold text-gray-800">Meeting Details</h2>
                <p className="text-sm text-gray-500">
                  {getDisplayMeetingStatus(selectedMeeting)} record | Booking ID: {selectedMeeting._id}
                </p>
              </div>
              <button onClick={closeDetails} className="text-2xl font-bold text-gray-400 transition-colors hover:text-gray-600">
                &times;
              </button>
            </div>

            <div className="space-y-6 p-4 sm:p-6">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <SummaryCard
                  label="Meeting Status"
                  value={getDisplayMeetingStatus(selectedMeeting)}
                  valueClassName={isPendingMissedRecord(selectedMeeting) ? 'text-red-700' : isCompletedView ? 'text-green-700' : 'text-gray-900'}
                />
                <SummaryCard label="Amount Paid" value={formatCurrency(selectedMeeting.amountPaid)} valueClassName="text-[#2d5016]" />
                <SummaryCard label="Consultant Earning" value={formatCurrency(selectedMeeting.consultantEarning)} valueClassName="text-blue-700" />
                <SummaryCard label="Scheduled Slot" value={`${formatDate(selectedMeeting.selectedDate)} | ${selectedMeeting.startTime} - ${selectedMeeting.endTime}`} />
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <SectionCard title="Meeting Record">
                  <DetailItem label="Meeting Date" value={formatDate(selectedMeeting.selectedDate)} />
                  <DetailItem label="Meeting Time" value={`${selectedMeeting.startTime} - ${selectedMeeting.endTime}`} />
                  <DetailItem label="Selected Day" value={typeof selectedMeeting.selectedDay === 'number' ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][selectedMeeting.selectedDay] : 'N/A'} />
                  <DetailItem label="Actual Start" value={formatDateTime(selectedMeeting.meetingStartedAt)} />
                  <DetailItem label="Actual End" value={formatDateTime(selectedMeeting.meetingEndedAt)} />
                  <DetailItem label="Chat Expires" value={formatDateTime(selectedMeeting.chatExpiresAt)} />
                  <DetailItem label="Created At" value={formatDateTime(selectedMeeting.createdAt)} />
                  <DetailItem label="Updated At" value={formatDateTime(selectedMeeting.updatedAt)} />
                </SectionCard>

                <SectionCard title="Package Details">
                  <DetailItem label="Title" value={selectedMeeting.package?.title || 'Package Deleted'} />
                  <DetailItem label="Description" value={selectedMeeting.package?.description || 'N/A'} />
                  <DetailItem label="Price" value={formatCurrency(selectedMeeting.package?.price)} />
                  <DetailItem label="Platform Charge" value={formatCurrency(selectedMeeting.package?.serviceCharge)} />
                  <DetailItem label="Final Price" value={formatCurrency(selectedMeeting.package?.finalPrice)} />
                  <DetailItem label="Duration" value={selectedMeeting.package?.duration ? `${selectedMeeting.package.duration} hour(s)` : 'N/A'} />
                  <DetailItem label="Currency" value={selectedMeeting.package?.currency || 'N/A'} />
                  <DetailItem label="Status" value={selectedMeeting.package?.status || 'N/A'} />
                  <DetailItem label="Expertise" value={selectedMeeting.package?.expertise?.length ? selectedMeeting.package.expertise.join(', ') : 'N/A'} />
                  <DetailItem
                    label="Custom Fields"
                    value={selectedMeeting.package?.customFields?.length ? (
                      <div className="space-y-2">
                        {selectedMeeting.package.customFields.map((field, index) => (
                          <div key={`${field.topic}-${index}`} className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                            <p className="font-medium text-gray-800">{field.topic}</p>
                            <p className="mt-1 text-sm leading-6 text-gray-600">{field.description}</p>
                          </div>
                        ))}
                      </div>
                    ) : 'N/A'}
                  />
                </SectionCard>

                <SectionCard title="Booked By">
                  <DetailItem label="Name" value={selectedMeeting.user?.name || 'N/A'} />
                  <DetailItem label="Email" value={selectedMeeting.user?.email || 'N/A'} />
                  <DetailItem label="Phone" value={selectedMeeting.user?.phone || 'N/A'} />
                  <DetailItem label="Address" value={selectedMeeting.user?.address || 'N/A'} />
                  <DetailItem label="Location" value={formatLocation(selectedMeeting.user)} />
                  <DetailItem label="Roles" value={formatRoles(selectedMeeting.user?.roles)} />
                  <DetailItem label="Delivery Address" value={formatDeliveryAddress(selectedMeeting.user?.deliveryAddress)} />
                </SectionCard>

                <SectionCard title="Consultant">
                  <DetailItem label="Name" value={selectedMeeting.expert?.name || 'N/A'} />
                  <DetailItem label="Organization" value={selectedMeeting.expert?.organizationName || 'N/A'} />
                  <DetailItem label="Email" value={selectedMeeting.expert?.email || 'N/A'} />
                  <DetailItem label="Phone" value={selectedMeeting.expert?.phone || 'N/A'} />
                  <DetailItem label="Location" value={formatLocation(selectedMeeting.expert)} />
                  <DetailItem label="Roles" value={formatRoles(selectedMeeting.expert?.roles)} />
                  <DetailItem label="Expertise" value={selectedMeeting.expert?.expertise?.length ? selectedMeeting.expert.expertise.join(', ') : 'N/A'} />
                </SectionCard>

                <SectionCard title="Zoom Details">
                  <DetailItem label="Meeting ID" value={selectedMeeting.zoomMeetingId || 'N/A'} />
                  <DetailItem label="Password" value={selectedMeeting.zoomPassword || 'N/A'} />
                  <DetailItem
                    label="Join Link"
                    value={selectedMeeting.zoomJoinUrl ? (
                      <a href={selectedMeeting.zoomJoinUrl} target="_blank" rel="noreferrer" className="text-[#2d5016] underline">
                        Join link
                      </a>
                    ) : 'N/A'}
                  />
                  <DetailItem
                    label="Start Link"
                    value={selectedMeeting.zoomStartUrl ? (
                      <a href={selectedMeeting.zoomStartUrl} target="_blank" rel="noreferrer" className="text-[#2d5016] underline">
                        Start link
                      </a>
                    ) : 'N/A'}
                  />
                </SectionCard>

                <SectionCard title="Postpone History">
                  {selectedMeeting.postponeHistory && selectedMeeting.postponeHistory.length > 0 ? (
                    <div className="space-y-3">
                      {selectedMeeting.postponeHistory.map((entry, index) => (
                        <div key={entry._id || `${entry.requestedAt}-${index}`} className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="text-sm font-semibold text-gray-800">{entry.postponedBy} requested a change</p>
                            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${entry.status === 'rejected' ? 'border border-red-200 bg-red-50 text-red-700' : 'border border-gray-200 bg-white text-gray-700'}`}>
                              {entry.status}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-gray-600">
                            Old: {formatDate(entry.oldDate)} | {entry.oldStartTime} - {entry.oldEndTime}
                          </p>
                          <p className="text-sm leading-6 text-gray-600">
                            New: {entry.newDate ? formatDate(entry.newDate) : 'N/A'} | {entry.newStartTime || 'N/A'} - {entry.newEndTime || 'N/A'}
                          </p>
                          <p className="mt-2 text-sm leading-6 text-gray-700">{entry.reason}</p>
                          <p className="mt-1 text-xs text-gray-500">Requested at {formatDateTime(entry.requestedAt)}</p>
                          {entry.rejectionReason && (
                            <p className="mt-1 text-xs text-red-600">Rejection reason: {entry.rejectionReason}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">No postpone history for this meeting.</p>
                  )}
                </SectionCard>
              </div>

              <SectionCard title="Admin Actions">
                <div className="space-y-4">
                  {action === 'reschedule' && !isCompletedView && (
                    <div className="rounded-xl border border-yellow-200 bg-yellow-50 p-4">
                      <p className="text-sm font-semibold text-yellow-800">Choose the new meeting slot</p>
                      <div className="mt-4 grid gap-4 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">New Date</label>
                          <input
                            type="date"
                            value={rescheduleDate}
                            min={new Date().toISOString().split('T')[0]}
                            onChange={(event) => setRescheduleDate(event.target.value)}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">Start Time</label>
                          <input
                            type="time"
                            value={rescheduleStart}
                            onChange={(event) => setRescheduleStart(event.target.value)}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-gray-500">End Time</label>
                          <input
                            type="time"
                            value={rescheduleEnd}
                            onChange={(event) => setRescheduleEnd(event.target.value)}
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-yellow-400"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {action === 'cancel' && !isCompletedView && (
                    <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                      This will cancel the meeting and create a refund request for {formatCurrency(selectedMeeting.amountPaid)}.
                    </div>
                  )}

                  {action === 'complete' && !isCompletedView && (
                    <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                      This will mark the meeting as completed. Use this only if the session was actually held.
                    </div>
                  )}

                  {isCompletedView && (
                    <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                      This meeting was previously missed and has already been marked complete.
                    </div>
                  )}

                  {!action && !isCompletedView ? (
                    <div className="flex flex-col gap-3 md:flex-row">
                      <button
                        onClick={startReschedule}
                        className="flex-1 rounded-lg bg-yellow-500 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-yellow-600"
                      >
                        Reschedule
                      </button>
                      <button
                        onClick={() => {
                          setAction('cancel');
                        }}
                        className="flex-1 rounded-lg bg-red-600 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-red-700"
                      >
                        Cancel and Refund
                      </button>
                      <button
                        onClick={() => {
                          setAction('complete');
                        }}
                        className="flex-1 rounded-lg bg-[#2d5016] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-[#1e3a0f]"
                      >
                        Mark Complete
                      </button>
                    </div>
                  ) : !isCompletedView ? (
                    <div className="flex flex-col gap-3 md:flex-row">
                      <button
                        onClick={resetActionState}
                        disabled={actionLoading}
                        className="flex-1 rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 disabled:opacity-60"
                      >
                        Back
                      </button>
                      <button
                        onClick={handleMissedAction}
                        disabled={actionLoading}
                        className="flex-1 rounded-lg bg-[#2d5016] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-[#1e3a0f] disabled:opacity-60"
                      >
                        {actionLoading ? 'Processing...' : 'Confirm'}
                      </button>
                    </div>
                  ) : null}
                </div>
              </SectionCard>
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminMissedMeetingsPage;
