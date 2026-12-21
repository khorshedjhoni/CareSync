import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to your CareSync account to continue managing your care.",
};

export default function LoginPage() {
  return (
    <AuthShell
      eyebrow="Secure access"
      title="Welcome back to CareSync."
      description="Sign in to pick up where you left off. Your account keeps your role, contact details, and future care activity together in one place."
      points={[
        "Passwords are verified against secure hashes, never stored as plain text.",
        "Sessions are kept in protected cookies that page scripts cannot read.",
        "Sign-in attempts are limited to help protect your account.",
      ]}
    >
      <LoginForm />
    </AuthShell>
  );
}
