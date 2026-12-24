"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  Loader2,
  Stethoscope,
  UserRound,
} from "lucide-react";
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
import type { RegisterInput, RegisterRole } from "@/lib/auth-types";
import { cn } from "@/lib/utils";

const roleOptions: ReadonlyArray<{
  value: RegisterRole;
  label: string;
  description: string;
  icon: typeof UserRound;
}> = [
  {
    value: "PATIENT",
    label: "Patient",
    description: "Book appointments and manage your care.",
    icon: UserRound,
  },
  {
    value: "DOCTOR",
    label: "Doctor",
    description: "Register a professional account for verification.",
    icon: Stethoscope,
  },
];

const REGISTER_FIELDS = new Set([
  "name",
  "email",
  "password",
  "role",
  "profileImageUrl",
]);

export function RegisterForm() {
  const { register, status } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<RegisterRole>("PATIENT");
  const [profileImageUrl, setProfileImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (status === "authenticated") {
      router.replace("/");
    }
  }, [status, router]);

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

  function updateName(value: string) {
    setName(value);
    setFormError(null);
    clearFieldError("name");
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

  function updateProfileImageUrl(value: string) {
    setProfileImageUrl(value);
    setFormError(null);
    clearFieldError("profileImageUrl");
  }

  function updateRole(value: RegisterRole) {
    setRole(value);
    setFormError(null);
    clearFieldError("role");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const input: RegisterInput = {
      name: name.trim(),
      email: email.trim(),
      password,
      role,
    };
    const trimmedImageUrl = profileImageUrl.trim();
    if (trimmedImageUrl) {
      input.profileImageUrl = trimmedImageUrl;
    }

    try {
      const user = await register(input);
      toast.success(`Account created. Welcome to CareSync, ${user.name}.`);
      router.replace("/");
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't create your account. Please try again.",
      );
      const field = getApiErrorField(error);

      if (field && REGISTER_FIELDS.has(field)) {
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
          Taking you back to the home page.
        </p>
      </div>
    );
  }

  const nameError = fieldErrors.name;
  const emailError = fieldErrors.email;
  const passwordError = fieldErrors.password;
  const roleError = fieldErrors.role;
  const imageUrlError = fieldErrors.profileImageUrl;

  return (
    <div>
      <div className="border-b border-border pb-6">
        <h2 className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground sm:text-3xl">
          Create your account
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Join with Google as a Patient, or choose an account type and fill in
          your details below.
        </p>
      </div>

      <div className="mt-6 space-y-3">
        <GoogleSignInButton label="Sign up with Google" />
        <p className="text-xs leading-5 text-muted-foreground">
          Google sign-in creates a Patient account. To join as a Doctor, create
          an account below and complete verification before offering
          appointments.
        </p>
        <AuthDivider label="or register with email" />
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-5">
        {formError && (
          <div
            id="register-form-error"
            role="alert"
            className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{formError}</p>
          </div>
        )}

        <fieldset aria-describedby={roleError ? "register-role-error" : undefined}>
          <legend className="text-sm font-semibold text-foreground">
            Account type
          </legend>
          <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
            {roleOptions.map((option) => {
              const Icon = option.icon;
              const selected = role === option.value;

              return (
                <label
                  key={option.value}
                  className={cn(
                    "relative flex cursor-pointer gap-3 rounded-2xl border p-4 transition-[border-color,background-color,box-shadow] duration-200 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring",
                    selected
                      ? "border-primary bg-accent/45 shadow-sm shadow-primary/10"
                      : "border-border bg-background/65 hover:border-primary/30 hover:bg-accent/25",
                  )}
                >
                  <input
                    type="radio"
                    name="role"
                    value={option.value}
                    checked={selected}
                    onChange={() => updateRole(option.value)}
                    className="sr-only"
                  />
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-xl",
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary text-primary",
                    )}
                  >
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      {option.label}
                      {selected && (
                        <CheckCircle2
                          className="size-4 text-primary"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {roleError && (
            <p
              id="register-role-error"
              role="alert"
              className="mt-2 text-sm leading-6 text-destructive"
            >
              {roleError}
            </p>
          )}
        </fieldset>

        <div className="space-y-2">
          <label
            htmlFor="register-name"
            className="block text-sm font-semibold text-foreground"
          >
            Full name
          </label>
          <Input
            id="register-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(event) => updateName(event.target.value)}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? "register-name-error" : undefined}
          />
          {nameError && (
            <p
              id="register-name-error"
              className="text-sm leading-6 text-destructive"
            >
              {nameError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="register-email"
            className="block text-sm font-semibold text-foreground"
          >
            Email address
          </label>
          <Input
            id="register-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={email}
            onChange={(event) => updateEmail(event.target.value)}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "register-email-error" : undefined}
          />
          {emailError && (
            <p
              id="register-email-error"
              className="text-sm leading-6 text-destructive"
            >
              {emailError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="register-password"
            className="block text-sm font-semibold text-foreground"
          >
            Password
          </label>
          <PasswordInput
            id="register-password"
            name="password"
            autoComplete="new-password"
            placeholder="Create a password"
            required
            minLength={6}
            value={password}
            onChange={(event) => updatePassword(event.target.value)}
            aria-invalid={Boolean(passwordError)}
            aria-describedby={
              passwordError
                ? "register-password-error register-password-hint"
                : "register-password-hint"
            }
          />
          <p
            id="register-password-hint"
            className="text-xs leading-5 text-muted-foreground"
          >
            At least 6 characters, including one uppercase and one lowercase
            letter.
          </p>
          {passwordError && (
            <p
              id="register-password-error"
              className="text-sm leading-6 text-destructive"
            >
              {passwordError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="register-profile-image"
            className="block text-sm font-semibold text-foreground"
          >
            Profile image URL{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Input
            id="register-profile-image"
            name="profileImageUrl"
            type="url"
            inputMode="url"
            autoComplete="url"
            placeholder="https://example.com/photo.jpg"
            value={profileImageUrl}
            onChange={(event) => updateProfileImageUrl(event.target.value)}
            aria-invalid={Boolean(imageUrlError)}
            aria-describedby={
              imageUrlError
                ? "register-profile-image-error register-profile-image-hint"
                : "register-profile-image-hint"
            }
          />
          <p
            id="register-profile-image-hint"
            className="text-xs leading-5 text-muted-foreground"
          >
            Use a direct HTTPS image link. CareSync does not fetch or verify
            this image.
          </p>
          {imageUrlError && (
            <p
              id="register-profile-image-error"
              className="text-sm leading-6 text-destructive"
            >
              {imageUrlError}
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
              Creating account…
            </>
          ) : (
            <>
              Create account
              <ArrowRight aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 border-t border-border pt-6 text-center text-sm leading-6 text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-primary underline-offset-4 transition-colors hover:text-primary/80 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
