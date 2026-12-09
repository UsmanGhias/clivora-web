import { toMinorUnits } from "@/lib/money";

export type StripeCheckoutSessionShape = {
  id?: string | null;
  payment_status?: string | null;
  amount_total?: number | null;
  currency?: string | null;
  client_reference_id?: string | null;
  metadata?: Record<string, string | undefined> | null;
};

const ALREADY_FUNDED_STATUSES = new Set(["funded", "submitted", "released"]);

/** Returns true when a milestone has already cleared escrow funding. */
export function isEscrowAlreadyFunded(status: string | null | undefined): boolean {
  return ALREADY_FUNDED_STATUSES.has(String(status ?? "").trim().toLowerCase());
}

/**
 * Validates a Stripe Checkout Session before transitioning a milestone to `funded`.
 * Fails closed on unpaid status, metadata mismatch, client mismatch, currency mismatch, or underpayment.
 */
export function validateEscrowStripeSession(input: {
  session: StripeCheckoutSessionShape;
  milestoneId: string;
  userId: string;
  expectedAmount: number;
  expectedCurrency: string;
}): { ok: true } | { ok: false; status: number; error: string } {
  const { session, milestoneId, userId, expectedAmount, expectedCurrency } = input;
  const meta = session.metadata ?? {};

  if (meta.kind !== "escrow_milestone") {
    return { ok: false, status: 400, error: "Checkout session is not an escrow milestone deposit." };
  }

  if (meta.milestone_id !== milestoneId) {
    return { ok: false, status: 403, error: "Checkout session does not match this milestone." };
  }

  const sessionOwner = meta.client_user_id || session.client_reference_id || "";
  if (sessionOwner && sessionOwner !== userId) {
    return { ok: false, status: 403, error: "Checkout session belongs to a different client account." };
  }

  if (session.payment_status !== "paid") {
    return { ok: false, status: 200, error: "Payment is still processing." };
  }

  const expectedMinor = toMinorUnits(expectedAmount);
  if (
    typeof session.amount_total === "number" &&
    expectedMinor > 0 &&
    session.amount_total < expectedMinor
  ) {
    return {
      ok: false,
      status: 400,
      error: "Paid amount is lower than the required milestone escrow deposit.",
    };
  }

  const normalizedExpectedCurrency = expectedCurrency.trim().toLowerCase() || "usd";
  const sessionCurrency = String(session.currency ?? "").trim().toLowerCase();
  if (sessionCurrency && sessionCurrency !== normalizedExpectedCurrency) {
    return {
      ok: false,
      status: 400,
      error: `Payment currency mismatch: expected ${normalizedExpectedCurrency.toUpperCase()}.`,
    };
  }

  return { ok: true };
}
