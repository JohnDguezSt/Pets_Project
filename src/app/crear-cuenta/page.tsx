import type { Metadata } from "next";
import { SignUpForm } from "@/features/auth/SignUpForm";
import { getMessages } from "@/i18n";

export const metadata: Metadata = { title: getMessages().auth.signUp.title };

export default function SignUpPage() {
  return <SignUpForm />;
}
