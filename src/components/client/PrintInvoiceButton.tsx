"use client";

import { Printer } from "lucide-react";

/**
 * Triggers native browser print / Save-as-PDF for public client invoices.
 */
export function PrintInvoiceButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="print:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy shadow-2xs transition hover:bg-slate-50"
    >
      <Printer className="h-3.5 w-3.5 text-teal-700" />
      <span>Print / Save PDF</span>
    </button>
  );
}
