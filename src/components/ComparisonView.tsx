import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { TaxComparisonSummary } from '../types/tax';
import { formatINR, formatINRCompact, formatPercent } from '../lib/taxEngine';

interface ComparisonViewProps {
  summary: TaxComparisonSummary;
}

export const ComparisonView: React.FC<ComparisonViewProps> = ({ summary }) => {
  const { oldRegime, newRegime } = summary;

  const summaryRows = [
    { label: 'Gross Total Income', oldVal: oldRegime.grossTotalIncome, newVal: newRegime.grossTotalIncome },
    { label: 'Standard Deduction (Salaried)', oldVal: oldRegime.standardDeduction, newVal: newRegime.standardDeduction },
    { label: 'HRA Exemption u/s 10(13A)', oldVal: oldRegime.hraExemption, newVal: 0 },
    { label: 'House Property 30% Std Deduction', oldVal: oldRegime.housePropertyStdDeduction, newVal: newRegime.housePropertyStdDeduction },
    { label: 'Chapter VI-A & Other Deductions', oldVal: oldRegime.totalChapterVIADeductions, newVal: newRegime.totalChapterVIADeductions },
    { label: 'Net Taxable Income (Sec 288A)', oldVal: oldRegime.taxableIncome, newVal: newRegime.taxableIncome, bold: true },
    { label: 'Tax as per Income Slabs', oldVal: oldRegime.baseTax, newVal: newRegime.baseTax },
    { label: 'Less: Section 87A Rebate', oldVal: -oldRegime.rebate87A, newVal: -newRegime.rebate87A },
    { label: 'Less: Marginal Relief u/s 87A', oldVal: -oldRegime.marginalRelief87A, newVal: -newRegime.marginalRelief87A },
    { label: 'Surcharge (after relief)', oldVal: oldRegime.surcharge, newVal: newRegime.surcharge },
    { label: 'Health & Education Cess (4%)', oldVal: oldRegime.cess, newVal: newRegime.cess },
    { label: 'Net Tax Liability (Sec 288B)', oldVal: oldRegime.netTaxLiability, newVal: newRegime.netTaxLiability, highlight: true },
    { label: 'Monthly Tax Outflow', oldVal: oldRegime.monthlyTax, newVal: newRegime.monthlyTax },
    { label: 'Annual Take-Home', oldVal: oldRegime.annualTakeHome, newVal: newRegime.annualTakeHome },
  ];

  const comparisonChartData = [
    { metric: 'Taxable Income', Old: oldRegime.taxableIncome, New: newRegime.taxableIncome },
    { metric: 'Slab Tax', Old: oldRegime.baseTax, New: newRegime.baseTax },
    { metric: 'Net Tax', Old: oldRegime.netTaxLiability, New: newRegime.netTaxLiability },
  ];

  return (
    <div className="space-y-6">
      {/* Side-by-side summary banner */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div
          className={`bg-white border rounded-lg p-6 ${
            summary.recommendedRegime === 'new' ? 'border-[#0F4C3A]' : 'border-[#E5E7EB]'
          }`}
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[#0F172A]">New Tax Regime</h2>
            <span className={`text-xs font-medium ${summary.recommendedRegime === 'new' ? 'text-[#0F4C3A]' : 'text-[#64748B]'}`}>
              {summary.recommendedRegime === 'new' ? 'Recommended · Lower Tax' : 'Higher Liability'}
            </span>
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-semibold text-[#0F172A]">
            {formatINR(newRegime.netTaxLiability)}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B] font-mono tabular-nums">
            Effective Rate {formatPercent(newRegime.effectiveTaxRate)}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Take-home {formatINR(newRegime.monthlyTakeHome)}/mo
          </p>
        </div>

        <div
          className={`bg-white border rounded-lg p-6 ${
            summary.recommendedRegime === 'old' ? 'border-[#0F4C3A]' : 'border-[#E5E7EB]'
          }`}
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-[#0F172A]">Old Tax Regime</h2>
            <span className={`text-xs font-medium ${summary.recommendedRegime === 'old' ? 'text-[#0F4C3A]' : 'text-[#64748B]'}`}>
              {summary.recommendedRegime === 'old' ? 'Recommended · Lower Tax' : 'Higher Liability'}
            </span>
          </div>
          <p className="mt-3 font-mono tabular-nums text-3xl font-semibold text-[#0F172A]">
            {formatINR(oldRegime.netTaxLiability)}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B] font-mono tabular-nums">
            Effective Rate {formatPercent(oldRegime.effectiveTaxRate)}
            <span className="mx-1.5" aria-hidden="true">·</span>
            Take-home {formatINR(oldRegime.monthlyTakeHome)}/mo
          </p>
        </div>
      </section>

      {/* Charts row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-6">
          <h3 className="text-base font-semibold text-[#0F172A]">Breakeven Deduction Curve</h3>
          <p className="text-xs text-[#64748B] mt-0.5 mb-5">
            Old Regime net tax drops as deductions rise; compare against your current New Regime tax line.
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={summary.breakevenCurve} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis
                  dataKey="deductionsLakhs"
                  tickFormatter={(v) => `₹${v}L`}
                  tick={{ fill: '#64748B', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(Number(v))}
                  tick={{ fill: '#64748B', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip
                  labelFormatter={(v) => `Old Regime Deductions: ₹${v}L`}
                  formatter={(value) => formatINR(Number(value))}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E7EB',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="oldTax"
                  name="Old Regime Tax"
                  stroke="#0F4C3A"
                  strokeWidth={2.25}
                  dot={{ r: 2.5, fill: '#0F4C3A' }}
                />
                <Line
                  type="monotone"
                  dataKey="newTax"
                  name="New Regime Tax"
                  stroke="#64748B"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  dot={false}
                />
                <ReferenceLine
                  x={Math.min(10, Math.round(summary.totalEligibleDeductionsOld / 100_000))}
                  stroke="#B45309"
                  strokeDasharray="3 3"
                  label={{ value: 'You', position: 'top', fill: '#B45309', fontSize: 11 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-lg p-6">
          <h3 className="text-base font-semibold text-[#0F172A]">Income vs. Tax Liability</h3>
          <p className="text-xs text-[#64748B] mt-0.5 mb-5">
            Visualizing taxable base reduction and resulting final payable amount across regimes.
          </p>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonChartData} barGap={8} margin={{ top: 8, right: 16, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="metric"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E5E7EB' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v) => formatINRCompact(Number(v))}
                  tick={{ fill: '#64748B', fontSize: 12, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                  width={68}
                />
                <Tooltip
                  formatter={(value) => formatINR(Number(value))}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E5E7EB',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'IBM Plex Mono',
                  }}
                />
                <Bar dataKey="New" fill="#0F4C3A" radius={[4, 4, 0, 0]} maxBarSize={42} />
                <Bar dataKey="Old" fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Side-by-side computation statement */}
      <section className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <h3 className="text-base font-semibold text-[#0F172A]">Line-by-Line Computation Comparison</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8F9FB] text-left text-xs font-medium text-[#64748B]">
                <th className="px-6 py-3">Component</th>
                <th className="px-4 py-3 text-right">New Regime</th>
                <th className="px-4 py-3 text-right">Old Regime</th>
                <th className="px-6 py-3 text-right">Difference (Old − New)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {summaryRows.map((row) => {
                const diff = row.oldVal - row.newVal;
                return (
                  <tr
                    key={row.label}
                    className={
                      row.highlight
                        ? 'bg-[#0F4C3A]/[0.05] font-semibold'
                        : row.bold
                          ? 'bg-[#F8F9FB] font-medium'
                          : 'hover:bg-[#F8F9FB]/60'
                    }
                  >
                    <td className="px-6 py-3 text-[#0F172A]">{row.label}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                      {row.newVal < 0 ? `−${formatINR(Math.abs(row.newVal))}` : formatINR(row.newVal)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                      {row.oldVal < 0 ? `−${formatINR(Math.abs(row.oldVal))}` : formatINR(row.oldVal)}
                    </td>
                    <td
                      className={`px-6 py-3 text-right font-mono tabular-nums ${
                        diff === 0 ? 'text-[#94A3B8]' : 'text-[#475569]'
                      }`}
                    >
                      {diff === 0 ? '—' : `${diff > 0 ? '+' : '−'}${formatINR(Math.abs(diff))}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Slab Breakdown Tables */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB]">
            <h3 className="text-base font-semibold text-[#0F172A]">New Regime Slab Breakdown (FY 2025–26)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8F9FB] text-left text-xs font-medium text-[#64748B]">
                  <th className="px-5 py-2.5">Income Slab</th>
                  <th className="px-3 py-2.5 text-right">Rate</th>
                  <th className="px-3 py-2.5 text-right">Taxable Portion</th>
                  <th className="px-5 py-2.5 text-right">Tax</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {newRegime.slabBreakdown.map((slab) => (
                  <tr key={slab.label}>
                    <td className="px-5 py-2.5 text-[#0F172A] whitespace-nowrap">{slab.label}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#64748B]">
                      {(slab.rate * 100).toFixed(0)}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569]">
                      {formatINR(slab.taxableAmount)}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                      {formatINR(slab.tax)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB]">
            <h3 className="text-base font-semibold text-[#0F172A]">Old Regime Slab Breakdown (FY 2025–26)</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] bg-[#F8F9FB] text-left text-xs font-medium text-[#64748B]">
                  <th className="px-5 py-2.5">Income Slab</th>
                  <th className="px-3 py-2.5 text-right">Rate</th>
                  <th className="px-3 py-2.5 text-right">Taxable Portion</th>
                  <th className="px-5 py-2.5 text-right">Tax</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {oldRegime.slabBreakdown.map((slab) => (
                  <tr key={slab.label}>
                    <td className="px-5 py-2.5 text-[#0F172A] whitespace-nowrap">{slab.label}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#64748B]">
                      {(slab.rate * 100).toFixed(0)}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#475569]">
                      {formatINR(slab.taxableAmount)}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                      {formatINR(slab.tax)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Deduction eligibility table */}
      <section className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB]">
          <h3 className="text-base font-semibold text-[#0F172A]">Deduction Eligibility Matrix</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8F9FB] text-left text-xs font-medium text-[#64748B]">
                <th className="px-6 py-3">Deduction / Exemption</th>
                <th className="px-4 py-3">Section</th>
                <th className="px-4 py-3 text-right">Claimed</th>
                <th className="px-4 py-3 text-right">Allowed (Old)</th>
                <th className="px-6 py-3 text-right">Allowed (New)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {summary.deductionLines.map((line) => (
                <tr key={line.key} className="hover:bg-[#F8F9FB]/60">
                  <td className="px-6 py-3">
                    <div className="font-medium text-[#0F172A]">{line.label}</div>
                    <div className="text-xs text-[#64748B]">{line.note}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#475569] whitespace-nowrap">{line.section}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">
                    {formatINR(line.claimed)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                    {formatINR(line.allowedOld)}
                  </td>
                  <td className="px-6 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                    {formatINR(line.allowedNew)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
