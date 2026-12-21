
# AGENTS.md — CareSync Healthcare Appointment Platform

## 1. Project Overview

Build **CareSync**, a full-stack healthcare appointment and doctor-management platform.

The platform connects patients with verified doctors and allows patients to:

- Search for doctors and specialists.
- Browse clinics and departments.
- View doctor profiles and availability.
- Book appointments.
- Make payments through Stripe.
- Manage appointments.
- Access consultation notes and prescriptions.
- Submit reviews and feedback.
- Interact with an AI Health Assistant.

Doctors can:

- Manage their profiles and verification applications.
- Manage availability slots.
- View and manage patient queues.
- Mark patient attendance.
- Manage appointments.
- Create prescriptions and consultation notes.
- View analytics and patient feedback.

Administrators can:

- Manage users.
- Review doctor verification applications.
- Grant and remove verification badges.
- Manage departments and categories.
- Manage appointments.
- Review transactions.
- View platform analytics.
- Suspend and reactivate accounts.

The application must be production-oriented, secure, responsive, maintainable, and suitable for deployment on Vercel.

Follow this document and `docs/requirements.md` as the primary project requirements.

Do not silently remove, weaken, or replace required functionality.

---

## 2. Repository and Deployment Architecture

Use **one Git repository (monorepo)** containing both frontend and backend applications.

Required structure:

- `web/` — Next.js frontend.
- `api/` — Express.js backend.
- `docs/` — project documentation.
- Root workspace configuration and shared development scripts.

Use pnpm workspaces.

Deploy the applications as two separate Vercel projects from the same Git repository:

- Frontend Vercel project root directory: `web/`
- Backend Vercel project root directory: `api/`

Do not create separate Git repositories for the frontend and backend.

The frontend and backend must be independently deployable while remaining in the same repository.

### 2.1 Browser-to-API Communication

The browser must communicate with the backend through same-origin `/api/*` routes.

Use a Next.js rewrite or proxy to forward requests to the Express API deployment.

The browser must not directly call the separate backend Vercel hostname.

Requirements:

- Browser requests use `/api/*`.
- Next.js forwards those requests to the configured backend API URL.
- Authentication cookies must be forwarded correctly.
- Server Components and server-side handlers must forward the required authentication cookie when making authenticated API requests.
- The backend must validate requests and enforce authorization independently.
- Stripe webhooks must call the Express backend directly, not through the browser proxy.

Do not expose backend secrets or private environment variables through `NEXT_PUBLIC_*`.

### 2.2 Deployment Independence

The frontend and backend must be independently buildable and deployable.

Changes in one application must not unnecessarily break the other application.

Use appropriate workspace scripts and Vercel project configuration.

Do not assume that the frontend and backend share a filesystem or persistent process in production.

---

## 3. Approved Technology Stack

Use the following stack unless an explicit project requirement requires otherwise.

### 3.1 Frontend

- Next.js App Router.
- React.
- TypeScript.
- Tailwind CSS v4.
- shadcn/ui.
- lucide-react.
- Sonner notifications.
- Motion for selected animations.
- React built-in state management.

Use React `useState`, `useEffect`, and Context only when needed.

Do not introduce unnecessary state-management libraries.

### 3.2 Backend

- Node.js.
- Express.js.
- TypeScript.
- Native MongoDB Node.js driver.
- MongoDB Atlas.
- Controller–Service–Repository architecture.
- JWT authentication.
- Password hashing library.
- Google OAuth authentication library.
- Stripe test mode.
- Gemini API for the AI Health Assistant.
- ImgBB for profile avatar images.
- MongoDB GridFS for doctor license documents.
- pdf-lib for downloadable PDF documents.

### 3.3 Explicitly Prohibited Without Approval

Do not introduce:

- Mongoose.
- Better Auth.
- NextAuth.
- Redux or Zustand.
- TanStack Query.
- React Hook Form.
- Zod or another validation library.
- Vitest, Jest, Supertest, Playwright, Cypress, or other automated testing frameworks.
- Additional PDF libraries.
- Unnecessary abstractions or dependencies.

**Exception:** An appropriate Google OAuth authentication library is explicitly approved and mandatory under Section 25.11.3.

Use native MongoDB operations and manual validation.

JWT and password-hashing libraries are permitted.

Do not interpret approval of one Google OAuth library as approval of an entirely different authentication framework.

---

## 4. Code Organization and Architecture

Keep frontend and backend code separate.

### 4.1 Backend Architecture

Use:

Routes → Middleware → Controllers → Services → Repositories → MongoDB

Responsibilities:

- Routes define API endpoints.
- Middleware handles authentication, authorization, request validation, and other cross-cutting concerns.
- Controllers handle HTTP requests and responses.
- Services implement business rules.
- Repositories handle MongoDB operations.

Do not put database queries directly in controllers.

Do not put business logic directly in route files.

Use clear TypeScript types and consistent error handling.

### 4.2 Frontend Architecture

Use Next.js App Router with:

- Reusable components.
- Route-based pages.
- Clear feature-oriented organization.
- Shared UI components.
- Typed API utilities.
- Appropriate server/client component boundaries.

Avoid unnecessary component fragmentation.

Keep business logic out of presentation components where practical.

### 4.3 Maintainability

Use descriptive names.

Keep modules focused on their responsibilities.

Avoid:

- Duplicate business logic.
- Excessively large components.
- Unnecessary abstraction layers.
- Unused dependencies.
- Hardcoded production data.
- Repeated API logic.
- Unhandled errors.

---

## 5. User Roles and Authentication

