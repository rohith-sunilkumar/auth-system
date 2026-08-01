# Master Enterprise Security Architecture & Modular Framework (Gold Standard)

Comprehensive, production-ready security documentation and modular feature architecture for the Secure JWT Authentication System (Node.js, Express, MySQL, Sequelize, and React).

---

## 🏗️ 1. Reusable Modular Feature-Based Architecture (`src/modules/`)

To ensure high maintainability, testability, and enterprise reusability, the authentication subsystem is decoupled into dedicated domain feature modules:

```
src/
├── modules/
│   ├── core/                        # Core Authentication Orchestration
│   │     AuthService.js             # High-level auth orchestration
│   │     AuthController.js          # HTTP route handlers
│   │
│   ├── tokens/                      # Dedicated Token Lifecycle Subsystem
│   │     AccessTokenService.js      # Signing & verification of Access Tokens
│   │     RefreshTokenService.js     # Persistence & querying of Refresh Tokens
│   │
│   ├── sessions/                    # Session & Device Management Subsystem
│   │     SessionService.js          # Device session management & global revokes
│   │
│   ├── security/                    # Single Source of Truth Security Subsystem
│   │     security.config.js         # Single Source of Truth for Security Configs
│   │     cors.config.js             # Dynamic CORS options & JSON error handler
│   │     csp.config.js              # Dynamic Content Security Policy builder
│   │     helmet.config.js           # Security HTTP headers suite
│   │     origin.validator.js        # Multi-origin CSRF validation middleware
│   │     PasswordHasher.js          # Bcrypt / Argon2id password hashing abstraction
│   │     AuditLogger.js             # Structured incident logger
│   │
│   ├── verification/                # Account Recovery & Verification
│   │     EmailVerification.js       # Hashed single-use 24h email verification tokens
│   │     PasswordReset.js           # Hashed short-lived 15m password reset tokens
│   │
│   └── authorization/               # Decoupled Authorization Subsystem (RBAC / ABAC)
│         RBAC.js                    # Role-Based Access Control middleware
│
├── config/                          # DB configuration & auto-creation
├── models/                          # User & RefreshToken Sequelize models
├── repositories/                    # Data Access Repositories (pessimistic row locking)
├── middleware/                      # Auth, CSRF, Validator & Error middleware
├── routes/                          # Express API route declarations
├── app.js                           # Express application setup
└── server.js                        # Server entrypoint
```

> [!NOTE]
> **Decoupled Authorization Advantage**: Separating `modules/authorization/` (`RBAC.js`) from `core/` authentication allows dropping in **ABAC**, **Permission Matrices**, **Organization Roles**, or **Multi-Tenant Roles** without modifying underlying authentication logic.

---

## 🔒 2. Dual-Token Storage Strategy

```
       +-------------------+                     +-------------------+
       |   Access Token    |                     |   Refresh Token   |
       +-------------------+                     +-------------------+
       |  Lifetime: 15 min  |                     |   Idle: 7 Days    |
       |  Storage: Memory  |                     |   Absolute: 30 Days|
       |  (NO LocalStorage)|                     |  Storage: Cookie  |
       |  Payload: sub,    |                     |  Path: /api/v1/auth|
       |  userId, email &  |                     |  Payload: sub,    |
       |  role             |                     |  jti & familyId   |
       +-------------------+                     +-------------------+
```

- **Access Token**: Short-lived (15 min). Stored **STRICTLY IN-MEMORY ONLY** (`inMemoryAccessToken` in React State). Never saved in `localStorage` or `sessionStorage` (immune to XSS token theft).
- **Refresh Token**: Long-lived (7 days). Stored in an **HttpOnly, SameSite, Secure Cookie** (`path: "/api/v1/auth"`). Inaccessible to client JavaScript (`document.cookie`).

---

## 🔑 3. Identity Separation & High-Entropy Database Hashing

Every session record in MySQL (`refresh_tokens` table) uses strict identity separation:

