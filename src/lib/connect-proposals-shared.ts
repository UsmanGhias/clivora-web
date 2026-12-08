import type { ConnectProposal } from "@/lib/connect";
import { fromMinorUnits, toMinorUnits } from "@/lib/money";

export type ProposalRow = ConnectProposal & {
  job_id?: string | null;
  client_name?: string | null;
  is_viewed?: boolean | null;
  viewed_at?: string | null;
  need_title?: string | null;
  need_budget?: string | null;
  from_name?: string | null;
  to_name?: string | null;
  from_headline?: string | null;
};

export function proposalStatusLabel(status: string) {
  const s = status.toLowerCase();
  if (s === "pending") return "Pending";
  if (s === "accepted") return "Hired";
  if (s === "shortlisted") return "Shortlisted";
  if (s === "declined") return "Declined";
  if (s === "withdrawn") return "Withdrawn";
  if (s === "viewed") return "Viewed";
  return status;
}

export function formatJobBudgetBand(
  job: { salary_min?: number | null; salary_max?: number | null } | null | undefined,
): string | null {
  if (!job) return null;
  if (job.salary_min && job.salary_max) {
    return `$${job.salary_min.toLocaleString()} - $${job.salary_max.toLocaleString()} USD`;
  }
  if (job.salary_min) {
    return `$${job.salary_min.toLocaleString()} USD`;
  }
  return "Market Rate";
}

export function resolveFreelancerProposalTitle(input: {
  needTitle?: string | null;
  jobTitle?: string | null;
  clientName?: string | null;
}): string {
  const needTitle = input.needTitle?.trim();
  if (needTitle) return needTitle;
  const jobTitle = input.jobTitle?.trim();
  if (jobTitle) return jobTitle;
  const clientName = input.clientName?.trim();
  if (clientName) return `Role at ${clientName}`;
  return "Direct proposal";
}

export function resolveClientProposalTitle(input: {
  needTitle?: string | null;
  jobTitle?: string | null;
  clientName?: string | null;
}): string {
  const needTitle = input.needTitle?.trim();
  if (needTitle) return needTitle;
  const jobTitle = input.jobTitle?.trim();
  if (jobTitle) return jobTitle;
  const clientName = input.clientName?.trim();
  if (clientName) return `Proposal for ${clientName}`;
  return "Job proposal";
}

export type MarketplaceFeeAdvantage = {
  gross: number;
  clivoraNet: number;
  upworkNet: number;
  upworkSaved: number;
  fiverrNet: number;
  fiverrSaved: number;
  clivoraClientFee: number;
  upworkClientFee: number;
  fiverrClientFee: number;
};

/**
 * Computes exact minor-unit fee savings for both freelancers and clients on Clivora ($0 fee)
 * compared with Upwork (10% freelancer fee, 7.99% client marketplace fee) and
 * Fiverr (20% seller commission, 5.5% buyer service fee + $3 small-order fee under $100).
 */
export function calculateMarketplaceFeeAdvantage(amount: number): MarketplaceFeeAdvantage {
  const grossMinor = Math.max(0, toMinorUnits(amount));
  const upworkFreelancerFeeMinor = Math.round(grossMinor * 0.1);
  const fiverrFreelancerFeeMinor = Math.round(grossMinor * 0.2);

  const upworkClientFeeMinor = Math.round(grossMinor * 0.0799);
  const fiverrSmallOrderMinor = grossMinor > 0 && grossMinor < 10000 ? 300 : 0;
  const fiverrClientFeeMinor = Math.round(grossMinor * 0.055) + fiverrSmallOrderMinor;

  return {
    gross: fromMinorUnits(grossMinor),
    clivoraNet: fromMinorUnits(grossMinor),
    upworkNet: fromMinorUnits(grossMinor - upworkFreelancerFeeMinor),
    upworkSaved: fromMinorUnits(upworkFreelancerFeeMinor),
    fiverrNet: fromMinorUnits(grossMinor - fiverrFreelancerFeeMinor),
    fiverrSaved: fromMinorUnits(fiverrFreelancerFeeMinor),
    clivoraClientFee: 0,
    upworkClientFee: fromMinorUnits(upworkClientFeeMinor),
    fiverrClientFee: fromMinorUnits(fiverrClientFeeMinor),
  };
}

export type MilestoneTemplateKind = "two_phase" | "three_phase";

/**
 * Generates a structured, dollar-exact milestone schedule string for proposal pitches.
 */
