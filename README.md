# CareSync

CareSync is a healthcare appointment platform connecting patients with verified specialists. This repository is a pnpm monorepo containing the Next.js frontend in `web/` and the Express API in `api/`.

The project is under phased implementation. See `docs/plan.md` for the approved architecture and delivery phases, and `AGENTS.md` plus `docs/requirements.md` for the governing requirements.

## Current phase

Phase 5 adds doctor verification, private license document storage, and the admin review workflow:

- Doctor verification applications stored on the doctor's user record with revision tracking (`revision` and `submittedRevision`), a status history, rejection feedback, and resubmission after rejection. Approved applications are locked from further edits.
- Only submitted applications that match their latest revision can be approved or rejected. Editing a submitted application makes the submission stale, and admin decisions on stale revisions return `409 Conflict` with a refresh message.
- License documents stored privately in MongoDB GridFS (`licenseDocuments` bucket) with application/owner metadata. Uploads are raw binary requests limited to 4 MB and accepted only for PDF, JPEG, or PNG content that matches the declared type and file signature. Only the owning doctor and authorized Admin reviewers can download documents through authenticated API routes; documents are never exposed as public URLs or uploaded to ImgBB.
- Restricted doctor workspace at `/dashboard/operator` for pending, rejected, and approved doctors: application form, verification status and rejection feedback, submission, and license document upload/download. Pending and rejected doctors cannot access booking, queue, analytics, or patient-data functionality; the reusable `requireEligibleDoctor` guard enforces approved, active, non-suspended doctor eligibility for later operational endpoints.
- Admin workspace at `/dashboard/admin`: submitted-application queue with status filters, application detail review, private document list/download, approve and reject actions (rejection requires 10–500 character feedback), and verification badge grant/remove.
- Verification badges are display metadata managed by Admins and stored separately from application status; granting a badge never makes an ineligible doctor bookable, and removing it never blocks an approved doctor.
- Administrative review decisions and badge changes are audited in the `auditLogs` collection.
- Role-based Dashboard links in the account menu and mobile navigation for Doctors and Admins.

Phase 3 added Google OAuth and profile management on top of Phase 2 email/password authentication:

- Google login through the official `google-auth-library`, with the callback on the web origin through the Next.js `/api/*` proxy.
- OAuth state, nonce, PKCE `S256`, and a short-lived signed HttpOnly flow cookie.
- MongoDB-backed rate limiting on OAuth start and callback.
- Google-created accounts default to `PATIENT`. Google never creates or grants Admin access, and existing password accounts are not automatically linked by email.
- Suspended accounts receive no session.
- Authenticated `/profile` page with whitelisted updates for name, bio, and phone only.
- Avatar upload validated on the backend for JPEG, PNG, or WebP content and a 2 MB limit, uploaded through ImgBB with a server-only API key, and stored as the returned HTTPS URL.
- Google sign-in buttons on `/login` and `/register`, a Profile link in the account menu and mobile navigation, and friendly OAuth error messages.

Phase 2 features remain in place:

- Patient and Doctor registration only; Admin accounts are provisioned only through the environment-gated seed script.
- Password hashing with bcrypt and JWT sessions stored in an HttpOnly cookie.
- Protected-request account status checks so suspended accounts lose access immediately.
- Same-origin checks on cookie-authenticated and authentication mutations.
- MongoDB-backed atomic fixed-window rate limiting for registration and login.
- Login, registration, logout, and current-user APIs.
- Authentication-aware navbar with a user dropdown and logout notification.

Phase 4 adds taxonomy, public configuration, support tickets, and the contact page:

- `departments` and `conditions` collections with public `GET /api/departments` and `GET /api/conditions` reads. The required six departments (Cardiology, Neurology, Pediatrics, Dermatology, Orthopedics, General Medicine) and demo-linked conditions are seeded by `pnpm db:setup`.
- `POST /api/contact` validates the contact form (name, email, subject, message) and stores a support ticket in the `supportTickets` collection. It is rate limited with the MongoDB limiter.
- `GET /api/public/config` returns public contact and emergency contact values from environment configuration. Missing values are reported as not configured; no contact detail is invented.
- `/contact` page with the contact form, published contact channels, and an interactive OpenStreetMap demo map that is clearly labelled as non-real.
- `/about` page with vision, mission, and clearly labelled demonstration content for the advisory team and partner medical centers.
- Navigation and footer links for About and Contact.

Booking, payments, and later-phase dashboards are not part of Phase 5. Patient dashboard links are intentionally not shown until that route exists.

## Prerequisites

