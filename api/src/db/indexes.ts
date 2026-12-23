import type { Db, IndexDescription } from "mongodb";

import { APPOINTMENTS_COLLECTION } from "../modules/appointments/appointment.repository.js";
import { PAYMENTS_COLLECTION } from "../modules/payments/payment.repository.js";
import { SUPPORT_TICKETS_COLLECTION } from "../modules/contact/contact.repository.js";
import { LICENSE_DOCUMENTS_COLLECTION } from "../modules/doctor-verification/doctor-verification.repository.js";
import { CONDITIONS_COLLECTION, DEPARTMENTS_COLLECTION } from "../modules/taxonomy/taxonomy.repository.js";
import { RATE_LIMITS_COLLECTION } from "../modules/rate-limit/rate-limit.repository.js";
import { SCHEDULE_VERSIONS_COLLECTION } from "../modules/slots/schedule.repository.js";
import { SLOTS_COLLECTION } from "../modules/slots/slot.repository.js";
import { USERS_COLLECTION } from "../modules/users/users.repository.js";
import { CONSULTATION_NOTES_COLLECTION, PRESCRIPTIONS_COLLECTION } from "../modules/clinical/clinical.repository.js";
import { REVIEWS_COLLECTION } from "../modules/reviews/review.repository.js";


async function ensureIndexes(
  database: Db,
  collectionName: string,
  indexes: IndexDescription[],
): Promise<void> {
  const collection = database.collection(collectionName);
  const existing = await collection.indexes();
  const existingByName = new Map(existing.map((index) => [index.name, index as Record<string, unknown>]));

  for (const index of indexes) {
    const name = index.name;
    if (!name) {
      await collection.createIndexes([index]);
      continue;
    }

    const current = existingByName.get(name);
    if (current) {
      const sameKey = JSON.stringify(current.key) === JSON.stringify(index.key);
      const sameUnique = Boolean(current.unique) === Boolean(index.unique);
      const sameSparse = Boolean(current.sparse) === Boolean(index.sparse);
      const samePartial = JSON.stringify(current.partialFilterExpression ?? null) === JSON.stringify(index.partialFilterExpression ?? null);
      const sameExpire = (current.expireAfterSeconds ?? null) === (index.expireAfterSeconds ?? null);
      if (sameKey && sameUnique && sameSparse && samePartial && sameExpire) {
        continue;
      }
      await collection.dropIndex(name);
    }

    await collection.createIndexes([index]);
  }
}
export async function ensureUsersIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, USERS_COLLECTION,[
    {
      key: { email: 1 },
      name: "users_email_unique",
      unique: true,
    },
    {
      key: { googleSub: 1 },
      name: "users_google_sub_unique",
      unique: true,
      partialFilterExpression: { googleSub: { $type: "string" } },
    },
    {
      key: { role: 1, accountStatus: 1 },
      name: "users_role_account_status",
    },
    {
      key: {
        "doctorApplication.status": 1,
        "doctorApplication.submittedAt": -1,
      },
      name: "users_doctor_application_status_submitted",
    },
  ]);
}

export async function ensureRateLimitIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, RATE_LIMITS_COLLECTION,[
    {
      key: { expiresAt: 1 },
      name: "rate_limits_expires_at_ttl",
      expireAfterSeconds: 0,
    },
  ]);
}

export async function ensureTaxonomyIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, DEPARTMENTS_COLLECTION,[
      {
        key: { slug: 1 },
        name: "departments_slug_unique",
        unique: true,
      },
    ]);

  await ensureIndexes(database, CONDITIONS_COLLECTION,[
      {
        key: { slug: 1 },
        name: "conditions_slug_unique",
        unique: true,
      },
      {
        key: { departmentId: 1 },
        name: "conditions_department_id",
      },
    ]);
}

export async function ensureSupportTicketIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, SUPPORT_TICKETS_COLLECTION,[
    {
      key: { status: 1, createdAt: 1 },
      name: "support_tickets_status_created",
    },
    {
      key: { createdAt: 1 },
      name: "support_tickets_created",
    },
  ]);
}

export async function ensureAuditLogIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, "auditLogs",[
    {
      key: { targetType: 1, targetId: 1 },
      name: "audit_logs_target",
    },
    {
      key: { actor: 1, createdAt: -1 },
      name: "audit_logs_actor_created",
    },
  ]);
}