export function buildMilestoneSplitPlan(
  totalAmount: number,
  totalDays: number,
  template: MilestoneTemplateKind,
): string {
  const safeDays = Number.isFinite(totalDays) && totalDays > 0 ? Math.round(totalDays) : 14;
  const safeMinor = Math.max(0, toMinorUnits(totalAmount));
  const hasAmount = safeMinor > 0;

  if (template === "two_phase") {
    const p1Minor = Math.round(safeMinor * 0.5);
    const p2Minor = safeMinor - p1Minor;
    const d1 = Math.max(1, Math.round(safeDays * 0.5));
    const d2 = Math.max(1, safeDays - d1);
    const fmt = (m: number) =>
      hasAmount ? ` ($${fromMinorUnits(m).toLocaleString()} USD)` : " (50%)";
    return [
      `1. Kickoff & Core Implementation${fmt(p1Minor)} - Day 1 to Day ${d1}`,
      `2. QA, Revisions & Production Handoff${fmt(p2Minor)} - Day ${d1 + 1} to Day ${d1 + d2}`,
    ].join("\n");
  }

  const p1Minor = Math.round(safeMinor * 0.3);
  const p2Minor = Math.round(safeMinor * 0.4);
  const p3Minor = safeMinor - p1Minor - p2Minor;
  const d1 = Math.max(1, Math.round(safeDays * 0.25));
  const d2 = Math.max(1, Math.round(safeDays * 0.5));
  const d3 = Math.max(1, safeDays - d1 - d2);
  const fmt = (m: number, pct: string) =>
    hasAmount ? ` ($${fromMinorUnits(m).toLocaleString()} USD)` : ` (${pct})`;
  return [
    `1. Architecture, Schema & Wireframes${fmt(p1Minor, "30%")} - Day 1 to Day ${d1}`,
    `2. Core Build & Staging Demo${fmt(p2Minor, "40%")} - Day ${d1 + 1} to Day ${d1 + d2}`,
    `3. Testing, Launch & Handover${fmt(p3Minor, "30%")} - Day ${d1 + d2 + 1} to Day ${d1 + d2 + d3}`,
  ].join("\n");
}

/**
 * Formats a concise client read-receipt label for freelancer proposals.
 */
export function formatProposalReadReceipt(
  isViewed?: boolean | null,
  viewedAt?: string | null,
  status?: string | null,
): string | null {
  const s = (status ?? "").toLowerCase();
  if (!isViewed && s !== "viewed") return null;
  if (viewedAt) {
    const parsed = new Date(viewedAt);
    if (!Number.isNaN(parsed.getTime())) {
      return `Opened by client (${parsed.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })})`;
    }
  }
  return "Opened by client";
}

/**
 * Returns true while a client can still shortlist, hire, or decline a proposal.
 */
export function isProposalActionableByClient(status?: string | null): boolean {
  const s = (status ?? "pending").toLowerCase();
  return s === "pending" || s === "viewed" || s === "shortlisted";
}

export type ProposalSortOrder = "newest" | "lowest_bid" | "highest_bid" | "fastest";

/**
 * Sorts proposals deterministically by recency, bid amount, or delivery timeline.
 */
export function sortProposals<T extends ProposalRow>(
  proposals: ReadonlyArray<T>,
  sortBy: ProposalSortOrder,
): T[] {
  const copy = [...proposals];
  if (sortBy === "newest") {
    return copy.sort((a, b) => {
      const ta = Date.parse(a.created_at ?? "") || 0;
      const tb = Date.parse(b.created_at ?? "") || 0;
      return tb - ta;
    });
  }
  if (sortBy === "lowest_bid") {
    return copy.sort((a, b) => {
      const ba = Number(a.amount ?? 0);
      const bb = Number(b.amount ?? 0);
      if (ba !== bb) return ba - bb;
      return (Date.parse(b.created_at ?? "") || 0) - (Date.parse(a.created_at ?? "") || 0);
    });
  }
  if (sortBy === "highest_bid") {
    return copy.sort((a, b) => {
      const ba = Number(a.amount ?? 0);
      const bb = Number(b.amount ?? 0);
      if (bb !== ba) return bb - ba;
      return (Date.parse(b.created_at ?? "") || 0) - (Date.parse(a.created_at ?? "") || 0);
    });
  }
  return copy.sort((a, b) => {
    const da =
      typeof a.timeline_days === "number" && a.timeline_days > 0
        ? a.timeline_days
        : Number.MAX_SAFE_INTEGER;
    const db =
      typeof b.timeline_days === "number" && b.timeline_days > 0
        ? b.timeline_days
        : Number.MAX_SAFE_INTEGER;
    if (da !== db) return da - db;
    return Number(a.amount ?? 0) - Number(b.amount ?? 0);
  });
}

