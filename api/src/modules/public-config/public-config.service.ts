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

export type PublicSocialLinks = {
  xUrl: string;
  facebookUrl: string;
  whatsappUrl: string;
};

export type PublicConfig = {
  contact: PublicContactInfo;
  emergency: PublicEmergencyInfo;
  social: PublicSocialLinks;
};

const DEFAULT_SOCIAL_LINKS: PublicSocialLinks = {
  xUrl: "https://x.com",
  facebookUrl: "https://facebook.com",
  whatsappUrl: "https://wa.me",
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
    social: {
      xUrl: env.publicSocialXUrl ?? DEFAULT_SOCIAL_LINKS.xUrl,
      facebookUrl: env.publicSocialFacebookUrl ?? DEFAULT_SOCIAL_LINKS.facebookUrl,
      whatsappUrl: env.publicSocialWhatsappUrl ?? DEFAULT_SOCIAL_LINKS.whatsappUrl,
    },
  };
}
