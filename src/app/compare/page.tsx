import type { Metadata } from "next";
import Link from "next/link";
import { Check, Minus } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { marketing } from "@/lib/marketing";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: {
    absolute: `CLIVORA vs Upwork, Fiverr & Freelancer.com | ${site.name}`,
  },
  description:
    "Compare CLIVORA to fee-heavy marketplaces. $0 platform fee on negotiated deals, direct invoicing, and a full Freelancer OS for clients and freelancers.",
  alternates: { canonical: `${site.url}/compare` },
  keywords: [
    "Clivora vs Upwork",
    "Clivora vs Fiverr",
    "freelancer platform compare",
    "marketplace fees",
    "Clivora Connect",
  ],
};

export default function ComparePage() {
  const c = marketing.compare;

  return (
    <MarketingShell>
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-[#F4F8F7] to-white py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-teal-800">{c.badge}</p>
          <h1 className="mt-3 max-w-3xl font-display text-3xl font-extrabold tracking-tight text-navy sm:text-5xl">
            {c.headline}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">{c.body}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={c.cta.href}
              className="inline-flex rounded-xl bg-navy px-5 py-3 text-sm font-bold text-white transition hover:bg-navy/90"
            >
              {c.cta.label}
            </Link>
            <Link
              href={c.secondaryCta.href}
              className="inline-flex rounded-xl border border-navy/15 bg-white px-5 py-3 text-sm font-bold text-navy transition hover:border-teal-500"
            >
              {c.secondaryCta.label}
            </Link>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-5 lg:px-8">
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-[720px] w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  <th className="px-4 py-4 font-bold text-navy sm:px-5">Capability</th>
                  {c.columns.map((col, i) => (
                    <th
                      key={col}
                      className={cn(
                        "px-4 py-4 font-bold sm:px-5",
                        i === 0 ? "bg-teal-50 text-teal-900" : "text-slate-600",
                      )}
                    >
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {c.rows.map((row) => (
                  <tr key={row.feature} className="border-b border-slate-100 align-top">
                    <td className="px-4 py-4 font-semibold text-navy sm:px-5">{row.feature}</td>
                    {row.values.map((val, i) => (
                      <td
                        key={`${row.feature}-${i}`}
                        className={cn(
                          "px-4 py-4 text-slate-600 sm:px-5",
                          i === 0 && "bg-teal-50/60 font-semibold text-teal-950",
                        )}
                      >
                        <span className="inline-flex items-start gap-2">
                          {i === 0 ? (
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                          ) : (
                            <Minus className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                          )}
                          {val}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <article className="rounded-2xl border border-slate-200 bg-[#F7FAF9] p-6">
              <h2 className="font-display text-xl font-bold text-navy">For freelancers</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Stop funding marketplace fees on every invoice. Match privately on Connect, deliver in
                CRM projects, and invoice clients directly - keeping the rate you negotiated.
              </p>
            </article>
            <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-display text-xl font-bold text-navy">For clients</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Hire without fee stacking on both sides. Post needs, review talent, accept when ready,
                and manage delivery in one portal - pay the freelancer on the invoice terms you agree.
              </p>
            </article>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                href: "/compare/upwork",
                title: "Clivora vs Upwork",
                detail: "Avoid Upwork's 10% commission, 7.99% client fee, and paid Connects.",
                cta: "Compare vs Upwork",
              },
              {
                href: "/compare/fiverr",
                title: "Clivora vs Fiverr",
                detail: "Keep the 20% seller cut and skip the 14-day payout clearance hold.",
                cta: "Compare vs Fiverr",
              },
              {
                href: "/compare/contra",
                title: "Clivora vs Contra",
                detail: "Full CRM, project timer, Android offline sync, and Stripe escrow at $0.",
                cta: "Compare vs Contra",
              },
              {
                href: "/compare/bonsai",
                title: "Clivora vs Bonsai",
                detail: "Built-in Connect marketplace and $0 core OS without monthly seat lock-in.",
                cta: "Compare vs Bonsai",
              },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-teal-500 hover:shadow-sm"
              >
                <div>
                  <h2 className="font-display text-base font-bold text-navy group-hover:text-teal-800">
                    {item.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.detail}</p>
                </div>
                <span className="mt-4 text-xs font-bold text-teal-800 group-hover:underline">
                  {item.cta} &rarr;
                </span>
              </Link>
            ))}
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-teal-200 bg-teal-50/60 px-6 py-4">
            <div>
              <p className="text-sm font-bold text-navy">Run your own 0% fee numbers</p>
              <p className="text-xs text-slate-600">
                Compare exact take-home pay and client savings before sending your next proposal.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/tools/upwork-fee-calculator"
                className="rounded-xl bg-navy px-4 py-2 text-xs font-bold text-white hover:bg-navy/90 transition"
              >
                Upwork Fee Calculator
              </Link>
              <Link
                href="/tools/fiverr-fee-calculator"
                className="rounded-xl border border-teal-300 bg-white px-4 py-2 text-xs font-bold text-teal-900 hover:bg-teal-50 transition"
              >
                Fiverr Fee Calculator
              </Link>
            </div>
          </div>

          <p className="mt-8 text-xs text-slate-500">
            Competitor fee structures change over time; the table summarizes typical marketplace models.
            CLIVORA&apos;s $0 deal fee applies to negotiated Connect matches - Pro plans are optional
            subscriptions for unlimited tools and credits.
          </p>
        </div>
      </section>
    </MarketingShell>
  );
}
