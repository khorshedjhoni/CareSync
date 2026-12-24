"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { Loader2, Upload } from "lucide-react";
import { toast } from "@/lib/toast";

import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { apiRequest, getApiErrorMessage } from "@/lib/api";
import type { AuthUser } from "@/lib/auth-types";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const ACCEPTED_AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

type AuthResponse = {
  user: AuthUser;
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read the selected image."));
      }
    };
    reader.onerror = () => {
      reject(new Error("Could not read the selected image."));
    };
    reader.readAsDataURL(file);
  });
}

export function AvatarCard({ user }: { user: AuthUser }) {
  const { applyUser } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setFileError(null);

    if (!file) {
      setSelectedFile(null);
      return;
    }

    if (!ACCEPTED_AVATAR_TYPES.has(file.type)) {
      setSelectedFile(null);
      setFileError("Choose a JPEG, PNG, or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size === 0) {
      setSelectedFile(null);
      setFileError("The selected image is empty.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setSelectedFile(null);
      setFileError("Profile photo must be 2 MB or smaller.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
  }

  async function handleUpload() {
    if (!selectedFile || uploading) {
      return;
    }

    setUploading(true);
    setFileError(null);

    try {
      const imageDataUrl = await readFileAsDataUrl(selectedFile);
      const data = await apiRequest<AuthResponse>("/api/profile/avatar", {
        method: "POST",
        body: JSON.stringify({ imageDataUrl }),
      });

      applyUser(data.user);
      setSelectedFile(null);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
      toast.success("Profile photo updated.");
    } catch (error) {
      const message = getApiErrorMessage(
        error,
        "We couldn't upload your profile photo. Please try again.",
      );
      setFileError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  }

  return (
    <section
      aria-labelledby="profile-photo-title"
      className="rounded-[2rem] border border-border bg-card p-6 shadow-[0_28px_70px_-40px_color-mix(in_oklch,var(--shadow-color)_45%,transparent)]"
    >
      <div className="flex items-start gap-4">
        <UserAvatar user={user} className="size-20 text-xl ring-2 ring-primary/10" />
        <div className="min-w-0">
          <h2
            id="profile-photo-title"
            className="font-heading text-xl leading-tight tracking-[-0.02em] text-foreground"
          >
            Profile photo
          </h2>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
            Use a JPEG, PNG, or WebP image up to 2 MB. Uploads are handled by
            ImgBB and the returned HTTPS link is stored on your account.
          </p>
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <div className="space-y-2">
          <label
            htmlFor="profile-avatar-input"
            className="block text-sm font-semibold text-foreground"
          >
            Choose image
          </label>
          <input
            ref={inputRef}
            id="profile-avatar-input"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            disabled={uploading}
            aria-invalid={Boolean(fileError)}
            aria-describedby={
              fileError
                ? "profile-avatar-error profile-avatar-hint"
                : "profile-avatar-hint"
            }
            className="block w-full cursor-pointer rounded-xl border border-input bg-background px-3 py-2 text-sm text-muted-foreground transition-[border-color,box-shadow] file:mr-3 file:rounded-full file:border-0 file:bg-primary/10 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-primary hover:file:bg-primary/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
          />
          {selectedFile && (
            <p id="profile-avatar-hint" className="text-xs leading-5 text-muted-foreground">
              Selected: {selectedFile.name} ({formatFileSize(selectedFile.size)})
            </p>
          )}
          {fileError && (
            <p
              id="profile-avatar-error"
              role="alert"
              className="text-sm leading-6 text-destructive"
            >
              {fileError}
            </p>
          )}
        </div>

        <Button
          type="button"
          onClick={() => {
            void handleUpload();
          }}
          disabled={!selectedFile || uploading}
          aria-busy={uploading}
          className="w-full sm:w-auto"
        >
          {uploading ? (
            <>
              <Loader2 className="animate-spin" aria-hidden="true" />
              Uploading…
            </>
          ) : (
            <>
              <Upload aria-hidden="true" />
              Upload photo
            </>
          )}
        </Button>
      </div>
    </section>
  );
}
