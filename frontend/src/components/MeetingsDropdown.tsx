import React, { useState, useEffect, useRef } from 'react';
import api from '../utils/api';
import { Booking } from '../types';

const MeetingsDropdown: React.FC = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [loading, setLoading] = useState(false);
    const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
    const dropdownRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        if (isOpen && bookings.length === 0) {
            fetchBookings();
        }
    }, [isOpen]);

    const fetchBookings = async () => {
        setLoading(true);
        try {
            const response = await api.get('/bookings/my');
            if (response.data.success) {
                setBookings(response.data.data || []);
            }
        } catch (error) {
            console.error('Error fetching bookings:', error);
        } finally {
            setLoading(false);
        }
    };

    const upcomingBookings = bookings.filter(
        b => new Date(b.selectedDate) >= new Date(new Date().toDateString()) && b.status !== 'cancelled'
    );

    return (
        <div className="relative" ref={dropdownRef}>
            {/* Toggle Button */}
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="relative p-2 text-gray-600 hover:text-[#2d5016] transition-colors"
                title="My Meetings"
            >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                {upcomingBookings.length > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                        {upcomingBookings.length}
                    </span>
                )}
            </button>

            {/* Dropdown */}
            {isOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-xl border border-gray-200 z-50 max-h-96 overflow-y-auto">
                    <div className="p-3 border-b border-gray-100">
                        <h3 className="font-semibold text-gray-800">📅 My Meetings</h3>
                    </div>

                    {loading ? (
                        <div className="p-4 text-center text-gray-500">Loading...</div>
                    ) : upcomingBookings.length === 0 ? (
                        <div className="p-4 text-center text-gray-500 text-sm">No upcoming meetings</div>
                    ) : (
                        <div className="divide-y divide-gray-100">
                            {upcomingBookings.map((booking) => (
                                <div
                                    key={booking._id}
                                    className="p-3 hover:bg-gray-50 cursor-pointer transition-colors"
                                    onClick={() => {
                                        setSelectedBooking(booking);
                                        setIsOpen(false);
                                    }}
                                >
                                    <div className="flex justify-between items-start">
                                        <div>
                                            <p className="font-medium text-sm text-gray-800">
                                                {(booking.package as any)?.title || 'Consultation'}
                                            </p>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                with {(booking.expert as any)?.name || 'Expert'}
                                            </p>
                                        </div>
                                        <span className={`text-xs px-2 py-0.5 rounded ${booking.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                                                booking.status === 'completed' ? 'bg-blue-100 text-blue-700' :
                                                    'bg-red-100 text-red-700'
                                            }`}>
                                            {booking.status}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-500">
                                        <span>📆 {new Date(booking.selectedDate).toLocaleDateString()}</span>
                                        <span>⏰ {booking.startTime} - {booking.endTime}</span>
                                    </div>
                                    {booking.zoomJoinUrl && (
                                        <a
                                            href={booking.zoomJoinUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-block mt-1.5 text-xs text-blue-600 hover:underline"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            🔗 Join Zoom Meeting
                                        </a>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Meeting Detail Modal */}
            {selectedBooking && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
                        <h3 className="text-lg font-bold mb-4">📋 Meeting Details</h3>
                        <div className="space-y-2 text-sm">
                            <p><strong>Package:</strong> {(selectedBooking.package as any)?.title || 'N/A'}</p>
                            <p><strong>Expert:</strong> {(selectedBooking.expert as any)?.name || 'N/A'}</p>
                            <p><strong>Date:</strong> {new Date(selectedBooking.selectedDate).toLocaleDateString('en-US', {
                                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
                            })}</p>
                            <p><strong>Time:</strong> {selectedBooking.startTime} - {selectedBooking.endTime}</p>
                            <p><strong>Status:</strong> {selectedBooking.status}</p>
                            {selectedBooking.zoomJoinUrl && (
                                <>
                                    <p><strong>Zoom Link:</strong>{' '}
                                        <a href={selectedBooking.zoomJoinUrl} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline break-all">
                                            Join Meeting
                                        </a>
                                    </p>
                                    {selectedBooking.zoomPassword && (
                                        <p><strong>Password:</strong> {selectedBooking.zoomPassword}</p>
                                    )}
                                </>
                            )}
                        </div>
                        <button
                            onClick={() => setSelectedBooking(null)}
                            className="mt-4 bg-gray-200 text-gray-700 px-4 py-2 rounded hover:bg-gray-300 w-full"
                        >
                            Close
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default MeetingsDropdown;
