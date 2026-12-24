"use client";

import { useState, type FormEvent } from "react";
import { CircleAlert, Loader2, Send } from "lucide-react";
import { toast } from "@/lib/toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  apiRequest,
  getApiErrorField,
  getApiErrorMessage,
} from "@/lib/api";
import type { SupportTicketResponse } from "@/lib/api-types";

type ContactFormValues = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

type FieldErrors = Partial<Record<keyof ContactFormValues, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateContactForm(values: ContactFormValues): FieldErrors {
  const errors: FieldErrors = {};

  if (values.name.trim().length < 2 || values.name.trim().length > 100) {
    errors.name = "Name must be between 2 and 100 characters long.";
  }

  if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  const subjectLength = values.subject.trim().length;
  if (subjectLength < 3 || subjectLength > 120) {
    errors.subject = "Subject must be between 3 and 120 characters long.";
  }

  const messageLength = values.message.trim().length;
  if (messageLength < 10 || messageLength > 2000) {
    errors.message = "Message must be between 10 and 2000 characters long.";
  }

  return errors;
}

export function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  function updateField(
    field: keyof ContactFormValues,
    value: string,
  ) {
    if (field === "name") {
      setName(value);
    } else if (field === "email") {
      setEmail(value);
    } else if (field === "subject") {
      setSubject(value);
    } else {
      setMessage(value);
    }
    setFormError(null);
    setFieldErrors((current) => {
      if (!(field in current)) {
        return current;
      }
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    const values: ContactFormValues = { name, email, subject, message };
    const errors = validateContactForm(values);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setFormError(null);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      await apiRequest<SupportTicketResponse>("/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: values.name.trim(),
          email: values.email.trim(),
          subject: values.subject.trim(),
          message: values.message.trim(),
        }),
      });
      toast.success("Your message has been sent.");
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't send your message. Please try again.",
      );
      const field = getApiErrorField(error);

      if (field && field in values) {
        setFieldErrors({ [field]: message });
      } else {
        setFormError(message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const nameError = fieldErrors.name;
  const emailError = fieldErrors.email;
  const subjectError = fieldErrors.subject;
  const messageError = fieldErrors.message;

  return (
    <section
      aria-labelledby="contact-form-title"
      className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)] sm:p-8"
    >
      <div className="border-b border-border pb-5">
        <h2
          id="contact-form-title"
          className="font-heading text-2xl leading-tight tracking-[-0.02em] text-foreground"
        >
          Send us a message
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          Share a question or report an issue. Your message is stored as a
          support ticket.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-5">
        {formError && (
          <div
            id="contact-form-error"
            role="alert"
            className="flex gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{formError}</p>
          </div>
        )}

        <div className="space-y-2">
          <label
            htmlFor="contact-name"
            className="block text-sm font-semibold text-foreground"
          >
            Name
          </label>
          <Input
            id="contact-name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            required
            maxLength={100}
            value={name}
            onChange={(event) => updateField("name", event.target.value)}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? "contact-name-error" : undefined}
          />
          {nameError && (
            <p
              id="contact-name-error"
              className="text-sm leading-6 text-destructive"
            >
              {nameError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="contact-email"
            className="block text-sm font-semibold text-foreground"
          >
            Email address
          </label>
          <Input
            id="contact-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
            value={email}
            onChange={(event) => updateField("email", event.target.value)}
            aria-invalid={Boolean(emailError)}
            aria-describedby={emailError ? "contact-email-error" : undefined}
          />
          {emailError && (
            <p
              id="contact-email-error"
              className="text-sm leading-6 text-destructive"
            >
              {emailError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="contact-subject"
            className="block text-sm font-semibold text-foreground"
          >
            Subject
          </label>
          <Input
            id="contact-subject"
            name="subject"
            type="text"
            placeholder="How can we help?"
            required
            maxLength={120}
            value={subject}
            onChange={(event) => updateField("subject", event.target.value)}
            aria-invalid={Boolean(subjectError)}
            aria-describedby={subjectError ? "contact-subject-error" : undefined}
          />
          {subjectError && (
            <p
              id="contact-subject-error"
              className="text-sm leading-6 text-destructive"
            >
              {subjectError}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <label
            htmlFor="contact-message"
            className="block text-sm font-semibold text-foreground"
          >
            Message
          </label>
          <textarea
            id="contact-message"
            name="message"
            rows={5}
            maxLength={2000}
            placeholder="Describe your question or issue."
            required
            value={message}
            onChange={(event) => updateField("message", event.target.value)}
            aria-invalid={Boolean(messageError)}
            aria-describedby={
              messageError ? "contact-message-error" : undefined
            }
            className="flex min-h-28 w-full resize-y rounded-xl border border-input bg-background px-3.5 py-3 text-base text-foreground shadow-sm shadow-black/[0.03] dark:shadow-black/40 transition-[border-color,box-shadow] duration-200 outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/15 sm:text-sm"
          />
          {messageError && (
            <p
              id="contact-message-error"
              className="text-sm leading-6 text-destructive"
            >
              {messageError}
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
              Sending…
            </>
          ) : (
            <>
              <Send aria-hidden="true" />
              Send message
            </>
          )}
        </Button>
      </form>
    </section>
  );
}