The platform has three roles:

| Role | Meaning |
|---|---|
| `PATIENT` | User |
| `DOCTOR` | Operator |
| `ADMIN` | Administrator |

### 5.1 Registration

Public registration must support only:

- Patient.
- Doctor.

Never allow public Admin registration.

Admin accounts must be seeded or provisioned securely.

Registration fields:

- Name.
- Email.
- Password.
- Role selection: Patient or Doctor.
- Profile image URL.

Password requirements:

- Minimum 6 characters.
- At least one uppercase letter.
- At least one lowercase letter.

Hash passwords before storing them.

Never store plain-text passwords.

### 5.2 Google Authentication

Google login is mandatory.

Google-created accounts must default to `PATIENT`.

Do not allow Google authentication to create an Admin account.

Doctor registration and verification must follow the normal Doctor application process.

Use the approved Google OAuth library alongside the application's normal JWT authentication architecture.

Protect OAuth flows with appropriate state and nonce validation.

After successful Google authentication, establish the application's normal secure HttpOnly JWT cookie.

### 5.3 JWT Authentication

Use JWT authentication for protected APIs.

Store the JWT in an HttpOnly cookie.

Cookie configuration:

- `HttpOnly: true`.
- `Secure: true` in production.
- `SameSite: Lax`.
- Appropriate expiration.
- Appropriate cookie path and domain configuration.

Never expose authentication tokens to frontend JavaScript unnecessarily.

### 5.4 Authorization

Implement reusable authentication and role-based middleware.

Required protected API groups include:

- `/api/appointments`
- `/api/slots`
- `/api/admin/*`

Expected responses:

- `401 Unauthorized` when authentication is missing or invalid.
- `403 Forbidden` when the authenticated user lacks permission.

Never trust a role, user ID, doctor ID, patient ID, or ownership value supplied by the browser.

Use the authenticated user's identity and role from the verified JWT and current account state.

### 5.5 Account Suspension and Deactivation

Suspended or deactivated users must not authenticate or continue using protected APIs.

A previously issued JWT must not remain usable after the account is suspended or deactivated.

Check the current account status during protected requests or implement an equivalent reliable revocation mechanism.

---

## 6. Security Requirements

Security must be enforced on the backend.

Required protections:

- Password hashing.
- JWT verification.
- Role-based authorization.
- Ownership checks.
- Server-side input validation.
- Safe MongoDB queries.
- Secure cookie settings.
- Restricted document access.
- Stripe webhook signature verification.
- Environment-variable protection.
- Appropriate error handling.
- Prevention of unauthorized record modification.

For cookie-authenticated POST, PUT, PATCH, and DELETE requests, validate the request Origin against the configured application origin.

Reject untrusted origins.

Stripe webhooks are exempt from browser-origin validation and must use Stripe signature verification.

Do not expose stack traces, secrets, database credentials, or internal implementation details in production API responses.

Never trust frontend authorization or hidden navigation as a security boundary.

---

## 7. Doctor Verification

Doctors must complete a verification application.

The application should collect appropriate professional information, including:

- Professional name.
- Specialty or department.
- Medical license information.
- Professional qualifications.
- Relevant experience information.
- Clinic affiliation where applicable.
- Supporting license or certificate documents.

An Admin must review and approve or reject the application.

Only doctors who are:

- Approved.
- Verified.
- Active.
- Not suspended.

may provide bookable consultations.

### 7.1 License Document Access

Store doctor license documents in MongoDB GridFS.

Requirements:

- Maximum file size: 4 MB per document.
- Validate file type and actual content on the server.
- Store owner ID, document type, application ID, and relevant metadata.
- Authenticate and authorize before streaming a document.
- Only the applicant doctor and authorized Admin reviewers may access the document.
- Never upload license documents to ImgBB.
- Never expose private license documents through public URLs.

Clearly label any sample or demonstration documents as demo content.

### 7.2 Verification Status

Maintain clear verification application statuses, such as:

- Pending.
- Approved.
- Rejected.

A rejected or pending application must not grant booking eligibility.

Verification badge visibility must remain separate from application approval and account status.

See Section 25.11.10.

---

## 8. User Interface and Design

Build a modern, professional healthcare platform.

The interface must be:

- Responsive.
- Accessible.
- Consistent.
- Easy to navigate.
- Appropriate for a healthcare product.
- Optimized for desktop, tablet, and mobile.

Use Tailwind CSS v4 and shadcn/ui.

Use lucide-react icons.

Use Sonner for notifications.

Use Motion selectively for the hero section and a few meaningful interactions.

Avoid excessive animation, unnecessary decoration, and inconsistent visual styles.

Provide appropriate:

- Loading states.
- Empty states.
- Error states.
- Success feedback.
- Form validation feedback.
- Confirmation dialogs for destructive actions.

Never use Lorem Ipsum or meaningless placeholder text.

Never use browser-native `alert()`, `confirm()`, or `prompt()`.

Use shadcn/ui dialogs for confirmations and appropriate dialogs for other interactions.

Maintain consistent card heights and alignment within the same card grid.

---

## 9. Navbar and Footer

### 9.1 Navbar

Include:

- CareSync logo.
- Home.
- Find Specialists.
- Clinics & Departments.
- How It Works.
- AI Health Assistant.
- Authentication controls.

When authenticated, display the user's avatar, name, and role.

The profile dropdown must include relevant navigation:

- Dashboard.
- Appointments or Queue, depending on role.
- Profile.
- Logout.

Show a logout success notification using Sonner.

### 9.2 Footer

Include:

- CareSync logo.
- Healthcare disclaimer.
- Copyright.
- Quick links.
- Relevant social links.
- Modern X social icon.

Do not invent social media URLs.

Use configured or verified links.

---

## 10. Home Page

Build a complete landing page containing the following sections.

### 10.1 Hero Section

Include:

- Animated hero section.
- Clear healthcare-focused headline.
- Supporting description.
- Search by specialty.
- Search by city or location.
- Call-to-action buttons.

Use Motion selectively.

### 10.2 Top-Rated Doctors

Display TOP-RATED Doctors using actual database review ratings.

Only approved, verified, active, and non-suspended doctors may appear as bookable doctors.

Use review count and rating data responsibly.

Avoid misleading rankings when doctors have very few reviews.

Doctor cards must include a clear booking link or call-to-action that leads to the relevant Doctor profile or booking flow.

### 10.3 Departments

Include these departments:

- Cardiology.
- Neurology.
- Pediatrics.
- Dermatology.
- Orthopedics.
- General Medicine.

Department data should be managed through the database where appropriate.

### 10.4 How It Works

Show the following four appointment steps:

1. Find Doctor.
2. Pick Slot.
3. Instant Payment.
4. Get Consultation.

Use these labels consistently.

### 10.5 Metrics Section

Display platform statistics only when backed by genuine database data.

Never invent doctor counts, patient counts, appointments, or other metrics.

### 10.6 Testimonials

Include a testimonial slider.

Use genuine testimonials when available.

Clearly label sample or demonstration testimonials.

Never present fabricated testimonials as real patient feedback.

---

## 11. Find Specialists

Create a complete doctor discovery page.

Users must be able to search and filter doctors by:

- Doctor name.
- Specialty or department.
- Medical condition.
- City or location.
- Minimum consultation fee.
- Maximum consultation fee.
- Consultation mode.
- Sorting criteria.

Support pagination.

Perform filtering and pagination on the backend.

Use MongoDB `.skip()` and `.limit()` for pagination.

Return useful pagination metadata.

Only show doctors who are approved, verified, active, and not suspended as bookable doctors.

Doctor cards must include booking links.

---

## 12. About Page

Include:

- Company vision.
- Company mission.
- Advisory team.
- Partner medical centers.
- Clinical standards.

Clearly identify demonstration content.

Do not invent real partnerships, medical advisors, or institutional endorsements.

Use verified information or clearly labeled placeholders.

---

## 13. Contact Page

Include a contact form with:

- Name.
- Email.
- Subject.
- Message.

Submit the form to the backend and persist it as a support ticket.

Include:

- Support hotlines.
- Emergency helplines.
- Interactive map or location section.

The map must be interactive.

Use a suitable map provider or embedded interactive map.

Map location and contact information must come from verified or configured data.

Never invent phone numbers, emergency numbers, or physical locations.

Use verified/configured information or clearly labeled demo placeholders.

Keep private map-provider credentials out of frontend-exposed configuration.

---

## 14. Patient Dashboard

Route:

`/dashboard/patient`

The patient dashboard must include:

### 14.1 Appointments

Display:

- Upcoming appointments.
- Past appointments.
- Appointment details.
- Doctor information.
- Appointment date and time.
- Consultation mode.
- Appointment status.

Appointment statuses:

- `Pending`
- `Confirmed`
- `In-Progress`
- `Completed`
- `Cancelled`

### 14.2 Payment History

Display payment history and payment details.

Allow patients to download payment receipts.

### 14.3 Symptom Notes

Patients must be able to submit symptom notes when booking appointments.

Only the appointment's owning patient and assigned doctor may access these notes.

Enforce access on the backend.

### 14.4 Cancellation

A patient may cancel only their own `Pending` appointment.

Patients must not cancel another patient's appointment.

Patients must not cancel appointments in other statuses through this operation.

See Section 25.10 for cancellation and Stripe expiration rules.

### 14.5 Reviews

Allow patients to review their own completed appointments.

A patient may submit only one review per appointment.

### 14.6 Consultation Documents

Patients must be able to download their authorized:

- Consultation notes.
- Prescriptions.

These downloads are required functionality, not optional enhancements.

---

## 15. Doctor Dashboard

Route:

`/dashboard/operator`

Only authenticated, approved, verified, active Doctors may access normal Doctor dashboard functionality.

Pending and rejected Doctors have restricted access as described in Section 25.11.5.

### 15.1 Slot Management

Doctors can:

- Create availability slots.
- View their own slots.
- Update their own slots.
- Delete eligible slots.

Slot fields:

- Date.
- Start time.
- End time.
- Consultation fee.
- Consultation mode: `In-Person` or `Online`.
- Clinic affiliation.

The doctor ID and doctor name must come from the authenticated session.

Never trust browser-provided doctor identity.

Prevent overlapping slots.

Prevent changes that would invalidate an active booking.

Clinic affiliation must come from the Doctor's configured profile.

### 15.2 Patient Queue

Display the assigned Doctor's patient queue.

Include relevant information:

- Patient information.
- Appointment details.
- Symptom notes.
- Permitted medical history.

Enforce patient-data access restrictions.

### 15.3 Appointment Management

Doctors must be able to manage the progression of their own appointments.

Supported progression:

`Confirmed → In-Progress → Completed`

Do not allow arbitrary status changes.

### 15.4 Attendance

Doctors must be able to mark attendance for their own eligible appointments.

Attendance must be persisted in the database.

Enforce ownership checks.

Do not allow a Doctor to mark attendance for another Doctor's appointments.

