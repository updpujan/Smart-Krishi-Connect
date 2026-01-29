import React from 'react';
import ProductDetail from '../Marketplace/ProductDetail';

const VendorProductDetail: React.FC = () => {
    return (
        <div className="h-full relative isolate">
            <ProductDetail isVendorView={true} />
        </div>
    );
};

export default VendorProductDetail;