- Node.js 22
- pnpm 10
- A MongoDB Atlas connection string (multi-document transactions are not required; the app uses atomic single-document operations)
- A Google Cloud OAuth 2.0 Web application client for Google login
- An ImgBB API key for profile photo uploads

## Local development

```bash
pnpm install
```

Create `api/.env` from `api/.env.example` and `web/.env` from `web/.env.example`, then fill in the values described below.

Run each application in its own terminal:

```bash
pnpm dev:api
pnpm dev:web
```

By default, the API listens on `http://localhost:4000` and the web app runs on `http://localhost:3100`. Keep these local URLs aligned:

- `web/.env`: `API_URL=http://localhost:4000`
- `api/.env`: `APP_ORIGIN=http://localhost:3100`
- `api/.env`: `GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3100/api/auth/google/callback`

Browser API requests use the same-origin `/api/*` rewrite, which Next.js forwards to `API_URL`. Google OAuth also runs through this proxy so the OAuth flow cookie and CareSync session cookie are set on the web origin.

## Environment variables

### `api/.env` (local) and the API Vercel project

| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | No | Use `production` for production behavior, including `Secure` cookies and HTTPS OAuth redirect validation. |
| `PORT` | No | Local API port, default `4000`. |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string. Keep it server-only. |
| `MONGODB_DB_NAME` | No | Database name, default `caresync`. |
| `APP_ORIGIN` | Yes | Exact web origin, with scheme and optional port, no trailing slash. Local: `http://localhost:3100`. Production: `https://caresync-web-eight.vercel.app`. |
| `JWT_SECRET` | Yes | Random secret of at least 32 bytes. Also signs the Google OAuth flow cookie. Never commit it. |
| `JWT_EXPIRES_IN` | No | Session lifetime, default `7d`. Accepts integer seconds or values such as `30m`, `12h`, `7d` from 5 minutes to 30 days. |
| `GOOGLE_CLIENT_ID` | Yes for Google login | OAuth 2.0 Web client ID from Google Cloud. |
| `GOOGLE_CLIENT_SECRET` | Yes for Google login | OAuth 2.0 Web client secret from Google Cloud. Keep it server-only. |
| `GOOGLE_OAUTH_REDIRECT_URI` | Yes for Google login | Exact web-origin callback URL. Local: `http://localhost:3100/api/auth/google/callback`. Production: `https://caresync-web-eight.vercel.app/api/auth/google/callback`. Must use the same origin as `APP_ORIGIN`, use HTTPS in production, and end with `/api/auth/google/callback`. |
| `IMGBB_API_KEY` | Yes for avatar uploads | Server-only ImgBB API key used to upload validated profile photos. |
| `PUBLIC_CONTACT_EMAIL` | No | Public support contact email returned by `GET /api/public/config`. Leave empty to show "Not configured". |
| `PUBLIC_CONTACT_PHONE` | No | Public support contact phone returned by `GET /api/public/config`. |
| `PUBLIC_CONTACT_ADDRESS` | No | Public support contact address returned by `GET /api/public/config`. |
| `PUBLIC_EMERGENCY_PHONE` | No | Public emergency contact phone returned by `GET /api/public/config`. |
| `PUBLIC_EMERGENCY_ADDRESS` | No | Public emergency contact address returned by `GET /api/public/config`. |
| `ADMIN_EMAIL` | Seed only | Email address for the Admin seed script. |
| `ADMIN_PASSWORD` | Seed only | Password for the Admin seed script; must meet the password policy. |
| `ADMIN_NAME` | No | Admin display name, default `CareSync Admin`. |

Generate a suitable local JWT secret with:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

If Google OAuth variables are missing or invalid, Google login redirects back to `/login?oauthError=oauth_not_configured` and displays a safe message. The rest of the email/password application continues to work. If `IMGBB_API_KEY` is missing, avatar uploads return a safe not-configured error.

### `web/.env` (local) and the Web Vercel project

| Variable | Required | Purpose |
|---|---|---|
| `API_URL` | Yes | Server-only URL of the Express API used by Next.js rewrites and server requests, for example `http://localhost:4000` locally or the API deployment origin in production. |

Do not expose backend secrets through `NEXT_PUBLIC_*` variables. Google OAuth and ImgBB credentials belong only in the API project.

## Google OAuth setup

In Google Cloud Console:

