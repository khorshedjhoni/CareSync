import type { Metadata } from "next";

import { PatientDashboard } from "@/components/patient-dashboard/patient-dashboard";
import { DashboardHashScroll } from "@/components/dashboard/dashboard-hash-scroll";

export const metadata: Metadata = {
  title: "Patient dashboard",
  description: "View appointments, payment history, and manage pending bookings.",
};

export default function PatientDashboardPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <DashboardHashScroll />
      <PatientDashboard />
    </main>
  );
}
