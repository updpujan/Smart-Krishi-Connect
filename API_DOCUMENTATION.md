# API Documentation - SmartAgriConnect

## Overview

All backend operations and data handling are done through REST API endpoints. The frontend communicates with the backend exclusively through HTTP API calls using Axios. There is **NO direct database access** from the frontend.

## API Base URL

- Development: `http://localhost:5000/api`
- Production: Set via `VITE_API_URL` environment variable

## API Structure

All endpoints follow RESTful conventions:
- `GET` - Retrieve data
- `POST` - Create new resources
- `PUT` - Update existing resources
- `DELETE` - Delete resources

## Authentication

Most endpoints require authentication via JWT token. The token is automatically added to requests via Axios interceptors from `localStorage`.

**Header Format:**
```
Authorization: Bearer <jwt_token>
```

---

## API Endpoints

### 1. Authentication (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/auth/register` | Register new user | No |
| POST | `/api/auth/admin/register` | Register new admin | No |
| POST | `/api/auth/login` | Login user/admin | No |
| GET | `/api/auth/me` | Get current user profile | Yes |
| PUT | `/api/auth/profile` | Update user profile | Yes |

**Request Examples:**

```javascript
// Register User
POST /api/auth/register
Body: {
  name: "John Doe",
  email: "john@example.com",
  password: "password123",
  phone: "1234567890",
  address: "123 Main St"
}

// Login
POST /api/auth/login
Body: {
  email: "john@example.com",
  password: "password123"
}

// Update Profile
PUT /api/auth/profile
Headers: { Authorization: "Bearer <token>" }
Body: {
  name: "John Updated",
  phone: "9876543210"
}
```

---

### 2. Role Applications (`/api/role-applications`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/role-applications` | Apply for a role (farmer/organization/expert) | Yes |
| GET | `/api/role-applications/my-applications` | Get user's role applications | Yes |
| GET | `/api/role-applications` | Get all applications (Admin only) | Yes (Admin) |
| PUT | `/api/role-applications/:id` | Approve/Reject application | Yes (Admin) |

**Request Examples:**

```javascript
// Apply for Role
POST /api/role-applications
Headers: { Authorization: "Bearer <token>" }
Body: FormData {
  role: "farmer",
  additionalInfo: JSON.stringify({ farmSize: "5 acres" }),
  documents: [File, File]
}

// Review Application (Admin)
PUT /api/role-applications/:id
Headers: { Authorization: "Bearer <admin_token>" }
Body: {
  status: "approved" | "rejected",
  rejectionReason: "Optional reason"
}
```

---

### 3. Products (`/api/products`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/products` | Get all products (with filters) | No |
| GET | `/api/products/:id` | Get single product | No |
| POST | `/api/products` | Create product | Yes (Farmer/Organization) |
| PUT | `/api/products/:id` | Update product | Yes (Owner/Admin) |
| DELETE | `/api/products/:id` | Delete product | Yes (Owner/Admin) |

**Query Parameters (GET /api/products):**
- `category`: seeds, fertilizers, pesticides, equipment, machinery, other
- `type`: B2B, B2C, rental
- `search`: Search term for name/description

**Request Examples:**

```javascript
// Get Products with Filters
GET /api/products?category=seeds&type=B2C&search=wheat

// Create Product
POST /api/products
Headers: { Authorization: "Bearer <token>" }
Body: FormData {
  name: "Organic Wheat Seeds",
  description: "High quality organic seeds",
  price: 500,
  category: "seeds",
  type: "B2C",
  quantity: 100,
  unit: "kg",
  images: [File, File]
}
```

---

### 4. Jobs (`/api/jobs`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/jobs` | Get all jobs (with filters) | No |
| GET | `/api/jobs/:id` | Get single job | No |
| POST | `/api/jobs` | Create job posting | Yes (Farmer/Organization) |
| POST | `/api/jobs/:id/apply` | Apply for a job | Yes |
| PUT | `/api/jobs/:id` | Update job | Yes (Owner/Admin) |
| DELETE | `/api/jobs/:id` | Delete job | Yes (Owner/Admin) |

**Query Parameters (GET /api/jobs):**
- `category`: farm-worker, manager, technician, other
- `status`: open, closed, filled
- `search`: Search term for title/description

**Request Examples:**

```javascript
// Get Jobs
GET /api/jobs?category=farm-worker&status=open

// Create Job
POST /api/jobs
Headers: { Authorization: "Bearer <token>" }
Body: {
  title: "Farm Manager",
  description: "Looking for experienced farm manager",
  category: "manager",
  location: { city: "Kathmandu", district: "Kathmandu" },
  salary: { min: 30000, max: 50000, currency: "NPR" },
  requirements: ["5+ years experience", "Degree in Agriculture"]
}

// Apply for Job
POST /api/jobs/:id/apply
Headers: { Authorization: "Bearer <token>" }
```

