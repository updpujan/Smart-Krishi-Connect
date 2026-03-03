export type EffectiveMeetingStatus = 'upcoming' | 'ongoing' | 'completed' | 'missed' | 'cancelled';

interface MeetingStatusLike {
  selectedDate?: string | Date;
  startTime?: string;
  endTime?: string;
  status?: string;
  meetingStatus?: string;
}

const getMeetingDateOnly = (meeting: MeetingStatusLike) => {
  if (!meeting.selectedDate) return null;

  const meetingDate = new Date(meeting.selectedDate);
  if (Number.isNaN(meetingDate.getTime())) return null;

  meetingDate.setHours(0, 0, 0, 0);
  return meetingDate;
};

const getMeetingEndDate = (meeting: MeetingStatusLike) => {
  if (!meeting.selectedDate || !meeting.endTime) return null;

  const endDate = new Date(meeting.selectedDate);
  if (Number.isNaN(endDate.getTime())) return null;

  const [hours, minutes] = meeting.endTime.split(':').map(Number);
  endDate.setHours(hours || 0, minutes || 0, 0, 0);
  return endDate;
};

export const getEffectiveMeetingStatus = (meeting: MeetingStatusLike): EffectiveMeetingStatus => {
  if (meeting.status === 'cancelled') return 'cancelled';
  if (meeting.meetingStatus === 'ongoing') return 'ongoing';
  if (meeting.meetingStatus === 'completed' || meeting.status === 'completed') return 'completed';
  if (meeting.meetingStatus === 'missed' || meeting.status === 'missed') return 'missed';

  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const meetingDate = getMeetingDateOnly(meeting);
  if (meetingDate && meetingDate < today) return 'missed';

  const meetingEndDate = getMeetingEndDate(meeting);
  if (meetingEndDate && now > meetingEndDate) return 'missed';

  return 'upcoming';
};

export const getEffectiveMeetingStatusLabel = (status: EffectiveMeetingStatus) => {
  switch (status) {
    case 'cancelled':
      return 'Canceled';
    case 'completed':
      return 'Completed';
    case 'ongoing':
      return 'Ongoing';
    case 'missed':
      return 'Missed';
    default:
      return 'Upcoming';
  }
};
