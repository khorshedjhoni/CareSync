# CareSync Implementation Plan

This plan is governed by `AGENTS.md` and the approved changes in `docs/requirements.md`. It records the approved architecture, decisions, and phased delivery approach. It does not replace those requirement documents.

## 1. Project understanding and confirmed architecture

CareSync is a role-based healthcare appointment platform connecting patients with approved doctors. Patients discover doctors, book slots, pay through Stripe test mode, manage appointments, download authorized clinical documents, review completed visits, and use a safety-constrained AI assistant. Doctors manage verification, availability, queues, attendance, consultations, prescriptions, feedback, and analytics. Admins manage verification, badges, users, taxonomy, bookings, transactions, support tickets, analytics, and audits.

- One pnpm monorepo with independently deployable Next.js (`web/`) and Express (`api/`) Vercel projects.
- Next.js App Router, React, TypeScript, Tailwind CSS v4, shadcn/ui, Lucide, Sonner, and selective Motion.
- Node.js, Express, TypeScript, native MongoDB Node.js driver, MongoDB Atlas, JWT authentication, password hashing, Google OAuth, Stripe test mode, Gemini, ImgBB, GridFS, and `pdf-lib`.
- Browsers use same-origin `/api/*`; Next rewrites to the API deployment. Stripe webhooks call Express directly with raw-body signature verification.
- No Mongoose, Better Auth, NextAuth, Redux/Zustand, TanStack Query, form/validation libraries, test frameworks, or additional PDF libraries.
- No automated test files or test frameworks. Verification uses manual checks, temporary commands, Stripe CLI, and database inspection.
- No commits, pushes, or deployments are performed without explicit approval.

## 2. Repository and workspace structure

```text
/
  AGENTS.md
  docs/
    requirements.md
    plan.md
  package.json
  pnpm-workspace.yaml
  .gitignore
  web/                  Next.js application
    app/                routes, layouts, loading/error states
    components/         shared UI, layout, feature components
    lib/                typed fetch utilities and server API client
    public/
  api/                  Express application
    api/                Vercel serverless entry
    src/
      config/           validated environment and constants
      db/               Mongo client, indexes, GridFS
      middleware/       auth, origin, errors, validation
      modules/          routes/controllers/services/repositories by feature
      lib/              shared errors, validation, PDF/date helpers
      scripts/          explicit seed/setup scripts
```

Shared code is not coupled through a shared workspace package; `web` consumes typed API contracts and `api` owns backend types.

## 3. Frontend architecture and route breakdown

- App Router with Server Components for initial data where useful and Client Components for forms, filters, dashboards, chat, and dialogs. A server-only API client forwards the session cookie; browser requests use relative `/api/*` only.
- Built-in React state and a small auth context only where needed. No data-fetching or form libraries.
- Public routes: `/`, `/doctors`, `/doctors/[id]`, `/clinics`, `/about`, `/contact`, `/ai-assistant`, `/login`, `/register`, `/payment/success`, `/payment/fail`, `/payment/cancel`.
- Authenticated routes: `/profile`, `/dashboard/patient`, `/dashboard/operator`, `/dashboard/admin`.
- Pending/rejected doctors see only the verification workspace within `/dashboard/operator`. Backend authorization, not navigation, enforces restrictions.
- UI standards: responsive desktop/tablet/mobile, accessible labels/focus, consistent card heights, loading/empty/error/success states, Sonner notifications, shadcn confirmation dialogs. No native `alert`/`confirm`/`prompt`, no Lorem Ipsum, no invented content.

## 4. Backend architecture and module breakdown

Routes â†’ middleware â†’ controllers â†’ services â†’ repositories â†’ MongoDB. Controllers do not query the database; services own business rules; repositories own collections, GridFS, and transactions.

Modules: auth, Google OAuth, users/profile/avatar, departments/conditions, doctors/discovery, verification/documents, slots/schedule, appointments/reservations, payments/reconciliation, reviews, clinical records/PDFs, analytics, contact/tickets, AI assistant, admin, public config, health.

Express raw-body handling is isolated to the Stripe webhook. Centralized error handling returns stable status codes and safe messages without stack traces or internal details in production.

