/**
 * "Accept Minty's terms to continue" (the T&C rework, 2026-12-02, fail closed): every Minty API
 * answers a person who still owes the Terms - or cannot be shown not to - with 403
 * `{code: "terms_acceptance_required"}` (minty-shared-py v0.30 `tokens.terms_owed_body`). The app
 * then takes the person to the acceptance panel: minty-web draws it on every page, so an app
 * outside the hub goes to accounts-api's `/entity`, which hands the browser to minty-web's company
 * list, where the panel opens. Once only: several calls are refused together.
 */

export const TERMS_ACCEPTANCE_REQUIRED = "terms_acceptance_required";

/** A refusal that means "accept the Terms first". */
export function isTermsOwed(status: number, body: unknown): boolean {
  return (
    status === 403 &&
    !!body &&
    typeof body === "object" &&
    (body as { code?: unknown }).code === TERMS_ACCEPTANCE_REQUIRED
  );
}

/** Where an app outside the hub sends the person: accounts-api's company list hand-off. */
export function termsPanelUrl(accountsApiUrl: string): string {
  return `${accountsApiUrl.replace(/\/+$/, "")}/entity`;
}

let sent = false;

/** Go to the acceptance panel at `url` - once; later refusals while on the way change nothing. */
export function goToTermsPanel(
  url: string,
  navigate: (url: string) => void = (to) => window.location.assign(to),
): void {
  if (sent || typeof window === "undefined") return;
  sent = true;
  navigate(url);
}

/** Tests only: forget that the panel was gone to. */
export function resetTermsOwedForTests(): void {
  sent = false;
}
