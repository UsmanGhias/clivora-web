export type ClientProjectActivityInput = {
  share_id: string;
  project_name?: string | null;
  freelancer_name?: string | null;
  freelancer_email?: string | null;
  status?: string | null;
  updated_at?: string | null;
};

export type ClientInvoiceActivityInput = {
  share_id: string;
  invoice_number?: string | null;
  total?: number | null;
  currency?: string | null;
  status?: string | null;
  freelancer_name?: string | null;
  freelancer_email?: string | null;
  project_name?: string | null;
  issue_date?: string | null;
  due_date?: string | null;
  updated_at?: string | null;
};

export type DerivedActivityItem = {
  id: string;
  title: string;
  detail: string;
  time: string;
  tone: "green" | "blue" | "amber" | "red" | "slate";
};

export function formatRelativeActivityTime(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
): string {
  if (!iso) return "Recently";
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "Recently";
  const diffMins = Math.max(0, Math.floor((nowMs - ts) / 60000));
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function deriveClientProjectActivity(
  rows: ReadonlyArray<ClientProjectActivityInput>,
  nowMs: number = Date.now(),
  limit = 4,
): DerivedActivityItem[] {
  return [...rows]
    .sort((a, b) => {
      const ta = Date.parse(a.updated_at ?? "") || 0;
      const tb = Date.parse(b.updated_at ?? "") || 0;
      return tb - ta;
    })
    .slice(0, limit)
    .map((r) => {
      const status = (r.status || "active").toLowerCase();
      const name = r.project_name || "Shared project";
      const freelancer =
        r.freelancer_name ||
        (r.freelancer_email ? r.freelancer_email.split("@")[0] : "Freelancer");

      if (status === "completed" || status === "done" || status === "complete") {
        return {
          id: r.share_id,
          title: `${name} completed`,
          detail: `Delivered by ${freelancer}`,
          time: formatRelativeActivityTime(r.updated_at, nowMs),
          tone: "green",
        };
      }
      if (status === "on_hold" || status === "paused" || status === "hold") {
        return {
          id: r.share_id,
          title: `${name} on hold`,
          detail: `Paused with ${freelancer}`,
          time: formatRelativeActivityTime(r.updated_at, nowMs),
          tone: "amber",
        };
      }
      if (status === "cancelled" || status === "canceled") {
        return {
          id: r.share_id,
          title: `${name} cancelled`,
          detail: `Updated with ${freelancer}`,
          time: formatRelativeActivityTime(r.updated_at, nowMs),
          tone: "red",
        };
      }
      return {
        id: r.share_id,
        title: `${name} active`,
        detail: `Collaborating with ${freelancer}`,
        time: formatRelativeActivityTime(r.updated_at, nowMs),
        tone: "blue",
      };
    });
}

export function deriveClientInvoiceActivity(
  rows: ReadonlyArray<ClientInvoiceActivityInput>,
  nowMs: number = Date.now(),
  limit = 4,
): DerivedActivityItem[] {
  return [...rows]
    .sort((a, b) => {
      const ta = Date.parse(a.updated_at ?? a.issue_date ?? "") || 0;
      const tb = Date.parse(b.updated_at ?? b.issue_date ?? "") || 0;
      return tb - ta;
    })
    .slice(0, limit)
    .map((r) => {
      const status = (r.status || "pending").toLowerCase();
      const inv = r.invoice_number || `INV-${r.share_id.slice(0, 6)}`;
      const amount = Number(r.total ?? 0).toFixed(2);
      const currency = r.currency || "USD";

      if (status === "paid" || status === "completed") {
        return {
          id: r.share_id,
          title: `${inv} paid`,
          detail: `${currency} ${amount} settled at $0 fee`,
          time: formatRelativeActivityTime(r.updated_at || r.issue_date, nowMs),
          tone: "green",
        };
      }
      if (status === "overdue") {
        return {
          id: r.share_id,
          title: `${inv} overdue`,
          detail: `${currency} ${amount} requires attention`,
          time: formatRelativeActivityTime(r.due_date || r.updated_at, nowMs),
          tone: "red",
        };
      }
      if (status === "draft") {
        return {
          id: r.share_id,
          title: `${inv} drafted`,
          detail: `${currency} ${amount}`,
          time: formatRelativeActivityTime(r.updated_at || r.issue_date, nowMs),
          tone: "slate",
        };
      }
      return {
        id: r.share_id,
        title: `${inv} shared`,
        detail: `${currency} ${amount} awaiting settlement`,
        time: formatRelativeActivityTime(r.updated_at || r.issue_date, nowMs),
        tone: "blue",
      };
    });
}

function escapeCsvField(value: string): string {
  const safe = value.replace(/\r?\n/g, " ");
  // Guard against spreadsheet formula injection (=, +, -, @)
  const neutralized = /^[=+\-@\t\r]/.test(safe) ? `'${safe}` : safe;
  if (/[",]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function buildClientInvoicesCsv(
  rows: ReadonlyArray<ClientInvoiceActivityInput>,
): string {
  const header = [
    "Invoice Number",
    "Freelancer",
    "Project",
    "Issue Date",
    "Due Date",
    "Currency",
    "Total",
    "Status",
  ].join(",");

  const lines = rows.map((r) => {
    const inv = r.invoice_number || `INV-${r.share_id.slice(0, 6)}`;
    const freelancer =
      r.freelancer_name ||
      (r.freelancer_email ? r.freelancer_email.split("@")[0] : "Freelancer");
    const project = r.project_name || "Shared work";
    const issueDate = r.issue_date || r.updated_at || "";
    const dueDate = r.due_date || "";
    const currency = r.currency || "USD";
    const total = Number(r.total ?? 0).toFixed(2);
    const status = (r.status || "pending").toLowerCase();

    return [inv, freelancer, project, issueDate, dueDate, currency, total, status]
      .map((cell) => escapeCsvField(String(cell)))
      .join(",");
  });

  return [header, ...lines].join("\n");
}