## 5. MongoDB collections and document structures

- `users`: name, normalized unique email, optional password hash, optional unique Google subject, role (`PATIENT|DOCTOR|ADMIN`), account status (`Active|Suspended`), profile (bio, phone, avatar URL), embedded doctor application/practice/badge data, demo flag, timestamps.
- Embedded doctor data: stable application ID, verification status (`Pending|Approved|Rejected`), revision, professional details, department/conditions, license information, qualifications, experience, clinic affiliation, city, modes, submitted/reviewed metadata, rejection feedback, status history, badge grant/revoke metadata. Only submitted applications appear in the Admin review queue.
- `departments`, `conditions`: names, unique slugs, active flags, descriptions, ordering, department references. Six required departments are seeded; taxonomy is managed in the database.
- `slots`: doctor ID, Dhaka date/time labels, UTC start/end, BDT fee in integer minor units, mode (`In-Person|Online`), status (`available|held|booked`), hold/reservation details, timestamps. Clinic is resolved from the current approved doctor profile in outputs; appointments snapshot it.
- `appointments`: patient, doctor, slot, date/time, mode, clinic snapshot, fee/amount/currency, required symptom note, status (`Pending|Confirmed|In-Progress|Completed|Cancelled`), payment status (`Paid|Unpaid` only), active slot key, reservation/hold details, Stripe references, attendance, lifecycle timestamps, cancellation and review flags, demo flag.
- `payments`: appointment/patient/doctor, amount/currency, deterministic idempotency key, attempt lifecycle (`creation_started|created/open|processing|succeeded|expired|failed`), Stripe session and PaymentIntent references, stored create-request parameters, session creation start time, expiry, paid time, sync time, separate `needsManualReview` reconciliation flag, demo flag.
- `rateLimits`: hashed action/key plus fixed window ID, atomic count, expiry TTL.
- `reviews`: appointment (unique), patient, doctor, integer 1â€“5 rating, optional comment, timestamp, demo flag.
- `consultationNotes`, `prescriptions`: appointment (unique), doctor, patient, content/items, timestamps.
- `supportTickets`: name, email, subject, message, status, timestamps.
- `auditLogs`: actor, action, target type/ID, safe metadata, timestamp.
- `webhookEvents`: Stripe event ID for audit/idempotent short-circuit; effects remain independently idempotent.
- `slotLocks` is **not used**. Schedule serialization uses MongoDB transactions and a schedule-version document (see Sections 6 and 11).
- `scheduleVersions`: unique doctor/date key, monotonically incremented version, timestamps. One document per doctor/date.
- GridFS bucket `licenseDocuments`: private doctor license files with owner ID, application ID, document type, MIME, size, SHA-256, sanitized name, demo marker.

## 6. MongoDB indexes and constraints

- Users: unique normalized email; unique sparse Google subject; indexes for role/account status and doctor eligibility fields (verification status, department, city, badge).
- Schedule versions: unique compound index on doctor ID + date.
- Slots: doctor/date/status and doctor/start-time indexes; status/expiry indexes for bounded cleanup.
- Appointments: unique partial index on `activeSlotId` for active states; unique sparse Checkout Session ID and idempotency key references where appropriate; patient/status/start, doctor/status/start, payment status, attendance, and hold-expiry indexes.
- Payments: appointment, unique Checkout Session ID sparse, unique idempotency key, unique PaymentIntent sparse, review-flag index.
- Reviews: unique appointment index; doctor/rating indexes.
- Clinical documents: unique appointment index.
- Support tickets: status/created and created indexes.
- Audit logs: target/created and actor/created indexes.
- Webhook events: unique event ID.
- Rate limits: `_id` bucket key with TTL index on expiry.
- GridFS files: application ID and owner indexes.
- Index creation is explicit/idempotent in setup scripts and verified; production does not rely on transactions without confirming deployment support.

## 7. Complete API endpoint inventory

Public: `GET /api/health`; `/api/public/config`, `/api/public/stats`; `/api/departments`, `/api/conditions`; `GET /api/doctors`, `/api/doctors/top-rated`, `/api/doctors/:id`, `/api/doctors/:id/slots`, `/api/doctors/:id/reviews`; `GET /api/clinics`; `POST /api/contact`; `POST /api/ai/chat`.

