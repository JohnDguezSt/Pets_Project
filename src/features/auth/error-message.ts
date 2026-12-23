import { getMessages } from "@/i18n";

const t = getMessages().auth;

/** Traduce los códigos de Supabase Auth a mensajes para la persona. */
export function authErrorMessage(code: string | undefined): string {
  switch (code) {
    case "invalid_credentials":
      return t.errors.invalidCredentials;
    case "email_not_confirmed":
      return t.errors.emailNotConfirmed;
    case "weak_password":
      return t.errors.weakPassword;
    case "same_password":
      return t.errors.samePassword;
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return t.errors.rateLimited;
    case "otp_expired":
    case "flow_state_expired":
      return t.errors.linkInvalid;
    case "flow_state_not_found":
    case "bad_code_verifier":
    case "pkce_code_verifier_not_found":
      return t.errors.otherBrowser;
    default:
      return t.errors.unexpected;
  }
}
