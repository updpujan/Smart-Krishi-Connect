import React from 'react';
import PackageDetail from '../Consultant/PackageDetail';

const ExpertPackageDetail: React.FC = () => {
    return (
        <div className="h-full">
            <PackageDetail isExpertView={true} />
        </div>
    );
};

export default ExpertPackageDetail;