Auth/profile: `POST /api/auth/register`, `/api/auth/login`, `/api/auth/logout`; `GET /api/auth/me`; `GET /api/auth/google`, `/api/auth/google/callback`; `PATCH /api/profile`; `POST /api/profile/avatar`.

Verification: `GET/PUT /api/doctor/application`; `POST /api/doctor/application/submit`; `GET/POST /api/doctor/application/documents`; `GET /api/doctor/application/documents/:documentId`.

Slots: `GET/POST /api/slots`; `PATCH/DELETE /api/slots/:id`.

Appointments: `POST /api/appointments`; `GET /api/appointments`; `GET /api/appointments/:id`; `POST /api/appointments/:id/cancel`; `POST /api/appointments/:id/start`, `/complete`; `PATCH /api/appointments/:id/attendance`; `GET /api/doctor/queue`.

Payments: `POST /api/payments/checkout`; `GET /api/payments`; `GET /api/payments/:id/receipt`; `GET /api/payments/session/:sessionId`; `POST /api/payments/session/:sessionId/reconcile`; `POST /api/webhooks/stripe` (direct Express, raw body).

Clinical/reviews: `GET/PUT /api/appointments/:id/consultation-note`, `/prescription`; authorized PDF download routes; `POST /api/appointments/:id/review`.

Analytics: `GET /api/analytics/operator`.

Admin: user list/detail, status, role; submitted doctor applications, detail, documents, approve/reject; badge grant/remove; all appointments read-only metadata; payments/transactions; departments and conditions CRUD/deactivation; support tickets/status; analytics; audit logs.

Every protected route verifies JWT, loads current user, checks account status, role, eligibility where relevant, and resource ownership. Browsers never supply trusted user/doctor/patient IDs, roles, amounts, or final payment state.

## 8. Authentication and authorization design

- Registration supports only PATIENT/DOCTOR with name, email, password (minimum 6 chars, uppercase and lowercase), optional profile image URL, and role selection. Admin is provisioned only by explicit environment-driven seed.
- Password hashing with a permitted hashing library (bcrypt-family); passwords never stored or logged.
- JWT in an HttpOnly cookie: `Secure` in production, `SameSite=Lax`, explicit expiry, host-only by default. Token contains subject/session claims; role and current account status are reloaded from the database on each protected request so suspension takes effect immediately.
- Safe identical error responses avoid account enumeration. Unsafe cookie-authenticated requests validate `Origin` against configured application origin. Stripe webhooks are exempt and use signature verification.
- `requireAuth`, `requireRole`, `requireEligibleDoctor`, ownership helpers, and validation middleware are reusable. Authorization is always enforced in the API even when UI hides controls.
- Profile image URL at registration accepts any syntactically valid HTTPS URL. The server never fetches it; the browser renders it with `referrerpolicy="no-referrer"`. Uploaded avatars use ImgBB.

## 9. Google OAuth workflow

- Use the official `google-auth-library` with the application's own JWT/cookie system, not an authentication framework.
- Browser starts and completes OAuth on the web origin (`/api/auth/google...`) through the proxy so the JWT cookie is set on the web host.
- Short-lived signed HttpOnly flow cookie stores state, nonce, PKCE verifier, and safe return path. Callback validates one-time state, exchanges code, verifies ID token signature/issuer/audience/expiry/nonce, and requires verified Google email.
- Google-created accounts always default to PATIENT. Google never creates an Admin and Admin accounts cannot use Google login.
- No automatic linking by email to an existing password account. Existing-email conflicts are rejected safely; users keep their original sign-in method. No Google account can change a role.
- OAuth start/callback is rate limited using the MongoDB limiter. Suspended accounts receive no session.

## 10. Doctor verification workflow

