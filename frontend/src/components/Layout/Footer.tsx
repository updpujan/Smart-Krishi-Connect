import React from 'react';

const Footer: React.FC = () => {
  return (
    <footer className="bg-[#1a3d0e] text-white py-8 mt-auto">
      <div className="max-w-7xl mx-auto px-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div>
            <h3 className="mb-4 text-lg font-semibold">SmartAgriConnect</h3>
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
            <p className="text-gray-300 mb-2">Email: info@smartagriconnect.com</p>
            <p className="text-gray-300">Phone: +977-1-XXXXXXX</p>
          </div>
        </div>
        <div className="text-center pt-4 border-t border-[#2d5016] text-gray-300">
          <p>&copy; 2024 SmartAgriConnect. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

