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
```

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