- Doctor registers as DOCTOR, is initially unsubmitted/unapproved, and can access only profile and verification workspace.
- Doctor creates/saves application details, uploads required license document(s), and explicitly submits. Status is `Pending` with a revision. Doctors may edit/reapply while Pending/Rejected; submissions increment revision.
- Documents go to GridFS after 4 MB and actual file-content checks (PDF/JPEG/PNG). Only applicant and Admin reviewers can stream them.
- Admin reviews submitted applications and documents, then approves or rejects at the revision reviewed. Stale revisions return conflict and refresh. Rejection requires feedback. Decisions are audited.
- Only `Approved` + active + non-suspended DOCTOR is eligible for slots, bookings, queues, clinical work, or analytics. Pending/Rejected doctors are refused normal doctor endpoints.
- Verification badge is separate display metadata with grant/remove audit. It never affects eligibility: removing it does not block an approved doctor and granting it never makes an unapproved/suspended doctor bookable.
- Approved doctors may maintain operational practice fields such as clinic affiliation, city, modes, and conditions without changing credential approval; slots resolve clinic from the profile and appointments snapshot it.

## 11. Slot availability and reservation lifecycle

- Times are validated and displayed in `Asia/Dhaka`; UTC instants are used for comparisons. Slots cannot start in the past; end must follow start.
- **All slot mutations use a MongoDB transaction.** For a doctor/date, find or create one `scheduleVersions` document with a unique doctor/date key. Inside the same transaction/session:
  1. Increment its version conditionally.
  2. Check overlapping active slots for that doctor.
  3. Perform the slot insert/update/delete.
  4. Commit using the same session for every database operation.
- Initial version-document creation and duplicate-key races are handled safely: on duplicate key, retry the whole transaction using the existing document. Transient transaction/write-conflict errors retry the entire transaction from a fresh session with bounded attempts; non-transient errors fail cleanly.
- Every slot mutation path follows this mechanism; none bypasses it. Deployment checks verify Atlas supports transactions before relying on them.
- Edits/deletes are refused while a slot is held or referenced by a non-cancelled appointment. Clinic is resolved from the approved doctor profile, not stored stale on slots; In-Person requires a clinic, Online handles missing clinic explicitly.
- Holds are 31 minutes. Atomic slot claim `available â†’ held` records reservation ID, expiry, and appointment linkage. Unique partial `activeSlotId` on active appointments is the backstop.
- Cleanup runs in bounded idempotent batches on reads/bookings/cancellations. No background timers or in-memory state. A slot is released only when verified unpaid/expired with no successful or uncertain payment outcome.

## 12. Appointment and cancellation lifecycle

- Statuses only: `Pending`, `Confirmed`, `In-Progress`, `Completed`, `Cancelled`.
- Flow: Pending booking â†’ verified payment confirmation â†’ Confirmed â†’ doctor starts In-Progress â†’ doctor completes.
- Doctor progression is atomic, ownership-checked, and cannot skip/reverse. Attendance (`NotMarked|Present|Absent`) is embedded, persisted, ownership-checked, and does not permit invalid status jumps.
- A patient may cancel only their own Pending appointment. Cancellation marks intent, attempts Stripe expiration, verifies session/payment state, then conditionally cancels/releases only if definitively unpaid. Paid/processing/uncertain outcomes are not cancelled or released; verified paid outcomes follow confirmation.
- Expired unpaid Pending appointments cancel with payment remaining Unpaid. No confirmation can occur after Cancelled. Paid appointment cancellation/refunds are not supported.
- Symptom notes are required and visible only to owning patient and assigned doctor. Doctor queues show patient basics, appointment details, symptom notes, and history limited to that doctor's own prior visits with the patient.
- Reviews are only for the owning patient's Completed appointment, one per appointment via unique index.

## 13. Stripe Checkout and webhook design

