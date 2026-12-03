"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Star,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { parseConnectCreditError } from "@/lib/connect-credits";
import {
  isProposalActionableByClient,
  proposalStatusLabel,
} from "@/lib/connect-proposals-shared";

interface ReviewProposalActionsProps {
  proposalId: string;
  initialStatus: string;
  freelancerName: string;
  amount: number;
  currency: string;
  peerId: string;
}

/**
 * One-click Shortlist / Accept & Fund Escrow / Decline controls for an authorized
 * hiring client opening a magic proposal review link.
 */
export function ReviewProposalActions({
  proposalId,
  initialStatus,
  freelancerName,
  amount,
  currency,
  peerId,
}: ReviewProposalActionsProps) {
  const router = useRouter();
  const [status, setStatus] = useState(initialStatus);
  const [busyAction, setBusyAction] = useState<"shortlist" | "accept" | "decline" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const actionable = isProposalActionableByClient(status);
  const isBusy = busyAction !== null || pending;
  const directMessagesHref = `/app/messages?to=${encodeURIComponent(peerId)}`;

  async function runAction(action: "shortlist" | "accept" | "decline") {
    setBusyAction(action);
    setError(null);
    try {
      const supabase = createClient();
      if (action === "accept") {
        const { data, error: rpcErr } = await supabase.rpc(
          "accept_proposal_and_create_milestone",
          { p_proposal_id: proposalId },
        );
        if (rpcErr) throw rpcErr;
        setStatus("accepted");
        const res = data as { redirect_url?: string } | null;
        if (res?.redirect_url) {
          router.push(res.redirect_url);
          return;
        }
        router.push("/app/milestones");
        return;
      }

      const rpc =
        action === "shortlist" ? "connect_shortlist_proposal" : "connect_decline_proposal";
      const { error: rpcErr } = await supabase.rpc(rpc, { p_proposal_id: proposalId });
      if (rpcErr) throw rpcErr;
      setStatus(action === "shortlist" ? "shortlisted" : "declined");
      startTransition(() => router.refresh());
    } catch (err) {
      setError(parseConnectCreditError(err).message);
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div className="space-y-4 rounded-2xl border border-teal-200 bg-teal-50/50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
            Instant Client Decision ($0 Fee)
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Accepting creates a ${amount.toLocaleString()} {currency} escrow milestone for{" "}
            <strong className="text-slate-900">{freelancerName}</strong> at 0% platform fee.
          </p>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-bold uppercase tracking-wide text-teal-800 border border-teal-200">
          {proposalStatusLabel(status)}
        </span>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {actionable ? (
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => void runAction("accept")}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold text-white shadow-md shadow-teal-700/20 hover:bg-teal-800 disabled:opacity-60 transition"
          >
            {busyAction === "accept" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShieldCheck className="h-4 w-4" />
            )}
            <span>Accept &amp; Fund Escrow ($0 Fee)</span>
          </button>

          {status.toLowerCase() !== "shortlisted" && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void runAction("shortlist")}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-300 bg-white px-4 py-3 text-xs font-bold text-teal-800 hover:bg-teal-50 disabled:opacity-60 transition"
            >
              {busyAction === "shortlist" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Star className="h-3.5 w-3.5" />
              )}
              <span>Shortlist</span>
            </button>
          )}

          <button
            type="button"
            disabled={isBusy}
            onClick={() => void runAction("decline")}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-4 py-3 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-60 transition"
          >
            {busyAction === "decline" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <XCircle className="h-3.5 w-3.5" />
            )}
            <span>Decline</span>
          </button>
        </div>
      ) : status.toLowerCase() === "accepted" ? (
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/app/milestones"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>Open Escrow &amp; Milestones</span>
          </Link>
          {peerId && (
            <Link
              href={directMessagesHref}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Message {freelancerName}</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <Sparkles className="h-3.5 w-3.5 text-teal-700" />
          <span>This proposal is marked {proposalStatusLabel(status).toLowerCase()}.</span>
          <Link href="/app/proposals" className="font-bold text-teal-800 underline ml-auto">
            View all proposals
          </Link>
        </div>
      )}
    </div>
  );
}
