const E164_RE = /^\+[1-9]\d{7,14}$/;
const UK_LOCAL_RE = /^0\d{9,10}$/;

/** Normalizes to E.164 (e.g. "+447123456789") or returns null if invalid.
 * Accepts E.164 directly, and normalizes UK local mobile/landline numbers
 * (leading 0) to +44 for hackathon ergonomics. */
export function normalizePhoneNumber(raw: string): string | null {
  const compact = raw.trim().replace(/[\s\-()]/g, "");
  if (!compact) return null;

  const candidate = UK_LOCAL_RE.test(compact) ? `+44${compact.slice(1)}` : compact;
  return E164_RE.test(candidate) ? candidate : null;
}