export async function ensureDoctorVerificationIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, LICENSE_DOCUMENTS_COLLECTION,[
    {
      key: { ownerId: 1, uploadedAt: -1 },
      name: "license_documents_owner_uploaded",
    },
  ]);
}

export async function ensureSlotIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, SLOTS_COLLECTION,[
    {
      key: { doctorId: 1, date: 1, status: 1 },
      name: "slots_doctor_date_status",
    },
    {
      key: { doctorId: 1, startAt: 1 },
      name: "slots_doctor_start_at",
    },
    {
      key: { doctorId: 1, status: 1, startAt: 1 },
      name: "slots_doctor_status_start_at",
    },
    {
      key: { status: 1, holdExpiresAt: 1 },
      name: "slots_status_hold_expires_at",
    },
  ]);

  await ensureIndexes(database, SCHEDULE_VERSIONS_COLLECTION,[
    {
      key: { doctorId: 1, date: 1 },
      name: "schedule_versions_doctor_date_unique",
      unique: true,
    },
  ]);
}

export async function ensureAppointmentIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, APPOINTMENTS_COLLECTION,[
    {
      key: { activeSlotId: 1 },
      name: "appointments_active_slot_unique",
      unique: true,
      partialFilterExpression: { activeSlotId: { $type: "objectId" } },
    },
    {
      key: { patientId: 1, startAt: -1 },
      name: "appointments_patient_start",
    },
    {
      key: { doctorId: 1, startAt: -1 },
      name: "appointments_doctor_start",
    },
    {
      key: { doctorId: 1, status: 1, startAt: 1, endAt: 1 },
      name: "appointments_doctor_status_time",
    },
    {
      key: { status: 1, holdExpiresAt: 1 },
      name: "appointments_status_hold_expires",
    },
    {
      key: { slotId: 1 },
      name: "appointments_slot",
    },
    {
      key: { reservationId: 1 },
      name: "appointments_reservation",
    },
  ]);
}

export async function ensurePaymentIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, PAYMENTS_COLLECTION,[
    {
      key: { appointmentId: 1, createdAt: -1 },
      name: "payments_appointment_created",
    },
    {
      key: { stripeSessionId: 1 },
      name: "payments_stripe_session_unique",
      unique: true,
      partialFilterExpression: { stripeSessionId: { $type: "string" } },
    },
    {
      key: { reservationId: 1 },
      name: "payments_reservation",
    },
    {
      key: { slotId: 1 },
      name: "payments_slot",
    },
    {
      key: { status: 1, updatedAt: -1 },
      name: "payments_status_updated",
    },
  ]);
}

export async function ensureClinicalIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, CONSULTATION_NOTES_COLLECTION,[
    { key: { appointmentId: 1 }, name: "consultation_notes_appointment_unique", unique: true },
    { key: { doctorId: 1, updatedAt: -1 }, name: "consultation_notes_doctor_updated" },
  ]);
  await ensureIndexes(database, PRESCRIPTIONS_COLLECTION,[
    { key: { appointmentId: 1 }, name: "prescriptions_appointment_unique", unique: true },
    { key: { doctorId: 1, updatedAt: -1 }, name: "prescriptions_doctor_updated" },
  ]);
}

export async function ensureReviewIndexes(database: Db): Promise<void> {
  await ensureIndexes(database, REVIEWS_COLLECTION,[
    { key: { appointmentId: 1 }, name: "reviews_appointment_unique", unique: true },
    { key: { doctorId: 1, createdAt: -1 }, name: "reviews_doctor_created" },
    { key: { patientId: 1, createdAt: -1 }, name: "reviews_patient_created" },
  ]);
}

export async function ensureDatabaseIndexes(database: Db): Promise<void> {
  await ensureUsersIndexes(database);
  await ensureRateLimitIndexes(database);
  await ensureTaxonomyIndexes(database);
  await ensureSupportTicketIndexes(database);
  await ensureAuditLogIndexes(database);
  await ensureDoctorVerificationIndexes(database);
  await ensureSlotIndexes(database);
  await ensureAppointmentIndexes(database);
  await ensurePaymentIndexes(database);
  await ensureClinicalIndexes(database);
  await ensureReviewIndexes(database);
}
