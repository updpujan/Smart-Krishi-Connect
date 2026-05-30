import React from 'react';
import logo from '../../../logo.png';

const Footer: React.FC = () => {
  return (
    <footer className="bg-[#1a3d0e] text-white py-8 mt-auto">
      <div className="app-frame">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3 mb-8">
          <div>
            <img
              src={logo}
              alt="SmartAgriConnect"
              className="mb-4 block h-14 w-auto max-w-[14rem] object-contain sm:h-16 sm:max-w-[16rem] md:h-20 md:max-w-[18rem]"
            />
            <p className="text-gray-300">Connecting farmers, organizations, and experts for a better agricultural future.</p>
          </div>
          <div>
            <h4 className="mb-4 text-lg font-semibold">Quick Links</h4>
            <ul className="list-none">
              <li className="mb-2"><a href="/marketplace" className="text-gray-300 no-underline hover:text-white transition-colors">Marketplace</a></li>
              <li className="mb-2"><a href="/jobs" className="text-gray-300 no-underline hover:text-white transition-colors">Job Portal</a></li>
              <li className="mb-2"><a href="/consultant" className="text-gray-300 no-underline hover:text-white transition-colors">Consultants</a></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-4 text-lg font-semibold">Contact</h4>
            <p className="text-gray-300 mb-2">Email: updpujan1@gmail.com</p>
            <p className="text-gray-300">Phone: +977 9761797781</p>
          </div>
        </div>
        <div className="text-center pt-4 border-t border-[#2d5016] text-gray-300">
          <p>&copy; 2026 Smart कृषि Connect. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
