import { Button } from "@/components/ui/button";

type GoogleSignInButtonProps = {
  label?: string;
  returnTo?: string;
};

export function GoogleSignInButton({
  label = "Continue with Google",
  returnTo = "/",
}: GoogleSignInButtonProps) {
  const href =
    returnTo && returnTo !== "/"
      ? `/api/auth/google?returnTo=${encodeURIComponent(returnTo)}`
      : "/api/auth/google";

  return (
    <Button
      asChild
      variant="outline"
      size="lg"
      className="w-full bg-background/80 font-semibold"
    >
      <a href={href}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0">
          <path
            fill="#4285F4"
            d="M21.35 12.2c0-.64-.06-1.25-.16-1.84H12v3.48h5.25a4.5 4.5 0 0 1-1.95 2.95v2.45h3.16c1.85-1.7 2.89-4.21 2.89-7.04Z"
          />
          <path
            fill="#34A853"
            d="M12 21.6c2.64 0 4.85-.87 6.46-2.36l-3.16-2.45c-.88.59-2 .93-3.3.93-2.54 0-4.69-1.71-5.46-4.02H3.28v2.52A9.72 9.72 0 0 0 12 21.6Z"
          />
          <path
            fill="#FBBC05"
            d="M6.54 13.7a5.83 5.83 0 0 1 0-3.72V7.46H3.28a9.75 9.75 0 0 0 0 8.76l3.26-2.52Z"
          />
          <path
            fill="#EA4335"
            d="M12 6.27c1.44 0 2.72.49 3.73 1.46l2.8-2.8C16.84 3.36 14.64 2.4 12 2.4a9.72 9.72 0 0 0-8.72 5.06l3.26 2.52C7.31 7.98 9.46 6.27 12 6.27Z"
          />
        </svg>
        {label}
      </a>
    </Button>
  );
}
