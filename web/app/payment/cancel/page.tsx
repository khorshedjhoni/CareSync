import type { Metadata } from "next";

import { PaymentStatusPage } from "@/components/payments/payment-status-page";

export const metadata: Metadata = {
  title: "Checkout cancelled",
  description: "Backend-verified CareSync payment and appointment status.",
};

type PageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function PaymentCancelPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const appointmentId =
    typeof params.appointmentId === "string" ? params.appointmentId : null;

  return (
    <PaymentStatusPage
      appointmentId={appointmentId}
      sessionId={null}
      variant="cancel"
    />
  );
}
