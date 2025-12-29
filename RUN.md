# How to Run SmartAgriConnect

## Prerequisites
- Node.js (v18 or higher)
- pnpm (`npm install -g pnpm`)
- MongoDB (running locally or MongoDB Atlas connection string)

## Step 1: Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
pnpm install
```

3. Create `.env` file:
```bash
bash setup-env.sh
```
Or manually create `.env` with:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/smartagriconnect
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRE=30d
UPLOAD_PATH=./uploads
```

4. Create uploads directory:
```bash
mkdir uploads
```

5. Start backend server:
```bash
pnpm dev
```

Backend will run on `http://localhost:5000`

## Step 2: Frontend Setup

Open a **new terminal**:

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
pnpm install
```

3. Start frontend server:
```bash
pnpm dev
```

Frontend will run on `http://localhost:3000`

## Step 3: Access Application

1. Open browser and go to: `http://localhost:3000`
2. Register as a user or admin
3. Start using the platform!

## Important Notes

- Make sure MongoDB is running before starting backend
- Update `JWT_SECRET` in backend `.env` with a secure random string
- Update `MONGODB_URI` if using MongoDB Atlas
- File uploads are stored in `backend/uploads` directory
- Both servers need to run simultaneously (backend + frontend)

## Troubleshooting

- **Port already in use**: Change PORT in backend `.env` or frontend `vite.config.ts`
- **MongoDB connection error**: Check MongoDB is running and MONGODB_URI is correct
- **Module not found**: Run `pnpm install` in both backend and frontend directories

