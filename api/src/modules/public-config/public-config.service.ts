import { env } from "../../config/env.js";

export type PublicContactInfo = {
  email: string | null;
  phone: string | null;
  address: string | null;
};

export type PublicEmergencyInfo = {
  phone: string | null;
  address: string | null;
};

export type PublicConfig = {
  contact: PublicContactInfo;
  emergency: PublicEmergencyInfo;
};

export function getPublicConfig(): PublicConfig {
  return {
    contact: {
      email: env.publicContactEmail ?? null,
      phone: env.publicContactPhone ?? null,
      address: env.publicContactAddress ?? null,
    },
    emergency: {
      phone: env.publicEmergencyPhone ?? null,
      address: env.publicEmergencyAddress ?? null,
    },
  };
}
