# Enterprise Secure JWT Authentication System (MERN + MySQL)

A production-grade, enterprise-ready authentication system built with **Node.js**, **Express**, **MySQL**, **Sequelize ORM**, and **React**.

---

## 🏗️ Project Directory Structure

```
backend/
├── src/
│   ├── modules/                     # Modular Feature Subsystems
│   │   ├── core/                    # Authentication Orchestration
│   │   │   ├── AuthService.js
│   │   │   └── AuthController.js
│   │   ├── tokens/                  # Token Lifecycle & Signing
│   │   │   ├── AccessTokenService.js
│   │   │   └── RefreshTokenService.js
│   │   ├── sessions/                # Session & Device Tracking
│   │   │   └── SessionService.js
│   │   ├── security/                # Security Controls
│   │   │   ├── PasswordHasher.js
│   │   │   └── AuditLogger.js
│   │   ├── verification/            # Account Recovery & Verification
│   │   │   ├── EmailVerification.js
│   │   │   └── PasswordReset.js
│   │   └── authorization/           # Decoupled Authorization (RBAC/ABAC)
│   │       └── RBAC.js
│   │
│   ├── config/                      # Database Connection & Auto-Creation
│   │   └── database.js
│   ├── models/                      # Sequelize Models
│   │   ├── User.js
│   │   └── RefreshToken.js
│   ├── repositories/                # Data Access Repositories
│   │   ├── user.repository.js
│   │   └── refreshToken.repository.js
│   ├── middleware/                  # HTTP Middleware Pipeline
│   │   ├── auth.middleware.js
│   │   ├── csrf.middleware.js
│   │   ├── validate.middleware.js
│   │   └── error.middleware.js
│   ├── routes/                      # API Route Definitions
│   │   └── auth.routes.js
│   ├── app.js                       # Express Application Setup
│   └── server.js                    # Server Bootstrap & DB Sync
├── package.json
└── SECURITY.md                      # Security Architecture Blueprint
```

---

## 🔒 Key Enterprise Security Features

- **In-Memory Access Tokens**: Short-lived (15 min) access tokens stored strictly in React memory state.
- **HttpOnly Refresh Cookies**: Long-lived (7 days) refresh tokens stored in HttpOnly, SameSite cookies.
- **OAuth 2.0 Token Family ID (`family_id`)**: Single-use token rotation with family revocation on token reuse.
- **30-Day Absolute Session Hard Cap**: Forces re-authentication after 30 days regardless of rotation frequency.
- **ACID Database Transactions**: All token rotations execute within `sequelize.transaction()`.
- **Decoupled Authorization**: Separates `authorization/` (RBAC/ABAC) from core authentication logic.
- **Buffer Length Checked SHA-256 Hashing**: Constant-time token hash comparisons via `crypto.timingSafeEqual`.
- **Key Identification (`kid: "2026-v1"`)**: Prepared for 90-day secret rotation in cloud KMS / AWS Secrets Manager.
- **Structured Audit Logging**: Standardized UTC JSON log format for incident response.

---

## 🚀 Getting Started

### 1. Backend Setup
```bash
cd backend
npm install
npm run dev
```

### 2. Environment Variables (`backend/.env`)
```env
PORT=5000
NODE_ENV=development
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASS=root
DB_NAME=auth_db
ACCESS_TOKEN_SECRET=your_super_secret_access_key
REFRESH_TOKEN_SECRET=your_super_secret_refresh_key
CLIENT_URL=http://localhost:5173
```

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Access the application at `http://localhost:5173`.
