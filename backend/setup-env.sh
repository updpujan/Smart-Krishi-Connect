#!/bin/bash

# Create .env file for backend
cat > .env << EOF
# Server Configuration
PORT=5000
NODE_ENV=development

# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/smartagriconnect

# JWT Configuration
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRE=30d

# File Upload Configuration
UPLOAD_PATH=./uploads
EOF

echo ".env file created successfully!"
echo "Please update MONGODB_URI and JWT_SECRET with your actual values."

