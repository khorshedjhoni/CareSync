import { AppError } from "../../lib/http-error.js";
import { getImgBbApiKey } from "../../lib/security-config.js";
import { parseOptionalHttpsUrl } from "../users/user.validation.js";
import type { ValidatedAvatar } from "./profile.validation.js";

const IMGBB_UPLOAD_URL = "https://api.imgbb.com/1/upload";
const UPLOAD_TIMEOUT_MS = 15_000;

type ImgBbResponse = {
  success?: unknown;
  data?: {
    url?: unknown;
  };
};

function uploadFailureError(): AppError {
  return new AppError(
    502,
    "AVATAR_UPLOAD_FAILED",
    "We couldn't upload your profile photo. Please try again.",
  );
}

export async function uploadAvatarToImgBb(
  avatar: ValidatedAvatar,
): Promise<string> {
  const apiKey = getImgBbApiKey();
  const form = new FormData();
  form.set("image", avatar.base64);

  let response: Response;
  try {
    response = await fetch(
      `${IMGBB_UPLOAD_URL}?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        body: form,
        cache: "no-store",
        signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
      },
    );
  } catch {
    console.error("ImgBB avatar upload request failed.");
    throw uploadFailureError();
  }

  let payload: unknown;
  try {
    payload = (await response.json()) as unknown;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    console.error(`ImgBB avatar upload returned HTTP ${response.status}.`);
    throw uploadFailureError();
  }

  const result =
    typeof payload === "object" && payload !== null
      ? (payload as ImgBbResponse)
      : null;

  if (
    !result ||
    result.success !== true ||
    typeof result.data?.url !== "string"
  ) {
    console.error("ImgBB avatar upload returned an unexpected response.");
    throw uploadFailureError();
  }

  let avatarUrl: string | null;
  try {
    avatarUrl = parseOptionalHttpsUrl(result.data.url);
  } catch {
    avatarUrl = null;
  }

  if (!avatarUrl) {
    console.error("ImgBB avatar upload returned an invalid HTTPS URL.");
    throw uploadFailureError();
  }

  return avatarUrl;
}
