import axios from 'axios';

const ZOOM_ACCOUNT_ID = process.env.ZOOM_ACCOUNT_ID;
const ZOOM_CLIENT_ID = process.env.ZOOM_CLIENT_ID;
const ZOOM_CLIENT_SECRET = process.env.ZOOM_CLIENT_SECRET;

let cachedToken: { token: string; expiresAt: number } | null = null;

/**
 * Get a Zoom access token using Server-to-Server OAuth (account_credentials grant).
 * Caches the token and refreshes when expired.
 */
export const getZoomAccessToken = async (): Promise<string> => {
    // Return cached token if still valid (with 60s buffer)
    if (cachedToken && Date.now() < cachedToken.expiresAt - 60000) {
        return cachedToken.token;
    }

    if (!ZOOM_ACCOUNT_ID || !ZOOM_CLIENT_ID || !ZOOM_CLIENT_SECRET) {
        throw new Error('Zoom API credentials are not configured. Set ZOOM_ACCOUNT_ID, ZOOM_CLIENT_ID, ZOOM_CLIENT_SECRET in .env');
    }

    const credentials = Buffer.from(`${ZOOM_CLIENT_ID}:${ZOOM_CLIENT_SECRET}`).toString('base64');

    const response = await axios.post(
        'https://zoom.us/oauth/token',
        null,
        {
            params: {
                grant_type: 'account_credentials',
                account_id: ZOOM_ACCOUNT_ID,
            },
            headers: {
                Authorization: `Basic ${credentials}`,
                'Content-Type': 'application/x-www-form-urlencoded',
            },
        }
    );

    cachedToken = {
        token: response.data.access_token,
        expiresAt: Date.now() + response.data.expires_in * 1000,
    };

    return cachedToken.token;
};

export interface ZoomMeetingResult {
    meetingId: string;
    joinUrl: string;
    startUrl: string;
    password: string;
}

/**
 * Create a Zoom meeting.
 * @param topic - Meeting topic/title
 * @param startTime - ISO 8601 date-time string (e.g., "2026-02-15T10:00:00")
 * @param durationMinutes - Duration in minutes
 */
export const createZoomMeeting = async (
    topic: string,
    startTime: string,
    durationMinutes: number
): Promise<ZoomMeetingResult> => {
    const token = await getZoomAccessToken();

    const response = await axios.post(
        'https://api.zoom.us/v2/users/me/meetings',
        {
            topic,
            type: 2, // Scheduled meeting
            start_time: startTime,
            duration: durationMinutes,
            timezone: 'Asia/Kathmandu',
            settings: {
                host_video: true,
                participant_video: true,
                join_before_host: true,
                waiting_room: false,
                auto_recording: 'none',
            },
        },
        {
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            },
        }
    );

    return {
        meetingId: String(response.data.id),
        joinUrl: response.data.join_url,
        startUrl: response.data.start_url,
        password: response.data.password || '',
    };
};
