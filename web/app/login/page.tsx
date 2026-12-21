import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { getOAuthErrorMessage } from "@/lib/oauth-errors";

export const metadata: Metadata = {
  title: "Sign in",
  description:
    "Sign in to your CareSync account to continue managing your care.",
};

type LoginPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const rawOAuthError = params.oauthError;
  const oauthErrorMessage = getOAuthErrorMessage(
    typeof rawOAuthError === "string" ? rawOAuthError : null,
  );

  return (
    <AuthShell
      eyebrow="Secure access"
      title="Welcome back to CareSync."
      description="Sign in to pick up where you left off. Your account keeps your role, contact details, and future care activity together in one place."
      points={[
        "Use Google sign-in or your email and password.",
        "Passwords are verified against secure hashes, never stored as plain text.",
        "Sessions are kept in protected cookies that page scripts cannot read.",
        "Sign-in attempts are limited to help protect your account.",
      ]}
    >
      <LoginForm oauthErrorMessage={oauthErrorMessage} />
    </AuthShell>
  );
}
