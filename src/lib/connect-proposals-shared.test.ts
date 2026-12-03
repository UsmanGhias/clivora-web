import { describe, expect, it } from "vitest";
import {
  buildMilestoneSplitPlan,
  calculateMarketplaceFeeAdvantage,
  formatJobBudgetBand,
  formatProposalReadReceipt,
  isProposalActionableByClient,
  proposalStatusLabel,
  resolveClientProposalTitle,
  resolveFreelancerProposalTitle,
} from "@/lib/connect-proposals-shared";

describe("connect-proposals-shared", () => {
  it("resolves freelancer proposal titles without operator-precedence fallback bugs", () => {
    // Regression: previously `need?.title ?? job?.title ?? p.client_name ? ...` returned `Role at ...`
    expect(
      resolveFreelancerProposalTitle({
        needTitle: "Build Flutter POS App",
        jobTitle: "Senior Flutter Engineer",
        clientName: "Acme Corp",
      }),
    ).toBe("Build Flutter POS App");

    expect(
      resolveFreelancerProposalTitle({
        needTitle: null,
        jobTitle: "Odoo 19 ZATCA Integration",
        clientName: null,
      }),
    ).toBe("Odoo 19 ZATCA Integration");

    expect(
      resolveFreelancerProposalTitle({
        needTitle: "  ",
        jobTitle: null,
        clientName: "Northwind",
      }),
    ).toBe("Role at Northwind");

    expect(
      resolveFreelancerProposalTitle({
        needTitle: null,
        jobTitle: null,
        clientName: null,
      }),
    ).toBe("Direct proposal");
  });

  it("resolves client proposal titles from need posts, connect jobs, or client name", () => {
    expect(
      resolveClientProposalTitle({
        needTitle: null,
        jobTitle: "Next.js SaaS Architect",
        clientName: "Clivora",
      }),
    ).toBe("Next.js SaaS Architect");

    expect(
      resolveClientProposalTitle({
        needTitle: null,
        jobTitle: null,
        clientName: "Codcrafters",
      }),
    ).toBe("Proposal for Codcrafters");

    expect(
      resolveClientProposalTitle({
        needTitle: null,
        jobTitle: null,
        clientName: null,
      }),
    ).toBe("Job proposal");
  });

  it("formats job salary ranges cleanly", () => {
    expect(formatJobBudgetBand({ salary_min: 1500, salary_max: 3000 })).toBe("$1,500 - $3,000 USD");
    expect(formatJobBudgetBand({ salary_min: 2000, salary_max: null })).toBe("$2,000 USD");
    expect(formatJobBudgetBand({ salary_min: null, salary_max: null })).toBe("Market Rate");
    expect(formatJobBudgetBand(null)).toBeNull();
  });

  it("calculates exact 0% fee advantage vs Upwork and Fiverr in minor units", () => {
    const res = calculateMarketplaceFeeAdvantage(2500);
    expect(res.gross).toBe(2500);
    expect(res.clivoraNet).toBe(2500);
    expect(res.upworkNet).toBe(2250);
    expect(res.upworkSaved).toBe(250);
    expect(res.fiverrNet).toBe(2000);
    expect(res.fiverrSaved).toBe(500);
    expect(res.clivoraClientFee).toBe(0);
    expect(res.upworkClientFee).toBe(199.75);
    expect(res.fiverrClientFee).toBe(137.5);

    const small = calculateMarketplaceFeeAdvantage(50);
    expect(small.fiverrClientFee).toBe(5.75); // 5.5% ($2.75) + $3 small-order fee
    expect(calculateMarketplaceFeeAdvantage(-100).gross).toBe(0);
  });

  it("builds exact-sum milestone split plans", () => {
    const two = buildMilestoneSplitPlan(1001, 15, "two_phase");
    expect(two).toContain("1. Kickoff & Core Implementation ($500.5 USD) - Day 1 to Day 8");
    expect(two).toContain("2. QA, Revisions & Production Handoff ($500.5 USD) - Day 9 to Day 15");

    const three = buildMilestoneSplitPlan(3000, 20, "three_phase");
    expect(three).toContain("1. Architecture, Schema & Wireframes ($900 USD) - Day 1 to Day 5");
    expect(three).toContain("2. Core Build & Staging Demo ($1,200 USD) - Day 6 to Day 15");
    expect(three).toContain("3. Testing, Launch & Handover ($900 USD) - Day 16 to Day 20");
  });

  it("maps proposal status labels", () => {
    expect(proposalStatusLabel("accepted")).toBe("Hired");
    expect(proposalStatusLabel("shortlisted")).toBe("Shortlisted");
    expect(proposalStatusLabel("pending")).toBe("Pending");
  });

  it("formats proposal read receipts and checks client actionability", () => {
    expect(formatProposalReadReceipt(false, null, "pending")).toBeNull();
    expect(formatProposalReadReceipt(true, null, "viewed")).toBe("Opened by client");
    expect(formatProposalReadReceipt(false, null, "viewed")).toBe("Opened by client");
    const withDate = formatProposalReadReceipt(true, "2026-12-01T12:00:00.000Z", "viewed");
    expect(withDate).toContain("Opened by client (");

    expect(isProposalActionableByClient("pending")).toBe(true);
    expect(isProposalActionableByClient("viewed")).toBe(true);
    expect(isProposalActionableByClient("shortlisted")).toBe(true);
    expect(isProposalActionableByClient("accepted")).toBe(false);
    expect(isProposalActionableByClient("declined")).toBe(false);
    expect(isProposalActionableByClient("withdrawn")).toBe(false);
  });
});