### 15.5 Prescriptions and Consultation Notes

Doctors must be able to create consultation notes and prescriptions.

Patients must be able to access and download their own authorized documents.

### 15.6 Feedback

Doctors must be able to view patient feedback and reviews associated with their own appointments.

### 15.7 Analytics

Provide:

- Total revenue.
- Monthly appointment volume.
- Average patient ratings.
- Total appointment count.

Use database-backed calculations.

---

## 16. Admin Dashboard

Route:

`/dashboard/admin`

Only Admin users may access this area.

### 16.1 Doctor Verification

Admins can:

- Review Doctor applications.
- Access authorized supporting documents.
- Approve applications.
- Reject applications.

### 16.2 Verification Badges

Admins can grant and remove Doctor verification badges.

The badge must remain separate from the underlying application approval and account status.

A badge must never make an otherwise ineligible Doctor bookable.

### 16.3 User Management

Admins can:

- View users.
- Manage roles where appropriate.
- Suspend users.
- Reactivate users.

Suspension must immediately prevent protected access.

### 16.4 Platform Management

Admins can:

- Manage departments and categories.
- View all bookings.
- View platform analytics.
- Review transaction records.
- Audit relevant administrative actions.

### 16.5 Admin Analytics

Provide database-backed analytics including:

- Total revenue.
- Total users.
- Active appointments.
- Top specialties.

Use appropriate MongoDB queries or aggregation pipelines.

Define metrics consistently and calculate them from actual database records.

Do not use fabricated statistics.

Revenue must follow the payment and refund rules defined in this document.

---

## 17. Availability and Slot Management

Public doctor availability endpoint:

`GET /api/doctors/:id/slots`

Authenticated Doctor endpoints:

- `GET /api/slots`
- `POST /api/slots`
- `PATCH /api/slots/:id`
- `DELETE /api/slots/:id`

`GET /api/slots` must return only the authenticated Doctor's own slots.

All slot modifications must verify ownership.

Slot information must include the associated Doctor's clinic affiliation.

Prevent overlapping slots and prevent a slot from being modified or deleted when it has an active reservation.

Only eligible Doctors may create or manage bookable availability.

---

## 18. Appointment Booking and Status Lifecycle

A patient must select an available slot and submit a required symptom note.

The backend must determine:

- Patient identity from authentication.
- Doctor identity from the selected valid slot.
- Slot date and time.
- Consultation fee.
- Consultation mode.
- Clinic affiliation.
- Payment amount.

Never accept the final fee or ownership identity directly from the browser as trusted data.

### 18.1 Appointment Statuses

Use only these appointment statuses:

- `Pending`
- `Confirmed`
- `In-Progress`
- `Completed`
- `Cancelled`

Expected project workflow:

1. Create a Pending appointment.
2. Process payment through Stripe Checkout.
3. Confirm the appointment only after trusted verification of successful payment.
4. Doctor changes the appointment to In-Progress.
5. Doctor completes the appointment.

A patient can cancel only their own Pending appointment.

### 18.2 Booking Conflict

Before creating a reservation, check whether the requested Doctor/date/time is already confirmed or otherwise unavailable.

If the requested time conflicts with an existing confirmed appointment or unavailable slot, return:

- HTTP `409 Conflict`.
- A clear, user-friendly error message.
- No new appointment or payment session for the conflicting booking.

This preflight check must not replace the atomic reservation mechanism in Section 20.

The atomic database reservation remains the final authority because concurrent booking requests can arrive after the preflight check.

---

## 19. Payment Status and Stripe

Use Stripe test mode.

Persist payment status using only:

- `Paid`
- `Unpaid`

Do not add `Failed` or `Cancelled` to the persisted payment status enum.

If required, track Stripe Checkout Session or payment-attempt lifecycle separately, such as:

- `created`
- `open`
- `expired`
- `failed`
- `succeeded`

### 19.1 Checkout

The backend must:

- Calculate the payment amount from trusted database information.
- Create the Stripe Checkout Session.
- Associate it with the correct appointment and slot.
- Persist Stripe references.
- Return the appropriate checkout URL.

Never trust a browser-provided amount.

### 19.2 Webhooks

Implement a direct Express Stripe webhook endpoint.

Requirements:

- Use the raw request body for signature verification.
- Verify the Stripe signature.
- Verify the relevant session and payment state with Stripe.
- Compare amount, currency, and metadata with the server-side booking.
- Persist payment and appointment changes safely.
- Handle duplicate webhook delivery idempotently.

Never mark an appointment as paid or confirmed solely because the user reaches a success URL.

### 19.3 Payment Pages

Create:

- `/payment/success`
- `/payment/fail`
- `/payment/cancel`

These pages must display backend-verified payment and appointment state.

A redirect is not proof of payment success.

---

## 20. Concurrency-Safe Booking and Reservation Holds

Booking must prevent two patients from successfully reserving the same slot.

Do not rely on a simple check-then-insert operation.

### 20.1 Atomic Reservation

Before creating the Stripe Checkout Session:

1. Atomically claim the slot by changing its state from `available` to `held`.
2. Record the hold expiration timestamp.
3. Create the appointment and payment-attempt association safely.
4. Create the Stripe Checkout Session.
5. Persist the Stripe Session reference.
6. Associate the reservation with the session and appointment.

If Checkout creation fails, handle the failure safely and release the hold only after verifying that no successful payment or uncertain payment outcome exists.

### 20.2 Database Enforcement

Enforce one active reservation per slot through an appropriate MongoDB unique constraint or index.

Use atomic conditional updates.

