import { REPORT_REQUEST_URL } from "@/constants";
import { fetchWithAuth } from "./fetchWithAuth";

/** Language the report is written in, as sent to the backend. */
export type ReportLanguage = "en" | "id";

/**
 * Asks the backend to build the map report and email it to the logged-in user.
 * Returns the address it will be sent to. Throws UnauthorizedError when logged
 * out, or an Error with the backend's message (empty when there is none).
 */
export const requestReport = async (
  sessionId: string,
  language: ReportLanguage,
): Promise<string> => {
  const response = await fetchWithAuth(REPORT_REQUEST_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    // `language` is for the backend to write the report in; a backend that
    // does not know it yet only uses it for the email.
    body: JSON.stringify({ session_id: sessionId, language }),
  });

  const json = await response.json().catch(() => null);
  if (!response.ok) {
    // The backend puts its message under `error`.
    throw new Error(json?.error?.message || json?.message || "");
  }

  return json?.email ?? "";
};