- Stripe test mode only. Currency is **BDT**; payment work begins by confirming Stripe accepts BDT test mode. If rejected, work pauses and the user is asked. No currency fallback.
- Amounts are integer minor units derived from trusted appointment data; browser amounts are ignored.
- Appointment payment status is only `Paid` or `Unpaid`. Payment-attempt lifecycle and Stripe statuses live separately.
- Before any Stripe create call, persist `sessionCreationStartedAt`, deterministic idempotency key, and all identical request parameters. A missing session ID does not prove no session exists.
- After crash/timeout: if creation never started, normal cleanup may release after expiry. If started, recover with same idempotency key and identical parameters. If outcome is uncertain or key may be past Stripe's 24-hour retention, keep the hold, mark `needsManualReview`, and surface it to Admin. Never release automatically.
- Sessions use card payment and `expires_at` equal to the 31-minute hold timestamp.
- Webhook is direct Express with raw body, signature verification, then server-side Stripe retrieval validating mode, IDs/metadata, amount, currency, and successful state. Duplicate deliveries are idempotent; temporary failures return retryable errors.
- Success/fail/cancel pages display backend-verified state only. Server-side reconciliation is shared by webhook, success checks, cleanup, and cancellation. A redirect never confirms payment.
- No refunds or paid-appointment cancellation.

## 14. Patient, Doctor, and Admin dashboards

- Patient: upcoming/past appointments, statuses, doctor/mode/clinic details, cancellation of Pending, payment history and receipts, symptom notes, completed-visit reviews, consultation/prescription downloads.
- Doctor: verification workspace when unapproved; otherwise slots, queue, progression, attendance, clinical documents, feedback, and analytics. Ownership and eligibility are enforced server-side.
- Admin: review queue/documents, decisions, badges, users/status/roles, all bookings metadata, transactions, tickets, taxonomy, audit logs, analytics. Admin does not receive symptom notes or clinical documents.
- Admin may switch roles only between PATIENT and DOCTOR; never grant ADMIN. Self/last-Admin protections apply to suspension/role changes.

## 15. Profile management and avatar upload

- `/profile` supports name, bio, phone, and avatar. Whitelists reject role, status, permissions, verification, and eligibility fields.
- Avatar upload is validated server-side by image type/signature and size, sent to ImgBB using a server-only key, and stored as the returned HTTPS URL.
- Registration profile URL accepts any valid HTTPS URL and is never fetched by the server. Arbitrary remote images are browser-loaded with no-referrer policy. ImgBB remains the uploaded-avatar provider.
- Logout clears the cookie and shows Sonner feedback.

## 16. AI Health Assistant implementation

- Public `/ai-assistant` chat with bounded history, loading/error/retry states, and permanent non-diagnosis/non-prescription/emergency disclaimer.
- Backend-only Gemini call via server key with timeout, safety system instructions, structured validated output, and local red-flag emergency override.
- No account identity or medical records are sent. Model output never authorizes treatment or creates doctor records.
- Suggested department is validated against active departments; recommended doctors are fetched from actual eligible/bookable database records. Model-invented doctor names/IDs are ignored.
- Public chat and all login/registration/contact/OAuth flows use the MongoDB rate limiter (atomic fixed-window counters keyed by hashes, TTL cleanup, `429`/`Retry-After`, no memory state).

## 17. PDF and private document storage/download design

- License files in GridFS only; max 4 MB each; magic-byte/type verification; never ImgBB or public URLs. Stream only to owning doctor or authorized Admin through authenticated routes with `no-store`, `nosniff`, and attachment disposition.
- Consultation notes and prescriptions are structured Mongo records. Owned doctor can write for In-Progress/Completed appointments; owning patient can access/download only after Completed.
- Payment receipts, consultation notes, and prescriptions are generated on demand using `pdf-lib` after fresh ownership/status checks. No public storage or extra PDF library.

## 18. Analytics, attendance, and review implementation

- Doctor analytics endpoint derives doctor identity from auth and uses MongoDB aggregation for total paid non-cancelled revenue, monthly volume, average rating, and appointment count.
- Admin analytics covers revenue, users, active appointments (`Confirmed`+`In-Progress`), and top specialties.
- **Demo records are included** in doctor analytics, Admin analytics, home-page metrics, and revenue calculations. Every display that includes demo data shows a clearly visible **â€œIncludes demo dataâ€** label; the API reports demo inclusion. This explicitly replaces any earlier exclusion rule.
- Group monthly periods in `Asia/Dhaka`. Revenue excludes unpaid/cancelled appointments; no refunds exist.
- Ratings come from real review documents; Top-Rated uses a minimum-review threshold and Bayesian score to avoid misleading low-volume rankings and displays review counts. Demo reviews are labelled.
- Attendance embedded and audited through ownership-protected updates.
- Reviews require Completed ownership, one per appointment, integer 1â€“5, optional comment.