Two patients must never both pay successfully for the same slot.

### 20.3 Hold Expiration

The hold duration is 31 minutes.

The Stripe Checkout Session expiration and reservation hold expiration must be synchronized.

Use database timestamps as the source of reservation state.

Do not use in-memory state as the source of truth.

### 20.4 Webhook and Expiration Safety

Handle webhook and expiration processing idempotently.

Never release a slot if payment succeeded or the payment outcome remains uncertain.

A delayed webhook must not:

- Create a duplicate booking.
- Release a paid reservation.
- Overwrite a valid appointment.
- Incorrectly confirm a cancelled appointment.

### 20.5 Booking Conflict Response

When an atomic reservation fails because another patient has already claimed the slot, return HTTP `409 Conflict`.

Return a clear response that allows the frontend to inform the patient and refresh availability.

Do not create a second successful reservation.

---

## 21. Reviews and Ratings

Only the patient who owns a `Completed` appointment may submit a review.

Rules:

- One review per appointment.
- Rating must be an integer from 1 to 5.
- Comment is optional.
- Store appointment ID.
- Store patient ID.
- Store doctor ID.
- Store creation timestamp.

Enforce review eligibility in the service layer.

Create a unique MongoDB index on appointment ID to prevent duplicate reviews.

Calculate Doctor ratings and review counts from real database records.

Avoid misleading rankings when a Doctor has very few reviews.

Use genuine ratings for TOP-RATED Doctors.

---

## 22. Analytics

### 22.1 Doctor Analytics Endpoint

Implement:

`GET /api/analytics/operator`

Requirements:

- Doctor-only authorization.
- Determine the Doctor from the authenticated JWT/account.
- Never accept an arbitrary Doctor ID from the browser as the analytics owner.

Use MongoDB aggregation operations such as:

- `$match`
- `$group`
- `$project`

Provide:

- Total revenue.
- Monthly appointment volume.
- Average patient ratings.
- Total appointment count.

### 22.2 Admin Analytics

Provide:

- Total revenue.
- Total users.
- Active appointments.
- Top specialties.

Calculate these metrics using actual database records.

Define metric rules consistently.

### 22.3 Revenue Calculation

Calculate revenue from Paid, non-cancelled appointments.

If refunds are supported, subtract verified refunds and distinguish gross revenue from net revenue.

Do not count unpaid appointments as revenue.

### 22.4 Monthly Appointment Volume

Group appointment volume by appointment month.

Use `Asia/Dhaka` as the project timezone where relevant.

---

## 23. AI Health Assistant

Use Gemini through the backend only.

Never expose the Gemini API key to the browser.

The AI Health Assistant must provide an interactive chat interface.

Users must be able to:

- Enter a health-related question or symptom description.
- Send messages.
- Receive responses.
- Continue the conversation with relevant context.
- See loading and error states.

The assistant should provide:

- Initial symptom triage.
- Suggested medical department.
- Relevant verified specialist recommendations.
- Appropriate next-step guidance.

### 23.1 Safety

The assistant must:

- Clearly state that it does not provide a medical diagnosis.
- Never prescribe medication.
- Never replace professional medical consultation.
- Avoid collecting unnecessary personal information.
- Avoid sending unnecessary personal data to Gemini.
- Encourage emergency medical attention when symptoms indicate a potential emergency.

Specialist recommendations must come from real verified and bookable Doctors in the database.

Do not fabricate Doctor recommendations.

---

## 24. Database, Environment, Deployment, and Documentation

### 24.1 MongoDB

Use the native MongoDB Node.js driver.

Do not use Mongoose.

Organize database operations through repositories.

Use appropriate indexes for:

- User email.
- Doctor verification and status.
- Doctor availability.
- Slot reservation.
- Appointment ownership and status.
- Payment references.
- Review uniqueness.
- Support tickets.
- Verification applications.
- Attendance records where appropriate.

Use atomic single-document operations where possible.

Do not assume MongoDB transactions are available.

If a multi-document transaction is required, verify that the deployed MongoDB topology supports it before depending on it.

### 24.2 Environment Variables

Keep secrets in environment variables.

Provide `.env.example` files containing variable names and safe placeholders only.

Do not commit real secrets.

Required configuration should include the relevant values for:

- MongoDB connection.
- MongoDB database name.
- JWT secret.
- Application origin and URL.
- Backend API URL.
- Service-to-service shared secret, if used.
- Stripe secret key.
- Stripe webhook secret.
- Gemini API key.
- ImgBB API key.
- Google OAuth client ID.
- Google OAuth client secret.
- Google OAuth callback URL.
- Map provider configuration, if required.

Use separate environment configurations for local development and production.

Do not expose private values through `NEXT_PUBLIC_*`.

Only expose values that are explicitly safe for browser use.

### 24.3 Vercel Deployment

Deploy from the same repository using two Vercel projects.

Frontend:

- Root directory: `web/`.
- Next.js framework.
- Configure the backend API URL for the same-origin proxy.

Backend:

- Root directory: `api/`.
- Express API configured for Vercel serverless execution.
- Configure database and backend secrets.

Ensure the backend is compatible with serverless execution.

Do not depend on persistent in-memory state, long-running background workers, or local filesystem persistence.

Use persistent database or supported external storage for application data and uploaded documents.

### 24.4 README

Create a complete README containing:

- Project name.
- Project summary.
- Live URL.
- Technology stack.
- Features.
- Repository structure.
- Local setup instructions.
- Environment variable names.
- Deployment instructions.
- Demo credentials for Admin, Doctor, and Patient.
- Important security and demonstration notes.

