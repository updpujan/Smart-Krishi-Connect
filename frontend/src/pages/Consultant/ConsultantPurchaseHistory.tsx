import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { Booking } from '../../types';
import { getEffectiveMeetingStatus, getEffectiveMeetingStatusLabel } from '../../utils/meetingStatus';

const ConsultantPurchaseHistory: React.FC = () => {
    const [bookings, setBookings] = useState<Booking[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchPurchases();
    }, []);

    const fetchPurchases = async () => {
        try {
            const response = await api.get('/bookings/my');
            if (response.data.success) {
                setBookings(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching purchases:', error);
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric', month: 'short', day: 'numeric',
        });
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'upcoming': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case 'ongoing': return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'completed': return 'bg-green-100 text-green-800 border-green-200';
            case 'missed': return 'bg-red-100 text-red-800 border-red-200';
            case 'cancelled': return 'bg-gray-100 text-gray-800 border-gray-300';
            default: return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-600">Loading...</div>;

    return (
        <div className="p-8">
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Purchase History</h1>
            <p className="text-gray-500 mb-6">Your consultation package purchases</p>

            {bookings.length === 0 ? (
                <div className="bg-white rounded-lg shadow-sm border p-8 text-center text-gray-500">
                    No purchases yet. Browse packages to get started.
                </div>
            ) : (
                <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
                    <table className="w-full">
                        <thead className="bg-gray-50 border-b">
                            <tr>
                                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Package</th>
                                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Expert</th>
                                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Meeting Date</th>
                                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Time</th>
                                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Amount Paid</th>
                                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Status</th>
                                <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase">Purchased</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {bookings.map((booking) => (
                                (() => {
                                    const effectiveStatus = getEffectiveMeetingStatus(booking);

                                    return (
                                        <tr key={booking._id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4">
                                                <p className="font-medium text-gray-800">
                                                    {typeof booking.package === 'object' ? booking.package.title : 'Package'}
                                                </p>
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {typeof booking.expert === 'object' ? booking.expert.name : 'Expert'}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {formatDate(booking.selectedDate)}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-600">
                                                {booking.startTime} - {booking.endTime}
                                            </td>
                                            <td className="px-6 py-4 text-sm font-medium text-gray-800">
                                                NRS {booking.amountPaid?.toLocaleString() || 0}
                                            </td>
                                            <td className="px-6 py-4">
                                                <span className={`px-2 py-1 rounded text-xs font-medium border ${getStatusBadge(effectiveStatus)}`}>
                                                    {getEffectiveMeetingStatusLabel(effectiveStatus)}
                                                </span>
                                                {booking.postponeCount > 0 && (
                                                    <span className="ml-1 px-2 py-0.5 rounded text-xs bg-orange-50 text-orange-700 border border-orange-200">
                                                        Postponed ×{booking.postponeCount}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 text-sm text-gray-500">
                                                {formatDate(booking.createdAt)}
                                            </td>
                                        </tr>
                                    );
                                })()
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Summary Cards */}
            {bookings.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
                    <div className="bg-white rounded-lg shadow-sm border p-4">
                        <p className="text-sm text-gray-500">Total Spent</p>
                        <p className="text-2xl font-bold text-[#2d5016]">
                            NRS {bookings.reduce((sum, b) => sum + (b.amountPaid || 0), 0).toLocaleString()}
                        </p>
                    </div>
                    <div className="bg-white rounded-lg shadow-sm border p-4">
                        <p className="text-sm text-gray-500">Total Bookings</p>
                        <p className="text-2xl font-bold text-gray-800">{bookings.length}</p>
                    </div>
                    <div className="bg-white rounded-lg shadow-sm border p-4">
                        <p className="text-sm text-gray-500">Completed Meetings</p>
                        <p className="text-2xl font-bold text-green-600">
                            {bookings.filter(b => getEffectiveMeetingStatus(b) === 'completed').length}
                        </p>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ConsultantPurchaseHistory;
