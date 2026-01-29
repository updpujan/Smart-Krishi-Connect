import React from 'react';
import Marketplace from '../Marketplace/Marketplace';

const VendorMarket: React.FC = () => {
    return (
        <div className="h-full relative isolate">
            <Marketplace isVendorView={true} />
        </div>
    );
};

export default VendorMarket;