## 19. Environment variables and local development

Backend: `MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `APP_ORIGIN`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CURRENCY=BDT`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `IMGBB_API_KEY`, public contact/map configuration, and seed-only admin variables. Environment examples contain placeholders only.

Frontend: server-only `API_URL` for rewrite/server requests. No backend secrets and no `NEXT_PUBLIC_*` private values. Local dev runs web on 3000 and API on 4000; Stripe CLI targets the direct API webhook; Google redirect targets the web-origin proxy callback. Seeding is explicit and environment-gated.

## 20. Vercel deployment architecture

- Two Vercel projects from one repository: root `web/` and root `api/`.
- Next rewrite proxies `/api/*` to the API deployment and preserves request/response cookies. Server Components use server-only API URL and forward cookies. Stripe webhook calls API host directly.
- OAuth callback uses web origin proxy. Cookies are host-only, HttpOnly, Lax, Secure in production.
- Serverless-compatible Mongo client caching, indexes, bounded queries/cleanup, provider timeouts, and no local disk/background processes/in-memory locks. Verify deployed health, proxy, cookie, OAuth, raw webhook, and upload behavior.

## 21. Implementation phases and dependencies

Every phase ends with both Vercel apps building and its listed checks run on the deployed pair, except that commits/pushes/deployments require explicit user approval. Verification is manual/temporary-command only; no test files.

### Phase 1 â€” Workspace, design system, shell, initial home, first deployment
Dependencies: none.
Deliverables: pnpm monorepo, tooling, Git init, env examples, Vercel config, design tokens, shadcn setup, responsive accessible header/footer, initial real-copy home with selective Motion, API foundation, pooled Mongo connection, health/readiness, safe error envelope, proxy wiring, no dead links.
Planned commits (4): workspace scaffold; API/DB/health/error foundation; design system/shell/home; Vercel/proxy configuration.
Verification: both builds/deploys, health/DB status, responsive nav/footer, focus/accessibility, no secrets or fabricated content.

### Phase 2 â€” Email/password authentication, navigation auth, rate limiting
Dependencies: Phase 1.
Deliverables: users/indexes, validation, password hashing, JWT cookie, origin checks, current-account status; patient/doctor registration only; explicit Admin seed script; any-HTTPS non-fetched registration image; Mongo atomic fixed-window limiter with TTL/hash/429; login/register/logout/me; auth-aware navbar/dropdown; logout toast.
Planned commits (4): user/repository/security primitives; auth APIs/middleware/status; DB rate limiter; auth pages/navbar.
Verification: deployed auth, refresh persistence, role restrictions, arbitrary HTTPS image no server fetch, suspended rejection, rate limits, no public Admin registration.

### Phase 3 â€” Google OAuth and profile
Dependencies: Phase 2.
Deliverables: official Google library, web-origin callback through proxy, state/nonce/PKCE, rate-limited start/callback, default PATIENT, no Admin/no auto-link, `/profile` whitelist, ImgBB avatar upload/validation.
Planned commits (4): OAuth service/callback; Google UI/cookie integration; profile/ImgBB API; profile UI.
Verification: deployed OAuth, no auto-link/Admin, replay rejection, profile ownership/whitelist, invalid image rejection.

### Phase 4 â€” Taxonomy, public config, contact, demo map
Dependencies: Phases 1 and 2 only.
Deliverables: departments/conditions and public reads, six required departments, tickets, contact validation with Mongo rate limiting, public config, interactive OSM demo-coordinate map labelled as non-real, `/contact`, `/about` with labelled demo placeholders and no invented contacts/social links.
Planned commits (4): taxonomy; tickets/rate limit/config; contact page/map; About placeholders/nav expansion.
Verification: deployed form/tickets/429, interactive labelled map, no fake numbers/people/links.

