import { describe, expect, it } from "vitest";
import {
  buildClientInvoicesCsv,
  deriveClientInvoiceActivity,
  deriveClientProjectActivity,
} from "./client-portal-helpers";

describe("deriveClientProjectActivity", () => {
  it("sorts by newest update and derives real status labels", () => {
    const now = Date.parse("2026-12-03T12:00:00.000Z");
    const items = deriveClientProjectActivity(
      [
        {
          share_id: "p1",
          project_name: "API Audit",
          freelancer_name: "Alex",
          status: "completed",
          updated_at: "2026-12-03T10:00:00.000Z",
        },
        {
          share_id: "p2",
          project_name: "Mobile App",
          freelancer_email: "dev@example.com",
          status: "in_progress",
          updated_at: "2026-12-03T11:30:00.000Z",
        },
      ],
      now,
    );

    expect(items).toHaveLength(2);
    expect(items[0].title).toBe("Mobile App active");
    expect(items[0].time).toBe("30m ago");
    expect(items[1].title).toBe("API Audit completed");
    expect(items[1].tone).toBe("green");
  });
});

describe("deriveClientInvoiceActivity", () => {
  it("formats paid and overdue invoice items accurately", () => {
    const now = Date.parse("2026-12-03T12:00:00.000Z");
    const items = deriveClientInvoiceActivity(
      [
        {
          share_id: "i1",
          invoice_number: "INV-101",
          total: 450,
          currency: "USD",
          status: "paid",
          updated_at: "2026-12-03T09:00:00.000Z",
        },
        {
          share_id: "i2",
          invoice_number: "INV-102",
          total: 200,
          currency: "EUR",
          status: "overdue",
          due_date: "2026-12-01T12:00:00.000Z",
          updated_at: "2026-12-01T12:00:00.000Z",
        },
      ],
      now,
    );

    expect(items[0].title).toBe("INV-101 paid");
    expect(items[0].detail).toContain("$0 fee");
    expect(items[1].title).toBe("INV-102 overdue");
    expect(items[1].tone).toBe("red");
  });
});

describe("buildClientInvoicesCsv", () => {
  it("escapes commas and neutralizes formula injection prefixes", () => {
    const csv = buildClientInvoicesCsv([
      {
        share_id: "inv1",
        invoice_number: "=CMD()",
        freelancer_name: "Smith, Jane",
        project_name: "Web Redesign",
        issue_date: "2026-12-01",
        due_date: "2026-12-15",
        currency: "USD",
        total: 1250,
        status: "pending",
      },
    ]);

    const lines = csv.split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain("'=CMD()");
    expect(lines[1]).toContain('"Smith, Jane"');
    expect(lines[1]).toContain("1250.00");
  });
});
