import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = {
  title: "Create account",
  description:
    "Create a Patient or Doctor CareSync account to get started.",
};

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Join CareSync"
      title="Create the account that fits your role."
      description="Patients can use CareSync to find and book care. Doctors register a professional account and complete verification before offering appointments."
      points={[
        "Continue with Google to create a Patient account; Google never creates an Admin account.",
        "Choose a Patient or Doctor account. Public admin registration is not available.",
        "Use at least 6 characters with uppercase and lowercase letters for your password.",
        "Add an optional HTTPS profile image link. CareSync stores the link without fetching it.",
      ]}
    >
      <RegisterForm />
    </AuthShell>
  );
}
