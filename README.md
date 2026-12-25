# CareSync

CareSync is a healthcare appointment and doctor-management platform for patients, doctors, and administrators. Patients can find verified specialists, book available slots, pay with Stripe test-mode checkout, and manage appointments and consultation documents. Doctors manage verification, availability, queues, attendance, clinical notes, prescriptions, and analytics. Admins review doctor verification, manage users and platform operations, and monitor platform analytics.

## Live deployment

- Web app (Vercel): https://caresync-web-eight.vercel.app
- API (Vercel): https://caresync-api-nine.vercel.app (deployed as a separate Vercel project from the same repository, `api/` root)

> If you redeploy to different Vercel URLs, update `APP_ORIGIN`, `API_URL`, Google OAuth redirect URI, and Stripe webhook URL to match the new origins.

## Technology stack

- **Frontend:** Next.js App Router, React, TypeScript, Tailwind CSS v4, shadcn/ui, lucide-react, Sonner, Motion
- **Backend:** Node.js, Express.js, TypeScript, native MongoDB Node.js driver
- **Database:** MongoDB Atlas
- **Auth:** JWT in HttpOnly cookie + password hashing (bcryptjs), Google OAuth (`google-auth-library`)
- **Payments:** Stripe Checkout (test mode) + Stripe webhook verification
- **AI:** Gemini API (backend-only, configurable model)
- **Uploads/Docs:** ImgBB (profile avatars), MongoDB GridFS (private doctor license documents), pdf-lib (PDF generation)
- **Package manager:** pnpm workspaces

## Core features

- **Public:** landing page, top-rated doctors (real review ratings with minimum-review threshold/Bayesian ranking), departments, testimonials (real/demo-labeled), doctor discovery with filters/sort/pagination, clinics & departments page, doctor profile/availability, contact form/support ticket, About page, AI Health Assistant.
- **Auth:** Patient/Doctor registration, email+password login, Google login (Patient default), logout, secure HttpOnly JWT session, role-based access, suspended-account blocking.
- **Patient:** dashboard (upcoming/past appointments), booking with symptom note, Stripe checkout, payment history/receipt PDF, cancellation of own Pending appointments, review completed visits, download consultation notes/prescriptions.
- **Doctor:** verification application + private license upload (PDF/JPEG/PNG, 4 MB), slot management, queue, attendance, appointment status progression, consultation notes/prescriptions, feedback, analytics.
- **Admin:** doctor application review (approve/reject with feedback), verification badge grant/remove (badge does not affect eligibility), user search/suspend/reactivate/role change (PATIENT↔DOCTOR only), bookings/payments/tickets/taxonomy/audit logs, analytics.
- **Safety/integrity:** server-side validation/authorization/ownership checks, MongoDB atomic booking reservation (no double-booking), Stripe webhook signature + server-side verification, rate limiting (MongoDB-backed), private document access control, no browser secrets.

## API notes

- Doctor search (`GET /api/doctors`) uses server-side pagination with MongoDB `$skip` and `$limit` operators in the aggregation pipeline (the pipeline equivalent of `.skip()` and `.limit()`), after filtering and sorting.

## Repository structure

```text
.
├── api/                    # Express + TypeScript API (Vercel root: api/)
│   ├── src/
│   │   ├── config/         # env/config
│   │   ├── db/             # Mongo client, indexes, transactions
│   │   ├── lib/            # shared helpers (auth, errors, ids, regex, etc.)
│   │   ├── middleware/     # auth, role, origin, error handling
│   │   ├── modules/        # feature modules (routes/controllers/services/repositories)
│   │   └── scripts/        # db setup, admin seed, demo seed/cleanup
│   ├── .env.example
│   └── vercel.json
├── web/                    # Next.js App Router frontend (Vercel root: web/)
│   ├── app/                # routes/pages
│   ├── components/         # UI and feature components
│   ├── lib/                # API/auth/types helpers
│   ├── .env.example
│   └── next.config.ts      # /api/* rewrite proxy to API
├── docs/                   # plan/requirements
├── AGENTS.md
├── package.json
└── pnpm-workspace.yaml
```

## Local setup

### Prerequisites

- Node.js 22+
- pnpm 10+
- MongoDB Atlas (or MongoDB connection string)
- Stripe test account (for payments)
- Google OAuth Web client (for Google login)
- Gemini API key (for AI assistant)
- ImgBB API key (for avatar uploads)

