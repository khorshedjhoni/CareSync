# CareSync

CareSync is a healthcare appointment platform connecting patients with verified specialists. This repository is a pnpm monorepo containing the Next.js frontend in `web/` and the Express API in `api/`.

The project is under phased implementation. See `docs/plan.md` for the approved architecture and delivery phases, and `AGENTS.md` plus `docs/requirements.md` for the governing requirements.

## Current phase

Phase 2 adds email/password authentication:

- Patient and Doctor registration only; Admin accounts are provisioned only through the environment-gated seed script.
- Password hashing with bcrypt and JWT sessions stored in an HttpOnly cookie.
- Protected-request account status checks so suspended accounts lose access immediately.
- Same-origin checks on cookie-authenticated and authentication mutations.
- MongoDB-backed atomic fixed-window rate limiting for registration and login.
- Login, registration, logout, and current-user APIs.
- Authentication-aware navbar with a user dropdown and logout notification.

Google OAuth, profile editing, avatar upload, doctor verification, booking, payments, dashboards, and other later-phase features are not part of Phase 2.

## Prerequisites

- Node.js 22
- pnpm 10
- A MongoDB Atlas connection string (transactions are not required in Phase 2)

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

By default, the API listens on `http://localhost:4000`. The web app runs on `http://localhost:3000` unless another port is specified (for example, `pnpm --filter @caresync/web dev -- -p 3100`). Keep `APP_ORIGIN` in `api/.env` equal to the exact web origin you open in the browser; it is used for origin validation. Browser API requests use the same-origin `/api/*` rewrite, which Next.js forwards to `API_URL`.

## Environment variables

### `api/.env` (local) and the API Vercel project

| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | No | Use `production` for production behavior, including `Secure` cookies. |
| `PORT` | No | Local API port, default `4000`. |
| `MONGODB_URI` | Yes | MongoDB Atlas connection string. Keep it server-only. |
| `MONGODB_DB_NAME` | No | Database name, default `caresync`. |
| `APP_ORIGIN` | Yes | Exact web origin, with scheme and optional port, no trailing slash. |
| `JWT_SECRET` | Yes | Random secret of at least 32 bytes. Never commit it. |
| `JWT_EXPIRES_IN` | No | Session lifetime, default `7d`. Accepts integer seconds or values such as `30m`, `12h`, `7d` from 5 minutes to 30 days. |
| `ADMIN_EMAIL` | Seed only | Email address for the Admin seed script. |
| `ADMIN_PASSWORD` | Seed only | Password for the Admin seed script; must meet the password policy. |
| `ADMIN_NAME` | No | Admin display name, default `CareSync Admin`. |

Generate a suitable local JWT secret with:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

### `web/.env` (local) and the Web Vercel project

| Variable | Required | Purpose |
|---|---|---|
| `API_URL` | Yes | Server-only URL of the Express API used by Next.js rewrites and server requests, for example `http://localhost:4000` locally or the API deployment origin in production. |

Do not expose backend secrets through `NEXT_PUBLIC_*` variables.

## Database setup and Admin seeding

Phase 2 creates and uses the `users` and `rateLimits` collections. Indexes are created explicitly and idempotently:

```bash
pnpm db:setup
```

This ensures the unique user email index, sparse unique Google subject index, role/account status index, and the rate-limit TTL index.

Admin accounts cannot be created through public registration. To seed one explicitly, set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally `ADMIN_NAME` in `api/.env` (or the shell environment), then run:

```bash
pnpm seed:admin
```

The script validates the email and password policy, hashes the password, creates an Admin only when the email does not already exist, refuses to promote an existing non-Admin account, and prints no password or hash. Running it again for an existing Admin makes no changes.

**Demonstration Admin credentials (only if you seed these values locally):**

- Email: `admin@caresync.com`
- Password: `Admin@1234`

These are demonstration credentials only. Use a different strong password outside local demonstration use and never commit real credentials.

No demo Doctor or Patient accounts are seeded in Phase 2. Create them through `/register` when you need a local test account.

## Authentication behavior

- Passwords require at least 6 characters, including at least one uppercase and one lowercase letter, and are stored only as bcrypt hashes.
- Registration accepts only `PATIENT` or `DOCTOR`.
- Public profile image URLs at registration may be any valid HTTPS URL with no embedded credentials. The server stores the URL and never fetches it; the browser renders it with `referrerpolicy="no-referrer"`.
- The session JWT is stored in the `caresync_session` cookie with `HttpOnly`, `SameSite=Lax`, `Path=/`, host-only scope, and `Secure` in production. Default lifetime is 7 days.
- Every protected request verifies the token, reloads the current account from MongoDB, and rejects suspended accounts.
- Unsafe authentication requests and unsafe requests carrying the session cookie require an exact `Origin` match with `APP_ORIGIN`.
- Registration is limited to 10 attempts per hour per IP and 5 per hour per email. Login is limited to 30 attempts per 10 minutes per IP and 10 per 10 minutes per email. Counters use atomic MongoDB updates, hashed bucket keys, TTL cleanup, HTTP `429`, and `Retry-After`; no in-memory counters are used.

## Vercel deployment

Deploy from this repository as two separate Vercel projects:

- **Web:** root directory `web/`, framework Next.js. Set `API_URL` to the API deployment origin.
- **API:** root directory `api/`. Set the API environment variables above, with `NODE_ENV=production`, a strong `JWT_SECRET`, and `APP_ORIGIN` equal to the deployed web origin.

Configure secrets in Vercel project settings, never in the repository. After changing environment variables, redeploy the affected project. Run `pnpm db:setup` locally against the production database once before relying on authentication; run `pnpm seed:admin` with production seed variables only when an Admin account is needed.

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm build
```
