import type { Metadata } from "next";
import { ResetRequestForm } from "@/features/auth/ResetRequestForm";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().auth.reset.title };

export default function ResetRequestPage() {
  return <ResetRequestForm />;
}