### Install

```bash
pnpm install
```

### Configure environment

Create `api/.env` from `api/.env.example` and `web/.env` from `web/.env.example`.

Minimum local values:

- `api/.env`: `MONGODB_URI`, `MONGODB_DB_NAME`, `APP_ORIGIN=http://localhost:3100`, `JWT_SECRET`, `API_URL`-related frontend value in web.
- `web/.env`: `API_URL=http://localhost:4000`

### Initialize database

```bash
pnpm --filter @caresync/api db:setup
```

### Seed admin (explicit, optional)

Set `ADMIN_EMAIL`, `ADMIN_PASSWORD` (and optional `ADMIN_NAME`) in `api/.env`, then:

```bash
pnpm --filter @caresync/api seed:admin
```

### Run locally

Run in separate terminals:

```bash
pnpm dev:api
pnpm dev:web
```

- Web: http://localhost:3100
- API: http://localhost:4000

The browser uses same-origin `/api/*`; Next.js rewrites/proxies to `API_URL`.

## Environment variables

### API (`api/.env` / Vercel API project)

| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | No | `development`/`production` |
| `PORT` | No | Local API port (default 4000) |
| `MONGODB_URI` | Yes | MongoDB connection string |
| `MONGODB_DB_NAME` | No | DB name (default `caresync`) |
| `APP_ORIGIN` | Yes | Exact web origin (e.g. `http://localhost:3100`) |
| `JWT_SECRET` | Yes | JWT/cookie secret (strong random value) |
| `JWT_EXPIRES_IN` | No | Session lifetime (default `7d`) |
| `ADMIN_EMAIL` | Seed only | Admin seed email |
| `ADMIN_PASSWORD` | Seed only | Admin seed password |
| `ADMIN_NAME` | No | Admin seed display name |
| `GOOGLE_CLIENT_ID` | For Google login | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | For Google login | Google OAuth client secret |
| `GOOGLE_OAUTH_REDIRECT_URI` | For Google login | Web-origin callback: `<APP_ORIGIN>/api/auth/google/callback` |
| `IMGBB_API_KEY` | For avatar upload | ImgBB API key (server-only) |
| `STRIPE_SECRET_KEY` | For payments | Stripe test secret key (server-only) |
| `STRIPE_WEBHOOK_SECRET` | For payments | Stripe webhook signing secret |
| `GEMINI_API_KEY` | For AI assistant | Gemini API key (server-only) |
| `GEMINI_MODEL` | No | Gemini model (default `gemini-3.5-flash-lite`) |
| `PUBLIC_CONTACT_EMAIL` | No | Public contact email shown by `/api/public/config` |
| `PUBLIC_CONTACT_PHONE` | No | Public contact phone |
| `PUBLIC_CONTACT_ADDRESS` | No | Public contact address |
| `PUBLIC_EMERGENCY_PHONE` | No | Public emergency phone |
| `PUBLIC_EMERGENCY_ADDRESS` | No | Public emergency address |
| `PUBLIC_SOCIAL_X_URL` | No | Optional https URL for footer X icon (defaults to `https://x.com` if unset) |
| `PUBLIC_SOCIAL_FACEBOOK_URL` | No | Optional https URL for footer Facebook icon (defaults to `https://facebook.com` if unset) |
| `PUBLIC_SOCIAL_WHATSAPP_URL` | No | Optional https URL for footer WhatsApp icon (defaults to `https://wa.me` if unset) |
| `DEMO_SEED_CONFIRM` | Demo seed only | Must be `true` to run demo seed |
| `DEMO_DOCTOR_PASSWORD` | Demo seed only | Password for seeded demo doctors |
| `DEMO_PATIENT_PASSWORD` | Demo seed only | Password for seeded demo patients |
| `ALLOW_DEMO_SEED_IN_PRODUCTION` | Demo seed only | Required for production demo seed |
| `DEMO_CLEANUP_CONFIRM` | Demo cleanup only | Must be `true` to remove demo data |
| `ALLOW_DEMO_CLEANUP_IN_PRODUCTION` | Demo cleanup only | Required for production demo cleanup |

### Web (`web/.env` / Vercel Web project)

