import { calculateMarketplaceFeeAdvantage } from "@/lib/connect-proposals-shared";
import { fromMinorUnits, toMinorUnits } from "@/lib/money";

export type EscrowMilestoneInput = {
  id: string;
  amount: number | string | null | undefined;
  status: string | null | undefined;
  submitted_at?: string | null;
};

export type EscrowSummary = {
  totalCount: number;
  pendingAmount: number;
  lockedAmount: number;
  inReviewAmount: number;
  releasedAmount: number;
  disputedAmount: number;
  totalVolume: number;
  clientFeeSavedVsUpwork: number;
  clientFeeSavedVsFiverr: number;
  freelancerFeeSavedVsUpwork: number;
  freelancerFeeSavedVsFiverr: number;
};

export type AutoReleaseCountdown = {
  state: "active" | "elapsed" | "unknown";
  daysLeft: number;
  hoursLeft: number;
  label: string;
  autoReleaseAtIso: string | null;
};

const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * Computes integer-minor-unit escrow totals and 0% fee savings across milestones.
 */
export function computeEscrowSummary(
  milestones: ReadonlyArray<EscrowMilestoneInput>,
): EscrowSummary {
  let pendingMinor = 0;
  let lockedMinor = 0;
  let inReviewMinor = 0;
  let releasedMinor = 0;
  let disputedMinor = 0;
  let totalMinor = 0;

  for (const m of milestones) {
    const amountMinor = Math.max(0, toMinorUnits(Number(m.amount ?? 0) || 0));
    const status = String(m.status ?? "").toLowerCase();
    totalMinor += amountMinor;

    if (status === "pending" || status === "pending_funding") {
      pendingMinor += amountMinor;
    } else if (status === "funded") {
      lockedMinor += amountMinor;
    } else if (status === "submitted") {
      inReviewMinor += amountMinor;
    } else if (status === "released") {
      releasedMinor += amountMinor;
    } else if (status === "disputed") {
      disputedMinor += amountMinor;
    }
  }

  const totalVolume = fromMinorUnits(totalMinor);
  const feeAdvantage = calculateMarketplaceFeeAdvantage(totalVolume);

  return {
    totalCount: milestones.length,
    pendingAmount: fromMinorUnits(pendingMinor),
    lockedAmount: fromMinorUnits(lockedMinor),
    inReviewAmount: fromMinorUnits(inReviewMinor),
    releasedAmount: fromMinorUnits(releasedMinor),
    disputedAmount: fromMinorUnits(disputedMinor),
    totalVolume,
    clientFeeSavedVsUpwork: feeAdvantage.upworkClientFee,
    clientFeeSavedVsFiverr: feeAdvantage.fiverrClientFee,
    freelancerFeeSavedVsUpwork: feeAdvantage.upworkSaved,
    freelancerFeeSavedVsFiverr: feeAdvantage.fiverrSaved,
  };
}

/**
 * Computes remaining time in the deterministic 14-day review window from `submittedAt`.
 */
export function getAutoReleaseCountdown(
  submittedAt: string | null | undefined,
  nowMs: number = Date.now(),
): AutoReleaseCountdown {
  if (!submittedAt) {
    return {
      state: "unknown",
      daysLeft: 0,
      hoursLeft: 0,
      label: "14-Day Auto-Release Active",
      autoReleaseAtIso: null,
    };
  }

  const submittedMs = Date.parse(submittedAt);
  if (Number.isNaN(submittedMs)) {
    return {
      state: "unknown",
      daysLeft: 0,
      hoursLeft: 0,
      label: "14-Day Auto-Release Active",
      autoReleaseAtIso: null,
    };
  }

  const deadlineMs = submittedMs + FOURTEEN_DAYS_MS;
  const remainingMs = deadlineMs - nowMs;
  const autoReleaseAtIso = new Date(deadlineMs).toISOString();

  if (remainingMs <= 0) {
    return {
      state: "elapsed",
      daysLeft: 0,
      hoursLeft: 0,
      label: "14-day window elapsed - ready for release",
      autoReleaseAtIso,
    };
  }

  const totalHours = Math.floor(remainingMs / (60 * 60 * 1000));
  const daysLeft = Math.floor(totalHours / 24);
  const hoursLeft = totalHours % 24;

  const label =
    daysLeft > 0
      ? `${daysLeft}d ${hoursLeft}h left in 14-day review`
      : `${Math.max(1, hoursLeft)}h left in 14-day review`;

  return {
    state: "active",
    daysLeft,
    hoursLeft,
    label,
    autoReleaseAtIso,
  };
}

export type MilestoneCsvInput = {
  id: string;
  title?: string | null;
  counterpart_name?: string | null;
  amount: number | string | null | undefined;
  currency?: string | null;
  status?: string | null;
  created_at?: string | null;
  submitted_at?: string | null;
  released_at?: string | null;
};

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, " ");
  const neutralized = /^[=+\-@\t\r]/.test(safe) ? `'${safe}` : safe;
  if (/[",]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Exports milestone and 0%-fee escrow ledger records as a spreadsheet-safe CSV.
 */
export function buildMilestonesCsv(
  milestones: ReadonlyArray<MilestoneCsvInput>,
): string {
  const header = [
    "Milestone ID",
    "Title",
    "Counterpart",
    "Currency",
    "Amount",
    "Clivora Fee",
    "Status",
    "Created At",
    "Submitted At",
    "Released At",
  ].join(",");

  const lines = milestones.map((m) => {
    const amountMinor = Math.max(0, toMinorUnits(Number(m.amount ?? 0) || 0));
    const amountStr = fromMinorUnits(amountMinor).toFixed(2);
    return [
      m.id,
      m.title || "Contract Milestone",
      m.counterpart_name || "",
      (m.currency || "USD").toUpperCase(),
      amountStr,
      "0.00",
      (m.status || "pending").toLowerCase(),
      m.created_at || "",
      m.submitted_at || "",
      m.released_at || "",
    ]
      .map((cell) => escapeCsvCell(String(cell)))
      .join(",");
  });

  return [header, ...lines].join("\n");
}

export type MilestoneFilterInput = {
  status?: string | null;
  title?: string | null;
  counterpart_name?: string | null;
  notes?: string | null;
};

/**
 * Filters milestones by status tab and free-text query (title, counterpart, or notes).
 */
export function filterMilestones<T extends MilestoneFilterInput>(
  milestones: ReadonlyArray<T>,
  statusFilter: string,
  query: string = "",
): T[] {
  const normalizedFilter = statusFilter.trim().toLowerCase();
  const q = query.trim().toLowerCase();

  return milestones.filter((m) => {
    const status = String(m.status ?? "").toLowerCase();
    if (normalizedFilter !== "all") {
      if (normalizedFilter === "pending") {
        if (status !== "pending_funding" && status !== "pending") return false;
      } else if (status !== normalizedFilter) {
        return false;
      }
    }
    if (!q) return true;
    const hay = [m.title, m.counterpart_name, m.notes]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}
