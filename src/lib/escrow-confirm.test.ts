import { describe, expect, it } from "vitest";
import { isEscrowAlreadyFunded, validateEscrowStripeSession } from "./escrow-confirm";

describe("isEscrowAlreadyFunded", () => {
  it("recognizes funded, submitted, and released milestones as already funded", () => {
    expect(isEscrowAlreadyFunded("funded")).toBe(true);
    expect(isEscrowAlreadyFunded("submitted")).toBe(true);
    expect(isEscrowAlreadyFunded("released")).toBe(true);
    expect(isEscrowAlreadyFunded("pending_funding")).toBe(false);
    expect(isEscrowAlreadyFunded("pending")).toBe(false);
    expect(isEscrowAlreadyFunded(null)).toBe(false);
  });
});

describe("validateEscrowStripeSession", () => {
  const baseInput = {
    milestoneId: "ms-123",
    userId: "user-abc",
    expectedAmount: 1250,
    expectedCurrency: "USD",
  };

  it("accepts a matching paid escrow milestone session", () => {
    const res = validateEscrowStripeSession({
      ...baseInput,
      session: {
        id: "cs_test_1",
        payment_status: "paid",
        amount_total: 125000,
        currency: "usd",
        client_reference_id: "user-abc",
        metadata: {
          kind: "escrow_milestone",
          milestone_id: "ms-123",
          client_user_id: "user-abc",
        },
      },
    });
    expect(res).toEqual({ ok: true });
  });

  it("rejects mismatched milestone, non-escrow kind, wrong client, currency mismatch, and underpayment", () => {
    expect(
      validateEscrowStripeSession({
        ...baseInput,
        session: {
          payment_status: "paid",
          metadata: { kind: "subscription", milestone_id: "ms-123" },
        },
      }),
    ).toMatchObject({ ok: false, status: 400 });

    expect(
      validateEscrowStripeSession({
        ...baseInput,
        session: {
          payment_status: "paid",
          metadata: { kind: "escrow_milestone", milestone_id: "ms-other", client_user_id: "user-abc" },
        },
      }),
    ).toMatchObject({ ok: false, status: 403 });

    expect(
      validateEscrowStripeSession({
        ...baseInput,
        session: {
          payment_status: "paid",
          metadata: { kind: "escrow_milestone", milestone_id: "ms-123", client_user_id: "user-other" },
        },
      }),
    ).toMatchObject({ ok: false, status: 403 });

    expect(
      validateEscrowStripeSession({
        ...baseInput,
        session: {
          payment_status: "paid",
          amount_total: 50000,
          currency: "usd",
          metadata: { kind: "escrow_milestone", milestone_id: "ms-123", client_user_id: "user-abc" },
        },
      }),
    ).toMatchObject({ ok: false, status: 400 });

    expect(
      validateEscrowStripeSession({
        ...baseInput,
        session: {
          payment_status: "paid",
          amount_total: 125000,
          currency: "eur",
          metadata: { kind: "escrow_milestone", milestone_id: "ms-123", client_user_id: "user-abc" },
        },
      }),
    ).toMatchObject({ ok: false, status: 400 });
  });

  it("returns pending state (200) when Stripe payment_status is not paid yet", () => {
    const res = validateEscrowStripeSession({
      ...baseInput,
      session: {
        payment_status: "unpaid",
        metadata: { kind: "escrow_milestone", milestone_id: "ms-123", client_user_id: "user-abc" },
      },
    });
    expect(res).toMatchObject({ ok: false, status: 200 });
  });
});
