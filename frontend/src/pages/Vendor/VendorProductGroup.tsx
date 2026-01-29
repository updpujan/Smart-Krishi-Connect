import React from 'react';
import ProductGroup from '../Marketplace/ProductGroup';

const VendorProductGroup: React.FC = () => {
    return (
        <div className="h-full relative isolate">
            <ProductGroup isVendorView={true} />
        </div>
    );
};

export default VendorProductGroup;