1. Configure the OAuth consent screen. The required scopes are `openid`, `email`, and `profile`; these are basic sign-in scopes and do not require sensitive Gmail or Drive access. While the app is in Testing mode, add the Google accounts you plan to use to the test users list.
2. Create an OAuth client ID of type **Web application**.
3. Add these **Authorized redirect URIs**:
   - `http://localhost:3100/api/auth/google/callback`
   - `https://caresync-web-eight.vercel.app/api/auth/google/callback`
4. Add these **Authorized JavaScript origins** if the console requests them:
   - `http://localhost:3100`
   - `https://caresync-web-eight.vercel.app`
5. Put the client ID and client secret in the API project as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`. Set `GOOGLE_OAUTH_REDIRECT_URI` to the callback URL that matches the environment you are running.

The redirect URI must be the web origin through the Next.js `/api/*` proxy, not the API deployment hostname. The callback is `GET /api/auth/google/callback` on the web origin.

## Google OAuth behavior

- `GET /api/auth/google` starts sign-in. It rate limits per IP (20 starts per 10 minutes), creates state, nonce, and PKCE verifier/challenge, sets a signed HttpOnly flow cookie scoped to `/api/auth/google` for 10 minutes, and redirects to Google.
- `GET /api/auth/google/callback` validates the one-time flow cookie and state, rate limits per IP (30 callbacks per 10 minutes), exchanges the authorization code with the PKCE verifier, and verifies the Google ID token signature, issuer, audience, expiry, nonce, and verified email.
- Successful Google sign-in establishes the normal `caresync_session` HttpOnly JWT cookie and returns the browser to a safe same-site path.
- New Google accounts are created as active `PATIENT` accounts. Google authentication never creates an Admin account and rejects any Admin-only or suspended account.
- If a password account already exists with the same email, Google sign-in does not link to it automatically; the user is directed to sign in with email and password.
- OAuth failures redirect to `/login?oauthError=<code>` with a friendly message. Safe error codes cover cancellation, expired flow, email conflict, suspended account, rate limiting, and configuration or provider failures.

## Profile and avatar behavior

- `GET /api/profile` returns the authenticated user's profile.
- `PATCH /api/profile` accepts only `name`, `bio`, and `phone` partial updates. Unknown fields, including `role`, `accountStatus`, verification fields, permissions, or `profileImageUrl`, are rejected. Bio is limited to 500 characters and phone to 6–15 digits using common phone characters.
- `POST /api/profile/avatar` accepts a JSON body `{ "imageDataUrl": "data:image/png;base64,..." }` up to a 3 MB request limit. The server validates the declared type, actual image signature, and 2 MB decoded size for JPEG, PNG, or WebP only before sending the image to ImgBB with `IMGBB_API_KEY`. The returned HTTPS URL is stored on the user record.
- The `/profile` page shows loading, redirect, error, and success states, a profile photo card, an account overview, and a personal information form. Profile and avatar updates refresh the navbar immediately.
- Profile updates and avatar uploads require authentication, pass same-origin checks, and only modify the authenticated user's own record.

## Doctor verification behavior

- Doctor applicants register as `DOCTOR` and use `/dashboard/operator` to save their application details, upload license documents, and submit for review.
- Application fields: professional name, specialty or department, medical license information, qualifications, relevant experience, optional clinic affiliation and city, and consultation modes (`In-Person` and/or `Online`). All fields are validated and unknown fields are rejected.
- Every save increments `revision`. Submission sets `status` to `Pending`, records `submittedAt`, and sets `submittedRevision` to the current revision. Editing after submission leaves `revision` ahead of `submittedRevision`, so the pending submission is stale until resubmitted.
- Admin decisions require a submitted, pending application whose `revision` equals `submittedRevision`; otherwise the API returns `409 Conflict`. Approved applications are locked from further edits. Rejected applications can be edited and resubmitted, and feedback is shown to the doctor.
- License document upload accepts raw binary bodies with `Content-Type` of `application/pdf`, `image/jpeg`, or `image/png` and an `X-File-Name` header (URI-encoded file name). The request parser enforces a 4 MB limit, and the server validates the actual file signature against the declared type before storing the file in GridFS.
- GridFS metadata and the `licenseDocuments` record collection store `ownerId`, `applicationId`, `documentType`, `name`, `mimeType`, `size`, and `uploadedAt`.
- Document downloads stream the file as an attachment with `Cache-Control: no-store`. Only the owner doctor or an Admin reviewer can access a document; other users receive `403`.
- `requireEligibleDoctor` requires an active, non-suspended `DOCTOR` account with an `Approved` application. It does not consult the verification badge.

## API endpoints added in Phase 5

Doctor routes (`/api/doctor`, `DOCTOR` role required unless noted):

- `GET /api/doctor/application`
- `PUT /api/doctor/application`
- `POST /api/doctor/application/submit`
- `GET /api/doctor/application/documents`
- `POST /api/doctor/application/documents` (raw PDF/JPEG/PNG body, 4 MB max)
- `GET /api/doctor/application/documents/:documentId` (owner doctor or Admin)

Admin routes (`/api/admin`, `ADMIN` role required):

- `GET /api/admin/doctor-applications`
- `GET /api/admin/doctor-applications/:userId`
- `PUT /api/admin/doctor-applications/:userId/approve`
- `PUT /api/admin/doctor-applications/:userId/reject`
- `GET /api/admin/doctor-applications/:userId/documents`
- `GET /api/admin/doctor-applications/:userId/documents/:documentId`
- `PUT /api/admin/users/:userId/verification-badge`

## API endpoints added in Phase 3

- `GET /api/auth/google`
- `GET /api/auth/google/callback`
- `GET /api/profile`
- `PATCH /api/profile`
- `POST /api/profile/avatar`

## Database setup and Admin seeding

Phase 2 created the `users` and `rateLimits` collections. Phase 3 adds optional `bio` and `phone` fields to user documents and uses the existing sparse unique `googleSub` index for Google accounts. No additional collection or index is required in Phase 3. Indexes are created explicitly and idempotently:

```bash
pnpm db:setup
```

This ensures the unique user email and sparse unique Google subject indexes, the role/account status index, the doctor application status/submission index, the rate-limit TTL index, taxonomy and support ticket indexes, the `auditLogs` indexes, and the `licenseDocuments` metadata index (`ownerId`, `uploadedAt`). GridFS bucket collections for `licenseDocuments` are created automatically on the first upload.

Admin accounts cannot be created through public registration or Google login. To seed one explicitly, set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally `ADMIN_NAME` in `api/.env` (or the shell environment), then run:

```bash
pnpm seed:admin
```

The script validates the email and password policy, hashes the password, creates an Admin only when the email does not already exist, refuses to promote an existing non-Admin account, and prints no password or hash. Running it again for an existing Admin makes no changes.

**Demonstration Admin credentials (only if you seed these values locally):**

- Email: `admin@caresync.com`
- Password: `Admin@1234`

These are demonstration credentials only. Use a different strong password outside local demonstration use and never commit real credentials.

No demo Doctor or Patient accounts are seeded. Create them through `/register`, or use Google login to create a Patient account.

## Authentication behavior

- Passwords require at least 6 characters, including at least one uppercase and one lowercase letter, and are stored only as bcrypt hashes.
- Registration accepts only `PATIENT` or `DOCTOR`.
- Public profile image URLs at registration may be any valid HTTPS URL with no embedded credentials. The server stores the URL and never fetches it; the browser renders it with `referrerpolicy="no-referrer"`.
- The session JWT is stored in the `caresync_session` cookie with `HttpOnly`, `SameSite=Lax`, `Path=/`, host-only scope, and `Secure` in production. Default lifetime is 7 days.
- Every protected request verifies the token, reloads the current account from MongoDB, and rejects suspended accounts.
- Unsafe authentication requests, profile mutations, and unsafe requests carrying the session cookie require an exact `Origin` match with `APP_ORIGIN`.
- Registration is limited to 10 attempts per hour per IP and 5 per hour per email. Login is limited to 30 attempts per 10 minutes per IP and 10 per 10 minutes per email. Google OAuth start is limited to 20 per 10 minutes per IP and callback to 30 per 10 minutes per IP. Counters use atomic MongoDB updates, hashed bucket keys, TTL cleanup, HTTP `429`, and `Retry-After`; no in-memory counters are used.

## Vercel deployment

Deploy from this repository as two separate Vercel projects:

- **Web:** root directory `web/`, framework Next.js. Set `API_URL` to the API deployment origin. No Google or ImgBB secrets are needed here.
- **API:** root directory `api/`. Set the API environment variables above, with `NODE_ENV=production`, a strong `JWT_SECRET`, `APP_ORIGIN=https://caresync-web-eight.vercel.app`, and `GOOGLE_OAUTH_REDIRECT_URI=https://caresync-web-eight.vercel.app/api/auth/google/callback`.

Configure secrets in Vercel project settings, never in the repository. After changing environment variables, redeploy the affected project. Ensure the production redirect URI above is listed in the Google OAuth Web client. Run `pnpm db:setup` locally against the production database once before relying on authentication; run `pnpm seed:admin` with production seed variables only when an Admin account is needed.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm build
```
