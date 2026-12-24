"use client";

import { useState, type FormEvent } from "react";
import { CircleAlert, Loader2, Save } from "lucide-react";
import { toast } from "@/lib/toast";

import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  apiRequest,
  getApiErrorField,
  getApiErrorMessage,
} from "@/lib/api";
import type { AuthUser, ProfileUpdateInput } from "@/lib/auth-types";

const PROFILE_FIELDS = new Set(["name", "bio", "phone"]);

type AuthResponse = {
  user: AuthUser;
};

export function ProfileDetailsForm({ user }: { user: AuthUser }) {
  const { applyUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio ?? "");
  const [phone, setPhone] = useState(user.phone ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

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

  function updatePhone(value: string) {
    setPhone(value);
    setFormError(null);
    clearFieldError("phone");
  }

  function updateBio(value: string) {
    setBio(value);
    setFormError(null);
    clearFieldError("bio");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    const trimmedName = name.trim();
    if (Array.from(trimmedName).length < 2) {
      setFieldErrors({ name: "Name must be between 2 and 100 characters long." });
      setSubmitting(false);
      return;
    }

    const trimmedBio = bio.trim();
    const trimmedPhone = phone.trim();
    const input: ProfileUpdateInput = {
      name: trimmedName,
      bio: trimmedBio ? trimmedBio : null,
      phone: trimmedPhone ? trimmedPhone : null,
    };

    try {
      const data = await apiRequest<AuthResponse>("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(input),
      });

      applyUser(data.user);
      setName(data.user.name);
      setBio(data.user.bio ?? "");
      setPhone(data.user.phone ?? "");
      toast.success("Profile updated.");
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't update your profile. Please try again.",
      );
      const field = getApiErrorField(error);

      if (field && PROFILE_FIELDS.has(field)) {
        setFieldErrors({ [field]: message });
      } else {
        setFormError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const nameError = fieldErrors.name;
  const bioError = fieldErrors.bio;
  const phoneError = fieldErrors.phone;
  const bioLength = Array.from(bio).length;

  return (
    <section
      aria-labelledby="profile-details-title"
      className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8"
    >
      <div className="border-b border-border pb-5">
        <h2
          id="profile-details-title"
          className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
        >
          Personal information
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          Update the details shown on your CareSync profile. Your name, bio,
          and phone number are the only fields you can change here.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {formError && (
          <div
            id="profile-form-error"
            role="alert"
            className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{formError}</p>
          </div>
        )}

        <div className="space-y-2">
          <label
            htmlFor="profile-email"
            className="block text-sm font-semibold text-foreground"
          >
            Email address
          </label>
          <Input
            id="profile-email"
            type="email"
            value={user.email}
            readOnly
            disabled
            aria-describedby="profile-email-hint"
          />
          <p
            id="profile-email-hint"
            className="text-xs leading-5 text-muted-foreground"
          >
            Your sign-in email cannot be changed from this page.
          </p>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="profile-name"
            className="block text-sm font-semibold text-foreground"
          >
            Full name
          </label>
          <Input
            id="profile-name"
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
            aria-describedby={nameError ? "profile-name-error" : undefined}
          />
          {nameError && (
            <p
              id="profile-name-error"
              className="text-sm leading-6 text-destructive"
            >
              {nameError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="profile-phone"
            className="block text-sm font-semibold text-foreground"
          >
            Phone number{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <Input
            id="profile-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+880 1XXXXXXXXX"
            maxLength={30}
            value={phone}
            onChange={(event) => updatePhone(event.target.value)}
            aria-invalid={Boolean(phoneError)}
            aria-describedby={
              phoneError ? "profile-phone-error profile-phone-hint" : "profile-phone-hint"
            }
          />
          <p
            id="profile-phone-hint"
            className="text-xs leading-5 text-muted-foreground"
          >
            Use digits, spaces, and + ( ) - . only, with 6 to 15 digits.
          </p>
          {phoneError && (
            <p
              id="profile-phone-error"
              className="text-sm leading-6 text-destructive"
            >
              {phoneError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-4">
            <label
              htmlFor="profile-bio"
              className="block text-sm font-semibold text-foreground"
            >
              Bio{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <span
              id="profile-bio-count"
              className="text-xs text-muted-foreground"
            >
              {bioLength}/500
            </span>
          </div>
          <textarea
            id="profile-bio"
            name="bio"
            rows={5}
            maxLength={500}
            placeholder="Share a short introduction about yourself."
            value={bio}
            onChange={(event) => updateBio(event.target.value)}
            aria-invalid={Boolean(bioError)}
            aria-describedby={
              bioError
                ? "profile-bio-error profile-bio-count"
                : "profile-bio-count"
            }
            className="flex min-h-28 w-full resize-y rounded-xl border border-input bg-background px-3.5 py-3 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:text-sm"
          />
          {bioError && (
            <p
              id="profile-bio-error"
              className="text-sm leading-6 text-destructive"
            >
              {bioError}
            </p>
          )}
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full sm:w-auto"
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Saving…
            </>
          ) : (
            <>
              <Save aria-hidden="true" />
              Save changes
            </>
          )}
        </Button>
      </form>
    </section>
  );
}
