# SmartAgriConnect

A comprehensive agricultural platform connecting farmers, organizations, and experts for better agricultural practices and business opportunities.

## Features

- **User Authentication**: Separate registration for users and admins with role-based access
- **Role Management**: Users can apply for roles (Farmer, Organization, Expert) with document verification
- **Marketplace**: B2B, B2C, and rental marketplace for agricultural products and machinery
- **Job Portal**: Post and apply for agricultural jobs
- **Expert Consultation**: Connect farmers with agricultural experts
- **Farm Dashboard**: Manage farm records and activities (for farmers)
- **Admin Dashboard**: Manage users, role applications, and platform statistics

## Tech Stack

### Backend
- Node.js with Express
- TypeScript
- MongoDB with Mongoose
- JWT Authentication
- Multer for file uploads

### Frontend
- React with TypeScript
- React Router for navigation
- Axios for API calls
- Vite for build tooling

## Project Structure

```
smartagriconnect/
├── backend/
│   ├── src/
│   │   ├── config/          # Database and upload configuration
│   │   ├── controllers/     # Route controllers
│   │   ├── middleware/       # Authentication and authorization middleware
│   │   ├── models/          # MongoDB models
│   │   ├── routes/          # API routes
│   │   ├── utils/           # Utility functions
│   │   └── server.ts        # Entry point
│   ├── uploads/            # Uploaded files directory
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable components
│   │   ├── context/         # React context (Auth)
│   │   ├── pages/          # Page components
│   │   ├── types/          # TypeScript types
│   │   ├── utils/          # Utility functions
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

## Setup Instructions

### Prerequisites
- Node.js (v18 or higher)
- pnpm (install with `npm install -g pnpm`)
- MongoDB (running locally or MongoDB Atlas connection string)

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
pnpm install
```

3. Create a `.env` file in the backend directory:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/smartagriconnect
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRE=30d
UPLOAD_PATH=./uploads
```

4. Create the uploads directory:
```bash
mkdir uploads
```

5. Start the development server:
```bash
pnpm dev
```

The backend server will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
pnpm install
```

3. Create a `.env` file in the frontend directory (optional):
```env
VITE_API_URL=http://localhost:5000/api
```

4. Start the development server:
```bash
pnpm dev
```

The frontend will run on `http://localhost:3000`

## Usage

### User Registration
1. Navigate to `/register` for user registration
2. Fill in the registration form
3. After successful registration, you'll be redirected to login

### Admin Registration
1. Navigate to `/admin/register` for admin registration
2. Fill in the admin registration form
3. After successful registration, you'll be redirected to login

### Login
1. Navigate to `/login`
2. Enter your email and password
3. Based on your role, you'll be redirected to:
   - Admin → `/admin/dashboard`
   - User → `/` (Home page)

### Applying for Roles
1. Login as a user
2. Navigate to `/profile`
3. Click "Apply for Role"
4. Select the role you want to apply for
5. Fill in additional information
6. Upload required documents
7. Submit the application
8. Admin will review and approve/reject your application

### Marketplace
- Browse products at `/marketplace`
- Filter by category and type (B2B, B2C, Rental)
- View product details
- Purchase products (requires login)

### Job Portal
- Browse jobs at `/jobs`
- Apply for jobs (requires login)
- Create job posts (requires Farmer or Organization role)

### Expert Consultation
- View available experts at `/consultant`
- Request consultation (requires Farmer role)
- Experts can view and manage consultation requests

## API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/admin/register` - Admin registration
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user (Protected)
- `PUT /api/auth/profile` - Update profile (Protected)

### Role Applications
- `POST /api/role-applications` - Apply for role (Protected)
- `GET /api/role-applications/my-applications` - Get user's applications (Protected)
- `GET /api/role-applications` - Get all applications (Admin)
- `PUT /api/role-applications/:id` - Review application (Admin)

### Products
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get single product
- `POST /api/products` - Create product (Protected, Farmer/Organization)
- `PUT /api/products/:id` - Update product (Protected)
- `DELETE /api/products/:id` - Delete product (Protected)

### Jobs
- `GET /api/jobs` - Get all jobs
- `GET /api/jobs/:id` - Get single job
- `POST /api/jobs` - Create job (Protected, Farmer/Organization)
- `POST /api/jobs/:id/apply` - Apply for job (Protected)
- `PUT /api/jobs/:id` - Update job (Protected)
- `DELETE /api/jobs/:id` - Delete job (Protected)

### Consultations
- `GET /api/consultations/experts` - Get available experts
- `GET /api/consultations` - Get consultations (Protected)
- `GET /api/consultations/:id` - Get single consultation (Protected)
- `POST /api/consultations` - Create consultation (Protected, Farmer)
- `PUT /api/consultations/:id` - Update consultation (Protected)

### Admin
- `GET /api/admin/dashboard` - Get dashboard stats (Admin)

## File Uploads

Uploaded documents are stored in the `backend/uploads` directory. Make sure this directory exists and has proper write permissions.

## Environment Variables

### Backend (.env)
- `PORT` - Server port (default: 5000)
- `NODE_ENV` - Environment (development/production)
- `MONGODB_URI` - MongoDB connection string
- `JWT_SECRET` - Secret key for JWT tokens
- `JWT_EXPIRE` - JWT token expiration time
- `UPLOAD_PATH` - Path for uploaded files

### Frontend (.env)
- `VITE_API_URL` - Backend API URL (default: http://localhost:5000/api)

## Development

### Backend
```bash
cd backend
pnpm dev    # Development mode with hot reload
pnpm build  # Build for production
pnpm start  # Start production server
```

### Frontend
```bash
cd frontend
pnpm dev      # Development server
pnpm build    # Build for production
pnpm preview   # Preview production build
```

## Notes

- JWT tokens are stored in localStorage
- File uploads are stored locally in the `backend/uploads` directory
- Role-based access control is implemented throughout the application
- The application uses TypeScript for type safety
- All API responses follow a consistent format with `success` and `data` fields

## License

This project is created for educational purposes.

