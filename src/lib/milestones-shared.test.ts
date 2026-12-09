import { describe, expect, it } from "vitest";
import {
  buildMilestonesCsv,
  computeEscrowSummary,
  filterMilestones,
  getAutoReleaseCountdown,
} from "./milestones-shared";

describe("computeEscrowSummary", () => {
  it("totals milestones in exact minor units and computes 0% fee savings", () => {
    const summary = computeEscrowSummary([
      { id: "1", amount: 500, status: "pending_funding" },
      { id: "2", amount: 1200.5, status: "funded" },
      { id: "3", amount: 300.25, status: "submitted" },
      { id: "4", amount: 999.25, status: "released" },
      { id: "5", amount: 250, status: "disputed" },
    ]);

    expect(summary.totalCount).toBe(5);
    expect(summary.pendingAmount).toBe(500);
    expect(summary.lockedAmount).toBe(1200.5);
    expect(summary.inReviewAmount).toBe(300.25);
    expect(summary.releasedAmount).toBe(999.25);
    expect(summary.disputedAmount).toBe(250);
    expect(summary.totalVolume).toBe(3250);
    expect(summary.freelancerFeeSavedVsUpwork).toBe(325);
    expect(summary.freelancerFeeSavedVsFiverr).toBe(650);
    expect(summary.clientFeeSavedVsUpwork).toBe(259.68);
    expect(summary.clientFeeSavedVsFiverr).toBe(178.75);
  });

  it("handles empty or malformed milestone amounts safely", () => {
    const summary = computeEscrowSummary([
      { id: "a", amount: null, status: "pending" },
      { id: "b", amount: -50, status: "funded" },
    ]);
    expect(summary.totalVolume).toBe(0);
    expect(summary.pendingAmount).toBe(0);
    expect(summary.lockedAmount).toBe(0);
    expect(summary.clientFeeSavedVsUpwork).toBe(0);
  });
});

describe("getAutoReleaseCountdown", () => {
  it("calculates exact days and hours remaining in the 14-day review window", () => {
    const submitted = "2026-12-01T00:00:00.000Z";
    const now = Date.parse("2026-12-03T06:00:00.000Z"); // 2d 6h elapsed -> 11d 18h left
    const res = getAutoReleaseCountdown(submitted, now);

    expect(res.state).toBe("active");
    expect(res.daysLeft).toBe(11);
    expect(res.hoursLeft).toBe(18);
    expect(res.label).toBe("11d 18h left in 14-day review");
    expect(res.autoReleaseAtIso).toBe("2026-12-15T00:00:00.000Z");
  });

  it("marks window as elapsed after 14 days", () => {
    const submitted = "2026-11-01T00:00:00.000Z";
    const now = Date.parse("2026-11-16T00:00:00.000Z");
    const res = getAutoReleaseCountdown(submitted, now);

    expect(res.state).toBe("elapsed");
    expect(res.daysLeft).toBe(0);
    expect(res.label).toContain("elapsed");
  });

  it("falls back safely when submittedAt is missing or invalid", () => {
    expect(getAutoReleaseCountdown(null).state).toBe("unknown");
    expect(getAutoReleaseCountdown("not-a-date").state).toBe("unknown");
  });
});

describe("buildMilestonesCsv", () => {
  it("exports 0% fee ledger rows and neutralizes spreadsheet formulas", () => {
    const csv = buildMilestonesCsv([
      {
        id: "ms-1",
        title: "=CMD('calc')",
        counterpart_name: "Acme, Inc.",
        amount: 1500.5,
        currency: "usd",
        status: "released",
        created_at: "2026-12-01T00:00:00.000Z",
        submitted_at: "2026-12-02T00:00:00.000Z",
        released_at: "2026-12-03T00:00:00.000Z",
      },
    ]);
    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain("Clivora Fee");
    expect(lines[1]).toContain("'=CMD('calc')");
    expect(lines[1]).toContain('"Acme, Inc."');
    expect(lines[1]).toContain(",USD,1500.50,0.00,released,");
  });
});

describe("filterMilestones", () => {
  const sample = [
    { id: "1", status: "pending_funding", title: "Odoo 19 Upgrade", counterpart_name: "Urbas ME", notes: "Phase 1" },
    { id: "2", status: "funded", title: "Flutter POS App", counterpart_name: "Ali Raza", notes: "Sprint 2" },
    { id: "3", status: "released", title: "ZATCA E-Invoicing", counterpart_name: "Riyadh Co", notes: "Signed off" },
  ];

  it("filters by status bucket including pending/pending_funding alias and search query", () => {
    expect(filterMilestones(sample, "pending").map((m) => m.id)).toEqual(["1"]);
    expect(filterMilestones(sample, "all", "ali").map((m) => m.id)).toEqual(["2"]);
    expect(filterMilestones(sample, "released", "zatca").map((m) => m.id)).toEqual(["3"]);
    expect(filterMilestones(sample, "funded", "zatca")).toHaveLength(0);
  });
});
