"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, Loader2 } from "lucide-react";
import { toast } from "@/lib/toast";

import { useAuth } from "@/components/auth/auth-provider";
import { AuthDivider } from "@/components/auth/auth-divider";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import {
  getApiErrorField,
  getApiErrorMessage,
} from "@/lib/api";
import { resolvePostAuthRedirect } from "@/lib/auth-redirect";

type LoginFormProps = {
  oauthErrorMessage?: string | null;
  redirectTo?: string;
};

export function LoginForm({
  oauthErrorMessage = null,
  redirectTo = "/",
}: LoginFormProps) {
  const { login, status, user } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (status === "authenticated" && user) {
      router.replace(resolvePostAuthRedirect(user.role, redirectTo));
    }
  }, [status, user, router, redirectTo]);

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!(field in current)) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function updateEmail(value: string) {
    setEmail(value);
    setFormError(null);
    clearFieldError("email");
  }

  function updatePassword(value: string) {
    setPassword(value);
    setFormError(null);
    clearFieldError("password");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const user = await login({ email: email.trim(), password });
      toast.success(`Welcome back, ${user.name}.`);
      router.replace(resolvePostAuthRedirect(user.role, redirectTo));
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't sign you in. Please try again.",
      );
      const field = getApiErrorField(error);

      if (field === "email" || field === "password") {
        setFieldErrors({ [field]: message });
      } else {
        setFormError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "authenticated") {
    return (
      <div role="status" className="py-8 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
        </span>
        <h2 className="mt-5 font-heading text-2xl text-foreground">
          You&apos;re already signed in.
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Taking you to your requested page.
        </p>
      </div>
    );
  }

  const emailError = fieldErrors.email;
  const passwordError = fieldErrors.password;

  return (
    <div>
      <div className="border-b border-border pb-6">
        <h2 className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground sm:text-3xl">
          Sign in to your account
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Use Google or enter the email address and password you used to
          register.
        </p>
      </div>

      <div className="mt-6 space-y-4">
        {oauthErrorMessage && (
          <div
            id="login-oauth-error"
            role="alert"
            className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{oauthErrorMessage}</p>
          </div>
        )}

        <GoogleSignInButton returnTo={redirectTo} />
        <AuthDivider label="or sign in with email" />
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        {formError && (
          <div
            id="login-form-error"
            role="alert"
            className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{formError}</p>
          </div>
        )}

        <div className="space-y-2">
          <label
            htmlFor="login-email"
            className="block text-sm font-semibold text-foreground"
          >
            Email address
          </label>
          <Input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={email}
            onChange={(event) => updateEmail(event.target.value)}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "login-email-error" : undefined}
          />
          {emailError && (
            <p
              id="login-email-error"
              className="text-sm leading-6 text-destructive"
            >
              {emailError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="login-password"
            className="block text-sm font-semibold text-foreground"
          >
            Password
          </label>
          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            required
            value={password}
            onChange={(event) => updatePassword(event.target.value)}
            aria-invalid={Boolean(passwordError)}
            aria-describedby={passwordError ? "login-password-error" : undefined}
          />
          {passwordError && (
            <p
              id="login-password-error"
              className="text-sm leading-6 text-destructive"
            >
              {passwordError}
            </p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Signing in…
            </>
          ) : (
            <>
              Sign in
              <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 border-t border-border pt-6 text-center text-sm leading-6 text-muted-foreground">
        New to CareSync?{" "}
        <Link
          href="/register"
          className="font-semibold text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