---

### 5. Consultations (`/api/consultations`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/consultations/experts` | Get all available experts | No |
| GET | `/api/consultations` | Get user's consultations | Yes |
| GET | `/api/consultations/:id` | Get single consultation | Yes |
| POST | `/api/consultations` | Create consultation request | Yes (Farmer) |
| PUT | `/api/consultations/:id` | Update consultation | Yes |

**Request Examples:**

```javascript
// Get Experts
GET /api/consultations/experts

// Create Consultation Request
POST /api/consultations
Headers: { Authorization: "Bearer <token>" }
Body: {
  expertId: "expert_user_id",
  subject: "Crop Disease Management",
  description: "Need advice on treating crop diseases",
  scheduledAt: "2024-12-25T10:00:00Z"
}
```

---

### 6. Admin (`/api/admin`)

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/api/admin/dashboard` | Get dashboard statistics | Yes (Admin) |

**Response Example:**

```json
{
  "success": true,
  "data": {
    "users": {
      "total": 150,
      "admins": 5,
      "farmers": 80,
      "organizations": 30,
      "experts": 35
    },
    "applications": {
      "pending": 12
    },
    "marketplace": {
      "products": 250
    },
    "jobs": {
      "total": 45
    }
  }
}
```

---

## Response Format

All API responses follow a consistent format:

**Success Response:**
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... }
}
```

**Error Response:**
```json
{
  "success": false,
  "message": "Error message here"
}
```

---

## Frontend API Integration

### Axios Configuration

The frontend uses a centralized Axios instance (`frontend/src/utils/api.ts`):

```typescript
import api from '../utils/api';

// All API calls use this instance
api.get('/products')
api.post('/auth/login', data)
api.put('/auth/profile', data)
```

### Automatic Features

1. **JWT Token Injection**: Automatically adds `Authorization: Bearer <token>` header
2. **Token Expiration Handling**: Automatically redirects to login on 401 errors
3. **Base URL Configuration**: Uses environment variable or defaults to `http://localhost:5000/api`

### Example Usage in Components

```typescript
// Fetching data
const fetchProducts = async () => {
  const response = await api.get('/products');
  if (response.data.success) {
    setProducts(response.data.data);
  }
};

// Creating data
const createProduct = async (formData) => {
  const response = await api.post('/products', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
  if (response.data.success) {
    // Handle success
  }
};
```

---

## Data Flow

```
Frontend Component
    ↓
Axios API Call (api.get/post/put/delete)
    ↓
HTTP Request with JWT Token
    ↓
Backend Express Route (/api/*)
    ↓
Middleware (Authentication/Authorization)
    ↓
Controller Function
    ↓
MongoDB Database (via Mongoose)
    ↓
Response sent back to Frontend
```

---

## Security Features

1. **JWT Authentication**: All protected routes require valid JWT token
2. **Role-Based Access Control**: Endpoints check user roles before allowing operations
3. **Input Validation**: Express validators and Mongoose schemas validate data
4. **CORS**: Configured to allow frontend origin only
5. **Password Hashing**: Bcrypt used for password storage
6. **File Upload Security**: Multer configured with file type and size limits

---

## Error Handling

### HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request (validation errors)
- `401` - Unauthorized (missing/invalid token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `500` - Internal Server Error

### Frontend Error Handling

```typescript
try {
  const response = await api.post('/endpoint', data);
  if (response.data.success) {
    // Handle success
  }
} catch (error: any) {
  // Handle error
  const message = error.response?.data?.message || 'An error occurred';
  setError(message);
}
```

---

## Testing API Endpoints

You can test API endpoints using:

1. **Postman/Insomnia**: Import the endpoints and test
2. **cURL**: Command-line testing
3. **Browser**: For GET requests
4. **Frontend**: Through the application UI

### Example cURL Commands

```bash
# Health Check
curl http://localhost:5000/api/health

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'

# Get Products (with token)
curl http://localhost:5000/api/products \
  -H "Authorization: Bearer <your_token>"
```

---

## Summary

✅ **All backend operations are API-based**
✅ **All data handling goes through REST API endpoints**
✅ **No direct database access from frontend**
✅ **Consistent API response format**
✅ **Proper authentication and authorization**
✅ **RESTful API design**
✅ **Centralized API client (Axios) in frontend**

The entire application follows a clean separation between frontend and backend, with all communication happening through well-defined API endpoints.

