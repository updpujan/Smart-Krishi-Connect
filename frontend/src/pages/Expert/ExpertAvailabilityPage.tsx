import React from 'react';
import AvailabilityManager from './AvailabilityManager';

const ExpertAvailabilityPage: React.FC = () => {
    return (
        <div className="p-8 max-w-7xl mx-auto">
            <div className="mb-6">
                <h1 className="text-[#2d5016] text-3xl font-bold mb-2">Availability & Meetings</h1>
                <p className="text-gray-600">Manage your availability and view scheduled meetings</p>
            </div>
            <AvailabilityManager />
        </div>
    );
};

export default ExpertAvailabilityPage;