### Phase 5 â€” Doctor verification, GridFS, Admin review, badges
Dependencies: Phases 2 and 4.
Deliverables: verification model/revisions/submit/reapply, eligibility guard, 4 MB content-validated GridFS docs, restricted doctor workspace, Admin review UI/API, audit, badge management separate from eligibility.
Planned commits (4): verification/guard; GridFS; Admin review/audit; workspace/badge.
Verification: deployed workflow, ownership, private document restrictions, revision conflicts, badge independence, pending/rejected denial.

### Phase 6 â€” Slots, transactional schedule consistency, public availability
Dependencies: Phase 5.
Deliverables: slot model/validation, BDT/modes, Dhaka/UTC handling, **MongoDB transactions around one `scheduleVersions` doc per doctor/date**, version increment + overlap check + mutation in one transaction/session, safe initial creation/duplicate-key handling, bounded retries on transient write conflicts, no bypass mutations; slot CRUD, clinic resolution, doctor UI, public availability.
Planned commits (3): slot model/validation/schedule-version service; transactional overlap-safe CRUD; doctor/public UI.
Verification: verify Atlas transaction support first; deployed transactional overlap and concurrent mutation checks, duplicate-key initialization, retry behavior, ownership, clinic consistency, held/booked mutation denial.

### Phase 7 â€” Atomic booking, symptom notes, cleanup
Dependencies: Phase 6.
Deliverables: preflight 409, atomic hold, unique active appointment, required restricted symptom note, 31-minute hold, bounded cleanup for holds with no payment/session creation, booking UI.
Planned commits (3): appointment model/claim; cleanup; booking UI.
Verification: concurrent one-winner/409, duplicate prevention, safe expiry-release only before session creation exists, symptom privacy.

### Phase 8 â€” Stripe BDT Checkout, webhook, reconciliation, payment pages
Dependencies: Phase 7; validate BDT first.
Deliverables: attempt/session model, idempotent creation, `sessionCreationStartedAt` before Stripe, stored identical params, synchronized `expires_at`, card Checkout, raw signed webhook, shared reconciliation, uncertain/missing-session 24h handling/manual review, payment pages, booking checkout UI. Appointment status stays Paid/Unpaid only.
Planned commits (4): payment service/BDT/session start; webhook/reconcile; cleanup/uncertainty; UI/pages.
Verification: deployed Stripe test payment, no redirect confirmation, duplicate/delayed events, uncertain holds never released, old key manual review, raw signature, amounts/currency trusted.

### Phase 9 â€” Patient dashboard, cancellation, payment history, receipts
Dependencies: Phase 8.
Deliverables: patient appointment/payment reads, guarded cancellation, dashboard, payment history, `pdf-lib` receipts.
Planned commits (4): read APIs; cancellation; dashboard; receipts.
Verification: ownership, Pending-only cancel, race safety, paid cancellation refusal, receipt authorization.

### Phase 10 â€” Doctor queue, progression, attendance
Dependencies: Phase 9.
Deliverables: eligible-only queue with own-visit history, strict progression, persisted attendance, UI.
Planned commits (3): queue/history; progression/attendance; UI.
Verification: own appointments only, no skipped transitions, persisted attendance, ineligible doctors denied.

### Phase 11 â€” Clinical notes, prescriptions, downloads, reviews
Dependencies: Phase 10.
Deliverables: note/prescription records, doctor UI, Completed-only patient access, `pdf-lib` downloads, review uniqueness/service, patient review and doctor feedback UI.
Planned commits (4): records/APIs; PDFs/downloads; reviews/service; UI.
Verification: post-completion access only, cross-patient denial, duplicate review prevention, authorized PDFs.

### Phase 12 â€” Analytics and user administration
Dependencies: Phases 5 and 11.
Deliverables: doctor/admin aggregation APIs/UI, demo-included calculations with visible label, user search/suspend/reactivate, PATIENTâ†”DOCTOR only, self/last-Admin safeguards, audit.
Planned commits (4): doctor analytics; admin analytics; user/role/audit services; UI.
Verification: DB reconciliation, same-doctor auth identity, immediate suspension, no Admin grant/last-Admin loss, demo label.
Note: Doctor analytics total count, monthly volume, and revenue use the same rule: Paid, non-cancelled appointments only.

