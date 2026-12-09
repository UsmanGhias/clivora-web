import { NextRequest, NextResponse } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { requireAdminServiceConfig } from "@/lib/admin-service";
import {
  isEscrowAlreadyFunded,
  type StripeCheckoutSessionShape,
  validateEscrowStripeSession,
} from "@/lib/escrow-confirm";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const STRIPE_ENABLED = process.env.STRIPE_ENABLED === "true";

/**
 * Idempotently confirms a Stripe Checkout Session after client redirect so the
 * escrow checkout page updates immediately without waiting on webhook delivery.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    milestoneId?: string;
    sessionId?: string;
  } | null;
  const milestoneId = String(body?.milestoneId ?? "").trim();
  const sessionId = String(body?.sessionId ?? "").trim();

  if (!milestoneId) {
    return NextResponse.json({ error: "milestoneId is required" }, { status: 400 });
  }

  let adminCfg: { url: string; serviceRoleKey: string };
  try {
    adminCfg = requireAdminServiceConfig();
  } catch {
    return NextResponse.json({ error: "Payment service unavailable" }, { status: 503 });
  }
  const admin = createAdminClient(adminCfg.url, adminCfg.serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: ms, error: msErr } = await admin
    .from("connect_milestones")
    .select("id, amount, currency, status, client_user_id")
    .eq("id", milestoneId)
    .maybeSingle();

  if (msErr || !ms) {
    return NextResponse.json({ error: "Milestone not found" }, { status: 404 });
  }
  if (ms.client_user_id !== user.id) {
    return NextResponse.json(
      { error: "Only the hiring client may confirm escrow funding." },
      { status: 403 },
    );
  }

  if (isEscrowAlreadyFunded(ms.status)) {
    return NextResponse.json({
      ok: true,
      funded: true,
      deduplicated: true,
      status: ms.status,
    });
  }

  if (!sessionId) {
    return NextResponse.json({
      ok: true,
      funded: false,
      status: ms.status,
    });
  }

  if (!STRIPE_ENABLED || !STRIPE_SECRET_KEY) {
    return NextResponse.json(
      { error: "Escrow payment gateway (Stripe) is not configured." },
      { status: 503 },
    );
  }

  try {
    const stripeRes = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${STRIPE_SECRET_KEY}`,
        },
        cache: "no-store",
      },
    );

    if (!stripeRes.ok) {
      const errJson = (await stripeRes.json().catch(() => ({}))) as {
        error?: { message?: string };
      };
      return NextResponse.json(
        { error: errJson.error?.message || "Unable to verify Stripe checkout session." },
        { status: 400 },
      );
    }

    const session = (await stripeRes.json()) as StripeCheckoutSessionShape;
    const check = validateEscrowStripeSession({
      session,
      milestoneId,
      userId: user.id,
      expectedAmount: Number(ms.amount ?? 0),
      expectedCurrency: String(ms.currency || "USD"),
    });

    if (!check.ok) {
      if (check.status === 200) {
        return NextResponse.json({
          ok: true,
          funded: false,
          paymentStatus: session.payment_status ?? "unpaid",
          status: ms.status,
        });
      }
      return NextResponse.json({ error: check.error }, { status: check.status });
    }

    const { error: escrowErr } = await admin.rpc("connect_transition_milestone", {
      p_milestone_id: milestoneId,
      p_status: "funded",
    });
    if (escrowErr) {
      throw new Error(escrowErr.message);
    }

    await admin.from("clivora_events").insert({
      event_type: "escrow_confirm",
      user_email: user.email ?? "",
      plan: "escrow",
      amount: Number(ms.amount ?? 0),
      source: "stripe_escrow_confirm",
      payload: {
        milestone_id: milestoneId,
        session_id: sessionId,
        client_user_id: user.id,
      },
    });

    return NextResponse.json({
      ok: true,
      funded: true,
      status: "funded",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Escrow confirmation failed" },
      { status: 500 },
    );
  }
}