Admin demo credentials:

- Email: `admin@caresync.com`
- Password: `Admin@1234`

These are demonstration credentials only.

Never use them as production credentials.

Provide appropriate Doctor and Patient demo credentials only when those accounts are actually seeded and available.

### 24.5 Git Commit Requirements

The project must have **at least 32 meaningful Git commits in total across the entire monorepo**.

This is a combined total, not a separate frontend/backend requirement.

Do not enforce a requirement of 20 frontend commits plus 12 backend commits.

Meaningful commits may cover:

- Frontend features.
- Backend features.
- Database and repository implementation.
- Authentication and authorization.
- Google OAuth integration.
- Booking and payment integration.
- Dashboard functionality.
- UI improvements.
- Documentation.
- Deployment configuration.
- Bug fixes.
- Integration and reliability improvements.

Commits must represent genuine implementation progress.

Do not create empty commits, fake commits, or artificial commits solely to reach the required number.

Use clear, descriptive commit messages.

---

## 25. Implementation Process and Acceptance Requirements

### 25.1 Requirements First

Read both:

- `AGENTS.md`
- `docs/requirements.md`

Treat them as the authoritative project requirements.

If a conflict or ambiguity exists, identify it in the plan instead of silently making a major architectural decision.

Do not remove a required feature without explicit approval.

### 25.2 Planning Before Coding

Before writing code, inspect the repository and produce a complete implementation plan.

The plan must cover:

- Repository and workspace structure.
- Frontend architecture.
- Backend architecture.
- MongoDB collections and document structures.
- MongoDB indexes and uniqueness constraints.
- API endpoints.
- Authentication and authorization.
- Google authentication.
- Doctor verification.
- Appointment lifecycle.
- Slot reservation and concurrency.
- Stripe payment and webhook handling.
- Patient, Doctor, and Admin dashboards.
- AI Health Assistant.
- Downloadable documents.
- Environment variables.
- Vercel deployment.
- Implementation phases.
- Important risks and dependencies.

Do not write or modify code during the planning step.

### 25.3 Implementation Discipline

After plan approval, implement in logical phases.

For each phase:

1. Read the relevant requirements.
2. Inspect existing code before modifying it.
3. Implement the required functionality.
4. Review security and ownership rules.
5. Run available manual checks and project scripts.
6. Fix errors introduced by the implementation.
7. Summarize completed work and remaining tasks.

Do not claim a feature is complete when it is only a placeholder or mock implementation.

### 25.4 Backend Acceptance

The backend must:

- Use Express and TypeScript.
- Use the native MongoDB driver.
- Follow Controller–Service–Repository architecture.
- Implement JWT authentication.
- Implement mandatory Google authentication.
- Enforce role-based access.
- Enforce record ownership.
- Implement secure appointment booking.
- Implement Stripe Checkout and webhooks.
- Handle reservation concurrency and expiration safely.
- Support Doctor verification.
- Support restricted pending/rejected Doctor access.
- Support required downloadable documents.
- Implement analytics and reviews.
- Support Doctor attendance.
- Run correctly in the intended Vercel serverless environment.

### 25.5 Frontend Acceptance

The frontend must:

- Use Next.js App Router and TypeScript.
- Be responsive.
- Provide all required public pages.
- Provide authentication and role-specific dashboards.
- Include mandatory Google login.
- Provide profile management.
- Use same-origin `/api/*` browser requests.
- Provide loading, empty, error, and success states.
- Integrate real backend functionality.
- Support payment and appointment flows.
- Support required downloads.
- Provide interactive AI chat.
- Provide interactive contact map.
- Avoid fake production data.
- Use consistent card heights and layouts.
- Never use browser-native alert, confirm, or prompt.

### 25.6 Integration Acceptance

Frontend and backend must work together.

Verify:

- Registration.
- Email/password login.
- Google login.
- Logout.
- Authentication persistence after refresh.
- Protected routes.
- Role-based access.
- Profile updates.
- Avatar upload.
- Doctor verification.
- Pending/rejected Doctor restrictions.
- Doctor discovery.
- Slot creation and management.
- Clinic affiliation.
- Patient booking.
- Booking conflict handling.
- Stripe Checkout.
- Webhook processing.
- Appointment status progression.
- Attendance.
- Cancellation.
- Reviews.
- Analytics.
- Consultation document downloads.
- Admin operations.
- Verification badge management.
- AI Health Assistant.

### 25.7 Deployment Acceptance

Both Vercel projects must deploy successfully from the same Git repository.

Verify:

- Correct project root directories.
- Correct environment variables.
- Frontend-to-backend proxy.
- Authentication cookie forwarding.
- API health endpoint.
- MongoDB connectivity.
- Google OAuth callback.
- Stripe webhook endpoint.
- Production build.
- Required application routes.

Do not claim deployment is successful until the deployed applications have been verified.

### 25.8 Data Integrity and Security Acceptance

Verify that:

- A patient cannot access another patient's private records.
- A Doctor cannot manage another Doctor's slots or appointments.
- An Admin-only endpoint rejects non-Admin users.
- Suspended accounts cannot use protected APIs.
- Duplicate slot reservations are prevented.
- Duplicate reviews are prevented.
- Unverified Doctors cannot be booked.
- Pending and rejected Doctors cannot access normal Doctor functionality.
- Payment success is determined by trusted Stripe verification.
- Expired or cancelled reservations cannot be incorrectly confirmed.
- Private license documents are restricted.
- Downloadable documents are accessible only to authorized users.
- Profile updates cannot change a user's role or administrative permissions.
- Verification badges cannot bypass Doctor eligibility requirements.