1. **`id` (Primary Key UUID)**: Internal primary key used strictly for database relationships.
2. **`jti` (JWT ID UUID v4)**: Public UUID claim generated via `crypto.randomUUID()` used inside the JWT payload.
3. **`family_id` (OAuth 2.0 Family UUID)**: Grouping ID tracking all rotated tokens within a single login session.
4. **`token_hash` (SHA-256)**: Plain refresh tokens are never stored. Only fast SHA-256 hashes are stored in MySQL. Comparisons use constant-time `crypto.timingSafeEqual` with buffer length normalization in [`PasswordHasher.js`](file:///c:/Users/ROHITH/Documents/My%20Projects/Web%20Development/Auth/backend/src/modules/security/PasswordHasher.js).

---

## 🔄 4. Pessimistic DB Row Locking (`SELECT FOR UPDATE`) & Atomic ACID Rotation

To eliminate race conditions during concurrent rotation calls:

```javascript
// 1. Open Atomic ACID Transaction
const transaction = await sequelize.transaction();

try {
  // 2. Fetch RefreshToken record with Pessimistic Row Lock (SELECT ... FOR UPDATE)
  const tokenRecord = await RefreshTokenRepository.findByJtiWithLock(jti, transaction);

  // 3. Perform atomic rotation inside transaction
  await tokenRecord.update({ revoked: true, replaced_by: newJti, last_rotated_at: now }, { transaction });
  await RefreshTokenRepository.create({ ...newTokenData }, { transaction });

  await transaction.commit();
} catch (err) {
  await transaction.rollback();
  throw err;
}
```

### How Pessimistic Locking Eliminates Concurrency Flaws
When two concurrent requests (`Request A` and `Request B`) hit `/refresh` at the exact same millisecond:
1. `Request A` opens a transaction and acquires a MySQL pessimistic row-level lock (`SELECT ... FOR UPDATE`).
2. `Request B` attempts to query `jti` and is **blocked by MySQL** at the database layer until `Request A` completes.
3. `Request A` validates `tokenRecord.revoked === false`, marks `revoked = true`, sets `replaced_by = newJti_1`, inserts `newJti_1`, and **commits**.
4. `Request B` unblocks and reads the updated row (`tokenRecord.revoked === true` and `replaced_by = newJti_1`).
5. `Request B` enters the **Idempotency Grace Period**, verifies token hash signature, and returns the **existing active `newJti_1` token pair** instead of generating a duplicate `newJti_2`!

---

## 🛡️ 5. Strict 3-Point Idempotency Grace Period (10s) & Cookie Safety

If duplicate requests occur within a 10-second grace window (e.g. network retries):
1. **Valid Token Signature**: Presented token hash matches `tokenRecord.token_hash`.
2. **Within Grace Window**: Rotation occurred within `timeSinceRotation <= 10000` (10 seconds).
3. **Not Superseded**: Replacement token (`replaced_by`) is active (`!revoked`).

> [!IMPORTANT]
> **Cookie Preservation Fix**: During an idempotent retry, `AuthService` returns `newRefreshToken: null`, leaving the client's active rotated HttpOnly cookie (`f78277ce...`) untouched instead of overwriting it with an old revoked token!

---

## 🚨 6. Token Reuse Detection & Family Revocation

If a revoked refresh token is presented **after** the 10-second grace window (indicating token theft):
1. Server logs a security incident: `TOKEN_REUSE_DETECTED`.
2. Executes `UPDATE refresh_tokens SET revoked = true WHERE family_id = ?`.
3. Revokes the entire session hierarchy for that specific device (leaving other uncompromised device sessions like Phone or Tablet intact).
4. Rejects the request with HTTP `403 Forbidden`.

---

## 📱 7. Session & Device Management Endpoints

- **Device Tracking**: Logs `user_agent`, `device_name`, `ip_address`, `last_used_at`.
- `GET /api/v1/auth/sessions`: Returns active user sessions with `family_id`, `device_name`, `user_agent`, `ip_address`, `last_used_at`.
- `DELETE /api/v1/auth/sessions/:sessionId`: Revokes a specific session.
- `POST /api/v1/auth/logout-all`: Executes `WHERE user_id = ?` revoking sessions across all devices.
- `POST /api/v1/auth/change-password`: Updates password and automatically revokes all refresh tokens across all devices.

---

## 🌐 8. Single Source of Truth Security Subsystem (`security.config.js`)

All security modules import configuration from [`security.config.js`](file:///c:/Users/ROHITH/Documents/My%20Projects/Web%20Development/Auth/backend/src/modules/security/security.config.js):

1. **Origin Normalization**: Trims slashes, lowercases, filters empty strings via `.filter(Boolean)`, and normalizes using `new URL(url).origin`.
2. **Subdomain Wildcard Support**: Supports `.example.com` syntax to match dynamic multi-tenant SaaS subdomains (e.g., `tenant1.example.com`).
3. **Dynamic CORS (`cors.config.js`)**: Dynamic origin callback `origin(origin, callback)`. Rejections return a clean **403 JSON error**.
4. **Explicit Preflight Handling**: Enforces `app.options('*', cors(corsOptions))` across all Express routes.
5. **CSRF Origin Validator (`origin.validator.js`)**: Verifies `Origin` and `Referer` headers against `allowedOrigins`.
6. **Dynamic CSP (`csp.config.js`)**: Builds Helmet Content Security Policy `connectSrc` dynamically from `allowedOrigins`.
7. **Key Management (`kid: "2026-v1"`)**: Prepared for 90-day secret rotation in AWS Secrets Manager / Vault with emergency key revocation protocols.
8. **Account Soft Lock**: Account locks for 5 minutes after 5 consecutive failed login attempts. Failed login counters automatically reset to `0` upon successful login or after expiration of the 5-minute lock window (`now > lockout_until`).

---

## 📧 9. Email Verification & Password Reset Subsystem Specification

### Email Verification Architecture
- **Token Generation**: High-entropy 256-bit cryptographically secure random token (`crypto.randomBytes(32).toString('hex')`).
- **Hashed Storage**: Plain token transmitted in email verification URL; SHA-256 hash stored in `email_verification_tokens.token_hash`.
- **Expiration**: 24-hour expiration window (`expires_at`).
- **Single-Use Enforcement**: Automatically deleted or marked `used = true` upon successful verification (`is_verified = true`).

### Password Reset Architecture
- **Token Generation**: High-entropy 256-bit cryptographically secure random token (`crypto.randomBytes(32).toString('hex')`).
- **Hashed Storage**: Plain token transmitted in email link; SHA-256 hash stored in `password_reset_tokens.token_hash`.
- **Short Expiration**: 15-minute expiration window (`expires_at`).
- **Single-Use & Invalidation**: Automatically deleted/invalidated upon use.
- **Global Session Cleanup**: Completing a password reset automatically triggers `UPDATE refresh_tokens SET revoked = true WHERE user_id = ?` to force immediate re-authentication across all devices.

---

## 🔑 10. Cryptographic Key Management & Secret Rotation Protocol

### Storage & Security
- **Key Storage**: JWT secrets (`ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`) are injected via environment variables or fetched dynamically from dedicated Cloud Secret Managers (e.g. AWS Secrets Manager, HashiCorp Vault, or Google Secret Manager). Secrets are never committed to version control.
- **Key Identification (`kid`)**: Every signed JWT includes a `{ "kid": "2026-v1" }` header mapping to the active signing key version.

### Scheduled Secret Rotation Policy
1. **Rotation Frequency**: Secrets are rotated quarterly (every 90 days).
2. **Multi-Key Grace Transition**:
   - `JWT_KEYS_MAP = { "2026-v2": CURRENT_SECRET, "2026-v1": PREVIOUS_SECRET }`.
   - Newly issued tokens are signed with the active `CURRENT_SECRET` (`kid: "2026-v2"`).
   - Incoming tokens matching `kid: "2026-v1"` are verified using `PREVIOUS_SECRET`.
3. **Decommissioning**: The old key `2026-v1` is purged from the keys map after maximum token expiration (7 days).

### Emergency Key Revocation Procedure
If a signing secret is suspected to be compromised:
1. **Immediate Revocation**: Deploy new `CURRENT_SECRET` (`kid: "2026-v3"`) and remove the compromised key instantly without grace transition.
2. **Database Session Purge**: Execute `UPDATE refresh_tokens SET revoked = true` to force immediate re-authentication across all active sessions.
3. **Audit Log Dispatch**: Trigger a security incident log (`EMERGENCY_KEY_REVOCATION`).

---

## ⚡ 11. Frontend Axios Interceptor & Proactive Background Auto-Rotation

1. **RFC 7519 `sub` Claims**: Tokens carry standard `sub` (subject), `jti`, `familyId`, `iat`, `exp` claims.
2. **Axios 401 Interceptor (`axios.js`)**: Automatically attaches `Authorization: Bearer <token>`, queues parallel requests during refresh calls, retries queued requests upon success, and redirects to `/login` on refresh failure.
3. **Proactive Background Auto-Rotation (`AuthContext.jsx`)**: A background timer calculates `exp` and automatically rotates the token **5 seconds before expiration** while sitting idle on the dashboard, resetting the UI countdown smoothly without page reloads or logouts!

---

## 📊 12. Vulnerability Mitigation Matrix

| Threat | Risk Level | Defense Mechanism | Implemented In |
|---|---|---|---|
| **Rotation Race Condition**| CRITICAL | Pessimistic DB Row Lock (`SELECT FOR UPDATE`) + Atomic Transaction | [`auth.service.js`](file:///c:/Users/ROHITH/Documents/My%20Projects/Web%20Development/Auth/backend/src/services/auth.service.js) |
| **XSS Token Theft** | HIGH | In-Memory Access Token + HttpOnly Refresh Cookie | [`axios.js`](file:///c:/Users/ROHITH/Documents/My%20Projects/Web%20Development/Auth/frontend/src/api/axios.js) |
| **CSRF** | HIGH | `SameSite` cookies + Multi-Origin validation middleware + Dynamic CSP | [`origin.validator.js`](file:///c:/Users/ROHITH/Documents/My%20Projects/Web%20Development/Auth/backend/src/modules/security/origin.validator.js) |
| **Cross-Origin Hijack** | HIGH | Single Source of Truth (`security.config.js`) + Normalized origins | [`cors.config.js`](file:///c:/Users/ROHITH/Documents/My%20Projects/Web%20Development/Auth/backend/src/modules/security/cors.config.js) |
| **Account Takeover / Reset Theft**| CRITICAL | SHA-256 hashed single-use reset tokens + 15m expiration | [`SECURITY.md`](file:///c:/Users/ROHITH/Documents/My%20Projects/Web%20Development/Auth/backend/SECURITY.md) |
| **Key Compromise** | CRITICAL | Dynamic Secret Manager + Key ID (`kid`) + Emergency Revocation | [`SECURITY.md`](file:///c:/Users/ROHITH/Documents/My%20Projects/Web%20Development/Auth/backend/SECURITY.md) |