export type ClientProposalSummary = {
  totalCount: number;
  averageBid: number;
  lowestBid: number;
  fastestDays: number | null;
  maxClientSavingsVsUpwork: number;
  maxClientSavingsVsFiverr: number;
};

/**
 * Summarizes bid ranges, delivery speed, and client 0% fee savings across proposals.
 */
export function summarizeClientProposals(
  proposals: ReadonlyArray<ProposalRow>,
): ClientProposalSummary {
  if (proposals.length === 0) {
    return {
      totalCount: 0,
      averageBid: 0,
      lowestBid: 0,
      fastestDays: null,
      maxClientSavingsVsUpwork: 0,
      maxClientSavingsVsFiverr: 0,
    };
  }

  let totalMinor = 0;
  let lowestMinor = Number.MAX_SAFE_INTEGER;
  let highestMinor = 0;
  let fastestDays: number | null = null;

  for (const p of proposals) {
    const amtMinor = Math.max(0, toMinorUnits(Number(p.amount ?? 0) || 0));
    totalMinor += amtMinor;
    if (amtMinor > 0 && amtMinor < lowestMinor) lowestMinor = amtMinor;
    if (amtMinor > highestMinor) highestMinor = amtMinor;
    if (typeof p.timeline_days === "number" && p.timeline_days > 0) {
      if (fastestDays === null || p.timeline_days < fastestDays) {
        fastestDays = p.timeline_days;
      }
    }
  }

  const avgMinor = Math.round(totalMinor / proposals.length);
  const maxSavings = calculateMarketplaceFeeAdvantage(fromMinorUnits(highestMinor));

  return {
    totalCount: proposals.length,
    averageBid: fromMinorUnits(avgMinor),
    lowestBid: lowestMinor === Number.MAX_SAFE_INTEGER ? 0 : fromMinorUnits(lowestMinor),
    fastestDays,
    maxClientSavingsVsUpwork: maxSavings.upworkClientFee,
    maxClientSavingsVsFiverr: maxSavings.fiverrClientFee,
  };
}

export type FreelancerProposalSummary = {
  totalCount: number;
  activeCount: number;
  hiredCount: number;
  openedCount: number;
  activePipelineVolume: number;
  hiredVolume: number;
  savedVsUpwork: number;
  savedVsFiverr: number;
};

/**
 * Summarizes a freelancer's active/hired proposal pipeline, client read receipts,
 * and cumulative 0%-fee savings compared with Upwork (10%) and Fiverr (20%).
 */
export function summarizeFreelancerProposals(
  proposals: ReadonlyArray<ProposalRow>,
): FreelancerProposalSummary {
  if (proposals.length === 0) {
    return {
      totalCount: 0,
      activeCount: 0,
      hiredCount: 0,
      openedCount: 0,
      activePipelineVolume: 0,
      hiredVolume: 0,
      savedVsUpwork: 0,
      savedVsFiverr: 0,
    };
  }

  let activeCount = 0;
  let hiredCount = 0;
  let openedCount = 0;
  let activeMinor = 0;
  let hiredMinor = 0;

  for (const p of proposals) {
    const s = String(p.status ?? "").toLowerCase();
    const amtMinor = Math.max(0, toMinorUnits(Number(p.amount ?? 0) || 0));

    if (p.is_viewed || s === "viewed" || s === "shortlisted" || s === "accepted") {
      openedCount += 1;
    }

    if (s === "accepted") {
      hiredCount += 1;
      hiredMinor += amtMinor;
    } else if (s !== "declined" && s !== "withdrawn") {
      activeCount += 1;
      activeMinor += amtMinor;
    }
  }

  const savingsBase = fromMinorUnits(activeMinor + hiredMinor);
  const feeAdvantage = calculateMarketplaceFeeAdvantage(savingsBase);

  return {
    totalCount: proposals.length,
    activeCount,
    hiredCount,
    openedCount,
    activePipelineVolume: fromMinorUnits(activeMinor),
    hiredVolume: fromMinorUnits(hiredMinor),
    savedVsUpwork: feeAdvantage.upworkSaved,
    savedVsFiverr: feeAdvantage.fiverrSaved,
  };
}