### 25.9 Required Implementation Plan Output

During Plan mode, produce a structured implementation plan with these sections:

1. Project understanding and confirmed architecture.
2. Repository and workspace structure.
3. Frontend architecture and route breakdown.
4. Backend architecture and module breakdown.
5. MongoDB collections and document structures.
6. MongoDB indexes and constraints.
7. Complete API endpoint inventory.
8. Authentication and authorization design.
9. Google OAuth workflow.
10. Doctor verification workflow.
11. Slot availability and reservation lifecycle.
12. Appointment and cancellation lifecycle.
13. Stripe Checkout and webhook design.
14. Patient, Doctor, and Admin dashboard implementation.
15. Profile management and avatar upload.
16. AI Health Assistant implementation.
17. PDF and private document storage/download design.
18. Analytics, attendance, and review implementation.
19. Environment variables and local development setup.
20. Vercel deployment architecture.
21. Implementation phases and dependencies.
22. Security, concurrency, and deployment risks.
23. Acceptance checklist.

For each implementation phase, identify:

- Scope.
- Files or modules expected to change.
- Dependencies.
- Expected deliverables.
- Verification steps.

Do not write code during this planning step.

### 25.10 Implementation Gaps and Operational Rules

- PDF generation and downloadable documents may use `pdf-lib`.
  Do not introduce another PDF library without approval.

- Store Doctor license documents in MongoDB GridFS.
  Maximum file size: 4 MB per document.
  Validate file type and content on the server.
  Store document metadata, owner ID, document type, and application ID.
  Never upload license documents to ImgBB.
  Serve license documents only through authorized API routes.
  Only the applicant Doctor and authorized Admin reviewers may access them.

- Cancelling a Pending appointment must:
  1. Verify patient ownership and appointment status.
  2. Attempt to expire the associated Stripe Checkout Session when it is still eligible for expiration.
  3. Update the appointment safely.
  4. Release the reserved slot.
  5. Ensure payment/webhook processing cannot incorrectly confirm a cancelled appointment.

- An expired unpaid hold changes its associated Pending appointment to Cancelled and its payment status remains Unpaid.
  Release the slot so another patient can book it.

- Stripe Checkout Session expiration and slot hold duration are both 31 minutes.
  Keep their expiration timestamps synchronized.

- Stripe session expiration is not proof that payment failed.
  Verify the payment/session state with Stripe before releasing a reservation.
  Never release a slot if payment succeeded or its outcome is still uncertain.

- The Express API runs on Vercel serverless.
  Do not rely on in-memory timers, background processes, or in-memory state for reservation expiration.

- Use database timestamps and atomic conditional updates to identify and release expired holds.

- Run expiration cleanup when slots are read or booked.
  Ensure cleanup is idempotent and safe under concurrent requests.

- Reconcile Stripe session expiration and webhook events so delayed events cannot create duplicate bookings, release a paid reservation, or overwrite a valid appointment.

### 25.11 Additional Functional and UI Requirements

#### 25.11.1 Git Commit Requirement

- The project must have at least 32 meaningful Git commits across the entire monorepo.
- This is a combined total and replaces the previous separate requirement of 20 frontend and 12 backend commits.
- Do not create empty, artificial, or misleading commits.

#### 25.11.2 UI and Interaction Standards

- Never use Lorem Ipsum or meaningless placeholder text.
- Never use browser-native `alert()`, `confirm()`, or `prompt()`.
- Use shadcn/ui dialogs for confirmations and appropriate dialogs for other interactions.
- Use Sonner for success, error, and informational notifications.
- Maintain consistent card heights and alignment within the same card grid.
- Ensure responsive layouts across desktop, tablet, and mobile.
- Provide appropriate loading, empty, error, and success states.

#### 25.11.3 Mandatory Google Authentication

- Google login is mandatory.
- An appropriate Google OAuth authentication library is approved.
- Select a suitable library compatible with the existing Express JWT and cookie-based authentication architecture.
- Google authentication must work alongside normal email/password authentication.
- Google-created accounts default to PATIENT.
- Never allow Google authentication to create an Admin account.
- Apply OAuth state and nonce protections.
- After successful Google authentication, establish the application's normal secure HttpOnly JWT cookie.
- Do not expose OAuth client secrets or private credentials to frontend JavaScript.
- Do not introduce Better Auth or NextAuth unless separately approved.

#### 25.11.4 Profile Management

Create an authenticated `/profile` page.

Users must be able to view and update their permitted profile information:

- Personal information.
- Name.
- Bio.
- Phone number.
- Avatar/profile image.

Use ImgBB for avatar uploads.

Validate uploaded image types and sizes on the backend.

Keep the ImgBB API key private.

Do not allow users to change their own:

- Role.
- Verification status.
- Account status.
- Administrative permissions.

Profile updates must enforce ownership and authorization on the backend.

#### 25.11.5 Restricted Doctor Access

Pending and rejected Doctors may access only:

- Their own profile.
- Their own Doctor verification application.
- Relevant verification application status and feedback.
- Functionality needed to submit or update their verification application where permitted.

They must not access:

- Doctor booking management.
- Patient queues.
- Patient medical records.
- Doctor analytics.
- Normal Doctor appointment management.
- Publicly bookable Doctor functionality.

Enforce these restrictions in backend authorization middleware and services, not only through frontend navigation.

Only approved, verified, active, and non-suspended Doctors may provide bookable consultations.

#### 25.11.6 Home Page Requirements

