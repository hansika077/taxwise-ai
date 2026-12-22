import React from 'react';
import { Download, Printer } from 'lucide-react';
import type {
  AIRecommendation,
  RecommendationEvaluation,
  TaxComparisonSummary,
  TaxProfileInput,
} from '../types/tax';
import { formatINR, formatPercent } from '../lib/taxEngine';

interface ReportsViewProps {
  input: TaxProfileInput;
  summary: TaxComparisonSummary;
  recommendations: AIRecommendation[];
  evaluations: Record<string, RecommendationEvaluation>;
}

function escapeCsvCell(val: string | number): string {
  const str = String(val);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  input,
  summary,
  recommendations,
  evaluations,
}) => {
  const appliedRecs = recommendations.filter((r) => evaluations[r.id]?.applied);
  const appliedSavings = appliedRecs.reduce((sum, r) => sum + r.estimatedTaxSaving, 0);

  const handleExportCsv = () => {
    const rows: (string | number)[][] = [
      ['Tax Saving Assistant — FY 2025-26 Tax Computation Statement'],
      ['Plan Name', input.profileName],
      ['Financial Year', input.financialYear],
      ['Age Category', input.ageCategory],
      ['Employment Type', input.employmentType],
      ['City Type', input.cityType],
      [],
      ['SUMMARY', 'New Regime (INR)', 'Old Regime (INR)'],
      ['Gross Total Income', summary.newRegime.grossTotalIncome, summary.oldRegime.grossTotalIncome],
      ['Standard Deduction', summary.newRegime.standardDeduction, summary.oldRegime.standardDeduction],
      ['HRA Exemption', 0, summary.oldRegime.hraExemption],
      ['Chapter VI-A & Other Deductions', summary.newRegime.totalChapterVIADeductions, summary.oldRegime.totalChapterVIADeductions],
      ['Net Taxable Income', summary.newRegime.taxableIncome, summary.oldRegime.taxableIncome],
      ['Base Slab Tax', summary.newRegime.baseTax, summary.oldRegime.baseTax],
      ['Rebate u/s 87A', summary.newRegime.rebate87A, summary.oldRegime.rebate87A],
      ['Marginal Relief u/s 87A', summary.newRegime.marginalRelief87A, summary.oldRegime.marginalRelief87A],
      ['Surcharge', summary.newRegime.surcharge, summary.oldRegime.surcharge],
      ['Health & Education Cess (4%)', summary.newRegime.cess, summary.oldRegime.cess],
      ['Net Tax Liability', summary.newRegime.netTaxLiability, summary.oldRegime.netTaxLiability],
      ['Effective Tax Rate', formatPercent(summary.newRegime.effectiveTaxRate), formatPercent(summary.oldRegime.effectiveTaxRate)],
      ['Recommended Regime', summary.recommendedRegime.toUpperCase(), ''],
      ['Annual Tax Savings', summary.taxSavings, ''],
      [],
      ['DEDUCTION SCHEDULE', 'Section', 'Claimed', 'Allowed (Old)', 'Allowed (New)'],
      ...summary.deductionLines.map((d) => [d.label, d.section, d.claimed, d.allowedOld, d.allowedNew]),
    ];

    if (appliedRecs.length > 0) {
      rows.push([]);
      rows.push(['APPLIED AI RECOMMENDATIONS', 'Section', 'Regime', 'Est. Tax Saving']);
      appliedRecs.forEach((r) => {
        rows.push([r.title, r.section, r.regimeImpact, r.estimatedTaxSaving]);
      });
    }

    const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tax-computation-fy2526-${input.profileName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white border border-[#E5E7EB] rounded-lg px-6 py-4">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A]">Export Computation Report</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Download structured CSV data or print a clean PDF statement for FY 2025–26.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#E5E7EB] rounded-md hover:bg-[#F8F9FB] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Download CSV
          </button>
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Print / Save PDF
          </button>
        </div>
      </div>

      {/* Printable Executive Statement */}
      <article className="bg-white border border-[#E5E7EB] rounded-lg p-8 lg:p-10 space-y-8">
        <header className="border-b border-[#0F172A] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Tax Saving Assistant · Executive Statement</p>
            <h1 className="text-2xl font-semibold text-[#0F172A] mt-1">
              Income Tax Computation — {input.financialYear}
            </h1>
            <p className="text-xs text-[#64748B] mt-1">
              Assessment Year 2026–27
              <span className="mx-1.5" aria-hidden="true">·</span>
              Plan: {input.profileName}
            </p>
          </div>
          <div className="sm:text-right text-xs text-[#475569] space-y-0.5">
            <div>Generated: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</div>
            <div>
              {input.employmentType === 'salaried' ? 'Salaried Individual' : input.employmentType}
              <span className="mx-1.5" aria-hidden="true">·</span>
              {input.ageCategory === 'below_60' ? 'Below 60 Years' : input.ageCategory === 'senior_60_79' ? 'Senior (60–79)' : 'Super Senior (80+)'}
            </div>
          </div>
        </header>

        {/* Verdict block */}
        <section className="print-break-inside-avoid grid grid-cols-1 sm:grid-cols-3 gap-6 border-b border-[#E5E7EB] pb-6">
          <div>
            <p className="text-xs text-[#64748B]">Recommended Regime</p>
            <p className="text-xl font-semibold text-[#0F4C3A] mt-1">
              {summary.recommendedRegime === 'new' ? 'New Tax Regime' : 'Old Tax Regime'}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Optimal Annual Tax</p>
            <p className="font-mono tabular-nums text-xl font-semibold text-[#0F172A] mt-1">
              {formatINR(
                summary.recommendedRegime === 'new'
                  ? summary.newRegime.netTaxLiability
                  : summary.oldRegime.netTaxLiability,
              )}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#64748B]">Regime Tax Savings</p>
            <p className="font-mono tabular-nums text-xl font-semibold text-[#0F4C3A] mt-1">
              {formatINR(summary.taxSavings)}
            </p>
          </div>
        </section>

        {/* Comparative Summary Table */}
        <section className="print-break-inside-avoid space-y-3">
          <h3 className="text-sm font-semibold text-[#0F172A]">1. Regime Comparison Summary</h3>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-left text-xs text-[#64748B]">
                <th className="py-2.5">Particulars</th>
                <th className="py-2.5 text-right">New Regime (INR)</th>
                <th className="py-2.5 text-right">Old Regime (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              <tr>
                <td className="py-2.5 text-[#334155]">Gross Total Income</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(summary.newRegime.grossTotalIncome)}</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(summary.oldRegime.grossTotalIncome)}</td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#334155]">Less: Standard Deduction & Exemptions</td>
                <td className="py-2.5 text-right font-mono tabular-nums">
                  {formatINR(summary.newRegime.totalExemptionsAndDeductions)}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums">
                  {formatINR(summary.oldRegime.totalExemptionsAndDeductions)}
                </td>
              </tr>
              <tr className="font-medium bg-[#F8F9FB]">
                <td className="py-2.5 text-[#0F172A]">Net Taxable Income</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(summary.newRegime.taxableIncome)}</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(summary.oldRegime.taxableIncome)}</td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#334155]">Income Tax at Applicable Slabs</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(summary.newRegime.baseTax)}</td>
                <td className="py-2.5 text-right font-mono tabular-nums">{formatINR(summary.oldRegime.baseTax)}</td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#334155]">Less: Section 87A Rebate & Marginal Relief</td>
                <td className="py-2.5 text-right font-mono tabular-nums">
                  −{formatINR(summary.newRegime.rebate87A + summary.newRegime.marginalRelief87A)}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums">
                  −{formatINR(summary.oldRegime.rebate87A + summary.oldRegime.marginalRelief87A)}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 text-[#334155]">Add: Surcharge & Health/Education Cess (4%)</td>
                <td className="py-2.5 text-right font-mono tabular-nums">
                  {formatINR(summary.newRegime.surcharge + summary.newRegime.cess)}
                </td>
                <td className="py-2.5 text-right font-mono tabular-nums">
                  {formatINR(summary.oldRegime.surcharge + summary.oldRegime.cess)}
                </td>
              </tr>
              <tr className="font-semibold bg-[#0F4C3A]/[0.05]">
                <td className="py-3 text-[#0F172A]">Total Tax Payable (Rounded u/s 288B)</td>
                <td className="py-3 text-right font-mono tabular-nums">{formatINR(summary.newRegime.netTaxLiability)}</td>
                <td className="py-3 text-right font-mono tabular-nums">{formatINR(summary.oldRegime.netTaxLiability)}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* Deductions Schedule */}
        <section className="print-break-inside-avoid space-y-3">
          <h3 className="text-sm font-semibold text-[#0F172A]">2. Deductions & Exemptions Schedule</h3>
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-left text-xs text-[#64748B]">
                <th className="py-2">Item</th>
                <th className="py-2">Section</th>
                <th className="py-2 text-right">Claimed</th>
                <th className="py-2 text-right">Allowed (Old)</th>
                <th className="py-2 text-right">Allowed (New)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {summary.deductionLines
                .filter((d) => d.claimed > 0 || d.allowedOld > 0 || d.allowedNew > 0)
                .map((d) => (
                  <tr key={d.key}>
                    <td className="py-2 text-[#334155]">{d.label}</td>
                    <td className="py-2 font-mono text-xs text-[#64748B]">{d.section}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatINR(d.claimed)}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatINR(d.allowedOld)}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatINR(d.allowedNew)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </section>

        {/* Applied AI Optimisation Actions */}
        {appliedRecs.length > 0 && (
          <section className="print-break-inside-avoid space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-[#0F172A]">3. Applied Optimisation Plan</h3>
              <span className="font-mono tabular-nums text-xs font-medium text-[#0F4C3A]">
                Est. Additional Savings: {formatINR(appliedSavings)}
              </span>
            </div>
            <div className="divide-y divide-[#E5E7EB] border-t border-b border-[#E5E7EB]">
              {appliedRecs.map((rec) => (
                <div key={rec.id} className="py-3 flex items-baseline justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-[#0F172A]">
                      {rec.title}{' '}
                      <span className="text-xs font-normal text-[#64748B]">({rec.section})</span>
                    </div>
                    <div className="text-xs text-[#64748B] mt-0.5">{rec.rationale}</div>
                  </div>
                  <div className="font-mono tabular-nums text-sm font-medium text-[#0F4C3A] shrink-0">
                    {formatINR(rec.estimatedTaxSaving)}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Governance Disclaimer */}
        <footer className="print-break-inside-avoid pt-6 border-t border-[#E5E7EB] text-xs text-[#64748B] leading-relaxed">
          <p className="font-medium text-[#475569] mb-1">Disclaimer & Governance Note</p>
          <p>
            This computation statement is prepared strictly for educational tax planning and
            scenario analysis under Union Budget FY 2025–26 (AY 2026–27) income tax slab rates.
            Capital gains taxed at special rates (STCG u/s 111A, LTCG u/s 112A), foreign assets,
            and AMT provisions are excluded from slab computation. Consult a qualified Chartered
            Accountant before filing Form ITR-1/2/3/4.
          </p>
        </footer>
      </article>
    </div>
  );
};