### Phase 13 â€” Admin platform operations
Dependencies: Phases 4, 11, 12.
Deliverables: Admin bookings/payment views without clinical notes, tickets, taxonomy management, audit viewer, complete Admin navigation.
Planned commits (3): booking/payment views; tickets/taxonomy; audit/navigation.
Verification: Admin-only, private notes excluded, taxonomy effects, audited actions.

### Phase 14 â€” AI Health Assistant
Dependencies: Phases 2, 4, 5.
Deliverables: Gemini backend safety service, structured validation/emergency override, DB-backed real doctor cards, Mongo rate limit, chat UI.
Planned commits (3): Gemini/safety; recommendations/rate limit; UI.
Verification: multi-turn/error handling, no diagnosis/prescription, emergency override, only eligible DB doctors, 429s, no key exposure.

### Phase 15 â€” Public home, discovery, clinics, testimonials
Dependencies: Phases 6, 11, 12, 13.
Deliverables: full home (hero/search, labelled Top-Rated with threshold/Bayesian, departments, exact four steps, metrics incl. demo label, testimonial slider), discovery filters/sorts/lowest-open-slot-fee filtering/`.skip().limit()` pagination, clinics/departments, doctor profiles/booking links, final navigation.
Planned commits (4): home; backend discovery; discovery/clinic/profile UI; state/navigation completion.
Verification: correct database filters/pagination, ineligible exclusion, demo/label correctness, no fake stats, no dead routes after refresh.

### Phase 16 â€” Demo dataset, hardening, documentation
Dependencies: all prior phases.
Deliverables: opt-in idempotent clearly labelled demo doctors/patients/slots/appointments/reviews/docs/payments sufficient for Top-Rated/testimonials; demo credentials documented only when seeded; end-to-end security/deployment fixes; complete README.
Planned commits (3): demo seed/labels; integration fixes; README/deployment docs.
Verification: full deployed journey, demo analytics labels, demo source labels, session refresh, immediate suspension, no native dialogs/Lorem/fake content/secrets, no test files.

## 22. Security, concurrency, and deployment risks

- Payment/cancel/webhook races: conditional states, reconciliation flags, idempotency key/parameters, no automatic release of uncertain holds.
- Transaction retries: same-session operations, bounded whole-transaction retries, duplicate-key startup handling, verify Atlas transaction support before Phase 6 acceptance.
- Serverless limits: pooled client, indexes, bounded cleanup, timeouts, raw webhook verification on deployment.
- OAuth host/cookie mismatch: web-origin callback via proxy.
- Upload limits/proxy body caps: 4 MB backend validation and deployed test.
- Rate limiting: atomic DB counters, TTL, hashed keys, no spoofable identity reliance, no in-memory state.
- No unsafe Google linking; Admin accounts isolate from Google.
- Explicit non-scope unless changed: refunds, paid cancellation, email verification, password reset, email notifications, live video. Online is a booking mode only.
- Demo content is always labelled; no invented medical claims or emergency numbers.

## 23. Acceptance checklist

- Registration/login/logout, Google OAuth, refresh persistence, suspension immediate rejection, origin checks, DB rate limits.
- Role/ownership denial across patient/doctor/Admin; pending/rejected doctors restricted; badges do not affect eligibility.
- Transactional overlap prevention and concurrent mutation safety; atomic one-winner booking/409; 31-minute sync.
- Verified webhook confirmation, duplicate/delayed events, uncertain/missing session manual review, no redirect confirmation, Paid/Unpaid-only appointment status.
- Cancellation only Pending by owner; paid/uncertain never released; disease progression only via doctor transitions.
- Queue/history limited to own visits; attendance persisted; reviews unique/completed-only; document/PDF/private GridFS authorization.
- Aggregations match DB; demo included where required and visibly labelled.
- AI safety/real doctor cards/rate limit; contact/map demo labels; no fake numbers, social links, testimonials, metrics, or Lorem.
- Both Vercel apps independently build; proxy/cookies/OAuth/raw webhook/uploads/refresh verified; no unexpected 404/504; README complete.
- At least 32 meaningful commits naturally (planned 3â€“4 per phase across 16 phases, approximately 58 planned); no artificial/empty commits; no test files.