The Home page must include:

- An animated hero section.
- TOP-RATED Doctors backed by actual database review ratings.
- A testimonial slider using genuine testimonials or clearly labeled demonstration content.
- A four-step appointment process using these exact steps:

  1. Find Doctor.
  2. Pick Slot.
  3. Instant Payment.
  4. Get Consultation.

Do not fabricate Doctor ratings, testimonials, or platform statistics.

Doctor cards must include a clear booking link or call-to-action that leads to the relevant Doctor profile or booking flow.

#### 25.11.7 Contact Page Map

- The Contact page must include an interactive map.
- Use a suitable map provider or embedded interactive map.
- Map location and contact information must come from verified or configured data.
- Do not invent clinic addresses or support locations.
- Keep any required provider API keys or private credentials out of frontend-exposed configuration.

#### 25.11.8 Clinic Affiliation in Doctor Slots

- Doctor availability slots must include the clinic affiliation associated with the Doctor's profile.
- Use the Doctor's configured clinic affiliation as the trusted source.
- Do not trust arbitrary clinic names supplied by the booking client.
- Display the clinic affiliation in relevant slot, Doctor profile, and appointment interfaces.
- Keep clinic affiliation consistent between the Doctor profile and associated slots.
- If a Doctor has no configured clinic affiliation, handle it explicitly rather than inventing one.

#### 25.11.9 Doctor Attendance and Feedback

The Doctor dashboard must support appointment attendance management.

Doctors must be able to:

- Mark attendance for their own eligible appointments.
- View their total appointment count.
- View patient feedback and reviews associated with their own appointments.

Attendance must be persisted in the database and protected by Doctor ownership checks.

Do not allow Doctors to mark appointments belonging to other Doctors.

Use actual appointment and review records for counts and feedback.

#### 25.11.10 Admin Verification Badge Management

Admins must be able to grant and remove Doctor verification badges.

Keep the verification badge separate from the underlying Doctor application approval and account status.

Rules:

- Only authorized Admin users can grant or remove badges.
- Record the badge status and relevant administrative audit information.
- Badge changes must not bypass Doctor application approval.
- A badge must never make a pending, rejected, suspended, inactive, or ineligible Doctor bookable.
- Booking eligibility must continue to depend on the approved, verified, active, and non-suspended requirements.

#### 25.11.11 Admin Analytics

The Admin dashboard must provide database-backed analytics including:

- Total revenue.
- Total users.
- Active appointments.
- Top specialties.

Use appropriate MongoDB queries or aggregation pipelines.

Define each metric consistently and calculate it from real database records.

Revenue must follow the payment and refund rules already defined in this document.

Do not use fabricated statistics.

#### 25.11.12 Interactive AI Health Assistant

The AI Health Assistant must be an interactive chat interface.

Users must be able to:

- Enter a health-related question or symptom description.
- Send messages.
- Receive responses.
- Continue the conversation with relevant context.
- See loading and error states.

Use Gemini through the backend only.

Do not expose the Gemini API key.

Apply the existing medical safety requirements:

- No diagnosis.
- No prescriptions.
- Appropriate emergency guidance.
- No unnecessary personal-data transmission.

Recommended Doctor results must come from actual verified and bookable Doctors in the database.

#### 25.11.13 Booking Conflict Preflight Check

Before creating a reservation, check whether the requested Doctor/date/time is already confirmed or otherwise unavailable.

If a confirmed appointment or unavailable slot conflicts with the requested booking, return:

- HTTP `409 Conflict`.
- A clear, user-friendly error message.
- No new appointment or payment session for the conflicting booking.

The preflight check is an additional usability and validation step.

It must not replace the atomic slot-hold and reservation mechanism defined in Sections 18 and 20.

The atomic database operation remains the final authority because concurrent booking requests can arrive after the preflight check.

Handle this conflict safely without duplicate reservations or successful payments for the same slot.

#### 25.11.14 Integration and Deployment Quality

Verify the complete application integration.

Acceptance requirements:

- Browser API requests use the configured same-origin `/api/*` proxy.
- No browser-to-backend cross-origin dependency is required for normal application requests.
- Configure production proxying and cookies correctly to avoid CORS errors.
- All frontend API requests must use valid implemented backend routes.
- No broken or incorrectly configured application routes resulting in unexpected 404 responses.
- Configure serverless execution and request handling appropriately to prevent avoidable 504 gateway timeouts.
- Ensure database operations and API handlers are suitable for Vercel serverless execution.
- Ensure authentication cookies are correctly issued, forwarded, and read.
- Private routes must remain authenticated after browser refresh when the session is still valid.
- Expired, invalid, suspended, or revoked sessions must be rejected appropriately.
- Do not rely solely on frontend state to determine authentication or authorization.
- Test the deployed frontend-to-backend flow, not only local development.

These are required integration and deployment acceptance criteria.

Do not claim they are satisfied without verification.

---
### 25.12 Final clarifications (override earlier sections)
- Set Stripe Checkout expires_at to 31 minutes, not 30, and use the same
  timestamp for the slot hold.
- "Verified" for booking eligibility means an approved application.
  The badge is display only; removing it does not block booking.

---

## Final Instruction

Build the complete CareSync platform according to these requirements.

Prioritize correctness, security, data integrity, and maintainability over unnecessary complexity.

Do not replace required functionality with mock data or UI-only placeholders.

Do not introduce unapproved libraries or architectural changes.

Do not start coding until the Plan mode implementation plan has been produced and reviewed.

After planning is approved, implement the project phase by phase and verify each phase before proceeding.
