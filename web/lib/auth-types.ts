export type UserRole = "PATIENT" | "DOCTOR" | "ADMIN";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  accountStatus: "Active" | "Suspended";
  bio: string | null;
  phone: string | null;
  profileImageUrl: string | null;
};

export type ProfileUpdateInput = {
  name?: string;
  bio?: string | null;
  phone?: string | null;
};

export type RegisterRole = "PATIENT" | "DOCTOR";

export type LoginInput = {
  email: string;
  password: string;
};

export type RegisterInput = {
  name: string;
  email: string;
  password: string;
  role: RegisterRole;
  profileImageUrl?: string | null;
};

export const ROLE_LABELS: Record<UserRole, string> = {
  PATIENT: "Patient",
  DOCTOR: "Doctor",
  ADMIN: "Administrator",
};

export function getInitials(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return initials || "?";
}
