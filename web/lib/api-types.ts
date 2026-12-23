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

export type PublicConfigResponse = {
  config: PublicConfig;
};

export type PublicDepartment = {
  id: string;
  name: string;
  slug: string;
  description: string;
  ordering: number;
  active: boolean;
};

export type PublicCondition = {
  id: string;
  name: string;
  slug: string;
  description: string;
  departmentId: string | null;
  ordering: number;
  active: boolean;
};

export type SupportTicket = {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: "Open";
  createdAt: string;
};

export type SupportTicketResponse = {
  ticket: SupportTicket;
};
