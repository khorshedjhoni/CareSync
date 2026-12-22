import type { Metadata } from "next";

import { PaymentStatusPage } from "@/components/payments/payment-status-page";

export const metadata: Metadata = {
  title: "Payment status",
  description: "Backend-verified CareSync payment and appointment status.",
};

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function PaymentSuccessPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const appointmentId =
    typeof params.appointmentId === "string" ? params.appointmentId : null;
  const sessionId =
    typeof params.session_id === "string" ? params.session_id : null;

  return (
    <PaymentStatusPage
      appointmentId={appointmentId}
      sessionId={sessionId}
      variant="success"
    />
  );
}
