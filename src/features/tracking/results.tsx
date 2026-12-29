import { channels, trend } from "@/features/campaign/brief";
import { formatRatio, type Report } from "./report";

export function Results({ report }: { report: Report }) {
  const { rows, input, intent } = report;
  const [a, b] = rows;
  return (
    <div className="grid gap-6">
      <header>
        <div className="mb-3 text-sm font-semibold text-primary">
          Mock · Mainland China · {channels[input.channel]} · {intent}
        </div>
        <h1>Campaign results</h1>
        <div className="mt-3">Simulated data only. Nothing was published.</div>
      </header>
      <section className="rounded-xl border bg-white p-4 sm:p-6">
        <table className="w-full text-right text-sm tabular-nums sm:text-base">
          <caption className="sr-only">Results by version on {channels[input.channel]}</caption>
          <thead>
            <tr>
              <th className="pb-3 text-left" scope="col">Metric</th>
              {rows.map(({ version }) => (
                <th className="w-1/4 pb-3" key={version} scope="col">{version}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ["Qualified enquiries", a.qualifiedEnquiries, b.qualifiedEnquiries],
              ["Promo code orders", a.codeAttributedSales, b.codeAttributedSales],
              ["Orders / enquiries", formatRatio(a.ratio), formatRatio(b.ratio)],
              ["Estimated ROI", formatRatio(a.estimatedROI), formatRatio(b.estimatedROI)],
              ["Prep time (min)", a.prepTimeMinutes, b.prepTimeMinutes],
              ["Naturalness score", a.nativeNaturalnessScore ?? "—", b.nativeNaturalnessScore ?? "—"],
            ].map(([label, first, second]) => (
              <tr className="border-t" key={label}>
                <th scope="row" className="py-3 text-left font-normal">{label}</th>
                <td>{first}</td>
                <td>{second}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 rounded-lg bg-primary/5 p-3 text-sm">
          {a.ratio !== null && a.ratio === b.ratio && (
            <strong>Both versions have the same order-to-enquiry ratio. </strong>
          )}
          We divide promo code orders by qualified enquiries. Individual buyers
          are not linked to enquiries.
        </div>
        <div className="mt-3 text-sm">— Unmeasured or unavailable, including ratios with zero enquiries.</div>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Attribution details</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {rows.map(({ version, assets, caption, lastUpdated }) => (
            <details key={version} className="min-w-0 rounded-xl border bg-white p-4">
              <summary className="font-semibold">Version {version} · Caption & codes</summary>
              <div lang="zh-Hans" className="my-4">{caption}</div>
              <dl className="text-sm">
                {[
                  ["Promo code", assets.promoCode],
                  ["DM keyword", assets.dmKeyword],
                  ["Demo URL / QR payload", assets.uniqueUrl],
                  ["Sample updated", lastUpdated],
                ].map(([label, value]) => (
                  <div key={label} className="mt-3">
                    <dt className="font-semibold">{label}</dt>
                    <dd className="break-all font-mono">{value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          ))}
        </div>
      </section>
      <details className="border-t pt-4 text-sm">
        <summary>Campaign & trend source</summary>
        <div className="mt-3 break-all">{a.campaignId}</div>
        <div>{input.trendBriefId} · {trend.trendHook}</div>
        <div>{trend.publicSource}</div>
        <div>Captured {trend.capturedDate} · {trend.confidenceLevel} confidence</div>
      </details>
      <a href="/review">Back to drafts →</a>
    </div>
  );
}