| Variable | Required | Purpose |
|---|---|---|
| `API_URL` | Yes | Server-only API origin for Next.js rewrite/server requests (e.g. `http://localhost:4000` or API Vercel URL) |

Do **not** put backend secrets in `NEXT_PUBLIC_*` variables.

## Deployment (Vercel, two projects, same repo)

1. **API project** (root `api/`)
   - Set API env vars above.
   - Set `APP_ORIGIN=https://caresync-web-eight.vercel.app` (or your web URL).
   - Set `GOOGLE_OAUTH_REDIRECT_URI=https://<web-origin>/api/auth/google/callback`.
   - Configure Stripe webhook endpoint to the API deployment: `https://<api-deployment>/api/webhooks/stripe` (raw body route; not browser proxy).
2. **Web project** (root `web/`)
   - Set `API_URL=https://<api-deployment-origin>`.
3. **Google OAuth**: add web-origin callback URI and JS origins in Google Cloud.
4. **Stripe**: use test mode keys; set webhook secret from Stripe dashboard/CLI.
5. Run `pnpm --filter @caresync/api db:setup` against the target DB before relying on auth/indexes.
6. Redeploy affected project after env changes.

## Demo credentials

**Admin (seeded only when you run the admin seed with these values):**
- Email: `admin@caresync.com`
- Password: `Admin@1234`

These are demonstration credentials only. Do not use them as production credentials.

**Doctor / Patient demo accounts (exist only in databases where the demo seed was run):**

| Role | Email | Suggested first login |
|---|---|---|
| Doctor | `demo.doctor.rahman@caresync.demo` | Yes (doctor) |
| Doctor | `demo.doctor.karim@caresync.demo` | |
| Doctor | `demo.doctor.akter@caresync.demo` | |
| Doctor | `demo.doctor.hossain@caresync.demo` | |
| Doctor | `demo.doctor.sultana@caresync.demo` | |
| Doctor | `demo.doctor.islam@caresync.demo` | |
| Doctor | `demo.doctor.chowdhury@caresync.demo` | |
| Doctor | `demo.doctor.ahmed@caresync.demo` | |
| Patient | `demo.patient.1@caresync.demo` | Yes (patient) |
| Patient | `demo.patient.2@caresync.demo` | |
| Patient | `demo.patient.3@caresync.demo` | |
| Patient | `demo.patient.4@caresync.demo` | |
| Patient | `demo.patient.5@caresync.demo` | |
| Patient | `demo.patient.6@caresync.demo` | |

- **Demo doctor password (all seeded demo doctors):** `DOCTOR-PASSWORD`
- **Demo patient password (all seeded demo patients):** `PATIENT-PASSWORD`
- These passwords are for demonstration accounts only and must not be reused.
- Passwords are not hardcoded in code; the seed reads `DEMO_DOCTOR_PASSWORD` and `DEMO_PATIENT_PASSWORD` from environment variables.

**Create demo accounts (run only against an intended demo database):**

```bash
# in api/.env or shell env (use the demo passwords listed above)
DEMO_SEED_CONFIRM=true
pnpm --filter @caresync/api seed:demo
```

Demo users are clearly labeled in seeded data (`demo: true`) and the UI shows demo labels where applicable.

## Notes for reviewers

- **Stripe test card:** `4242 4242 4242 4242`, any future expiry date, any CVC.
- **Appointment flow:** Pending until paid, then Confirmed → In-Progress → Completed, with Cancelled from Pending.
- **Routes:** The "All Doctors" listing is at `/find-specialists`; payment result pages are under `/payment/*` (`/payment/success`, `/payment/fail`, `/payment/cancel`).
- **Demo data:** Demo data is labelled in both seeded records and the UI.
- **Online consultation:** Online consultation is a booking mode only.

## Important security & demonstration notes

- Do not commit real `.env` files or secrets.
- JWT is stored in an HttpOnly cookie; browser calls use same-origin `/api/*` proxy.
- Stripe webhook uses raw body + signature verification; payment success is confirmed server-side (not by redirect).
- Google OAuth uses state/nonce/PKCE and web-origin callback.
- Doctor license documents are private (GridFS) and access-controlled.
- Demo content (if seeded) is fictional and clearly labeled; no real medical claims, no invented emergency numbers/addresses.
- AI assistant provides general guidance only: no diagnosis, no prescriptions, emergency escalation guidance.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm build
```
