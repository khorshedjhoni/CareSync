const OAUTH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  oauth_cancelled:
    "Google sign-in was cancelled. You can try again whenever you're ready.",
  oauth_not_configured:
    "Google sign-in is not available right now. Please use email and password or try again later.",
  oauth_session_expired:
    "Your Google sign-in session expired or could not be verified. Please try again.",
  oauth_email_conflict:
    "An account with this email already exists. Sign in with your email and password instead.",
  account_suspended:
    "This account is not active. Please contact CareSync support for help.",
  oauth_not_allowed:
    "Google sign-in is not available for this account.",
  rate_limited:
    "Too many sign-in attempts. Please wait a few minutes and try again.",
  oauth_failed:
    "We couldn't sign you in with Google. Please try again.",
};

export function getOAuthErrorMessage(
  code: string | null | undefined,
): string | null {
  if (!code) {
    return null;
  }

  return OAUTH_ERROR_MESSAGES[code] ?? OAUTH_ERROR_MESSAGES.oauth_failed;
}
