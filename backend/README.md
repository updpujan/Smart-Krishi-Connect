# SmartAgriConnect Backend

Backend API for SmartAgriConnect built with Express, TypeScript, and MongoDB.

## Setup

1. Install dependencies:
```bash
pnpm install
```

2. Create `.env` file:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/smartagriconnect
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRE=30d
UPLOAD_PATH=./uploads
FRONTEND_URL=http://localhost:3000
EMAILJS_SERVICE_ID=your_emailjs_service_id
EMAILJS_PUBLIC_KEY=your_emailjs_public_key
EMAILJS_PRIVATE_KEY=your_emailjs_private_key
EMAILJS_VERIFICATION_TEMPLATE_ID=your_verification_template_id
EMAILJS_PASSWORD_RESET_TEMPLATE_ID=your_password_reset_template_id
```

Enable EmailJS API requests for non-browser applications in `EmailJS Dashboard -> Account -> Security` before testing backend emails.

3. Create uploads directory:
```bash
mkdir uploads
```

4. Start development server:
```bash
pnpm dev
```

## Project Structure

- `src/config/` - Configuration files (database, upload)
- `src/controllers/` - Route controllers
- `src/middleware/` - Authentication and authorization middleware
- `src/models/` - MongoDB models
- `src/routes/` - API routes
- `src/utils/` - Utility functions
- `src/server.ts` - Entry point
