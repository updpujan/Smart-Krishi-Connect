# Quick Setup Guide

## Prerequisites
- Node.js (v18+)
- pnpm (`npm install -g pnpm`)
- MongoDB (local or MongoDB Atlas)

## Step 1: Backend Setup

```bash
cd backend
pnpm install
```

### Create .env file

You can either:
1. Run the setup script: `bash setup-env.sh`
2. Or manually create `.env` file with:

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/smartagriconnect
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRE=30d
UPLOAD_PATH=./uploads
```

### Create uploads directory

```bash
mkdir uploads
```

### Start backend

```bash
pnpm dev
```

Backend runs on `http://localhost:5000`

## Step 2: Frontend Setup

Open a new terminal:

```bash
cd frontend
pnpm install
```

### Create .env file (optional)

```env
VITE_API_URL=http://localhost:5000/api
```

### Start frontend

```bash
pnpm dev
```

Frontend runs on `http://localhost:3000`

## Step 3: Access the Application

1. Open `http://localhost:3000` in your browser
2. Register as a user or admin
3. Start using the platform!

## Important Notes

- Make sure MongoDB is running before starting the backend
- Update `JWT_SECRET` in backend `.env` with a secure random string
- Update `MONGODB_URI` if using MongoDB Atlas or different connection
- File uploads are stored in `backend/uploads` directory

