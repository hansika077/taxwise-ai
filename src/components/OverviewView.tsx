import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, FolderOpen, Trash2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ActiveView, SavedTaxPlan, TaxComparisonSummary, TaxProfileInput } from '../types/tax';
import { formatINR, formatINRCompact, formatPercent } from '../lib/taxEngine';

const HERO_IMAGE = '/src/assets/images/indian_finance_desk_1797953180135.jpg';

interface OverviewViewProps {
  input: TaxProfileInput;
  summary: TaxComparisonSummary;
  user: User | null;
  savedPlans: SavedTaxPlan[];
  loadingPlans: boolean;
  onNavigate: (view: ActiveView) => void;
  onLoadPlan: (plan: SavedTaxPlan) => void;
  onDeletePlan: (planId: string) => void;
  onSignIn: () => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  input,
  summary,
  user,
  savedPlans,
  loadingPlans,
  onNavigate,
  onLoadPlan,
  onDeletePlan,
  onSignIn,
}) => {
  const recommended = summary.recommendedRegime === 'new' ? summary.newRegime : summary.oldRegime;
  const regimeLabel = summary.recommendedRegime === 'new' ? 'New Tax Regime' : 'Old Tax Regime';

  const chartData = [
    {
      name: 'Base Tax',
      New: summary.newRegime.baseTax,
      Old: summary.oldRegime.baseTax,
    },
    {
      name: 'Rebate & Relief',
      New: summary.newRegime.rebate87A + summary.newRegime.marginalRelief87A,
      Old: summary.oldRegime.rebate87A + summary.oldRegime.marginalRelief87A,
    },
    {
      name: 'Surcharge & Cess',
      New: summary.newRegime.surcharge + summary.newRegime.cess,
      Old: summary.oldRegime.surcharge + summary.oldRegime.cess,
    },
    {
      name: 'Net Liability',
      New: summary.newRegime.netTaxLiability,
      Old: summary.oldRegime.netTaxLiability,
    },
  ];

  const miniShareData = [
    {
      name: 'New Regime',
      tax: summary.newRegime.netTaxLiability,
      fill: summary.recommendedRegime === 'new' ? '#0F4C3A' : '#94A3B8',
    },
    {
      name: 'Old Regime',
      tax: summary.oldRegime.netTaxLiability,
      fill: summary.recommendedRegime === 'old' ? '#0F4C3A' : '#94A3B8',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Split Hero Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E5E7EB] rounded-lg overflow-hidden items-stretch">
        <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#64748B]">
              {input.financialYear}
              <span className="mx-2" aria-hidden="true">·</span>
              Active Plan: {input.profileName}
            </p>
            <h1 className="text-[28px] lg:text-[34px] font-semibold tracking-tight text-[#0F172A] leading-[1.15]">
              {summary.taxSavings > 0
                ? `${regimeLabel} saves you ${formatINR(summary.taxSavings)}`
                : 'Both tax regimes result in identical tax liability'}
            </h1>
            <p className="text-[15px] text-[#475569] leading-relaxed max-w-[60ch]">
              {summary.taxSavings > 0 ? (
                <>
                  On a gross annual income of{' '}
                  <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                    {formatINR(summary.grossTotalIncome)}
                  </span>
                  , choosing the {regimeLabel} lowers your effective tax rate to{' '}
                  <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                    {formatPercent(recommended.effectiveTaxRate)}
                  </span>{' '}
                  and frees up{' '}
                  <span className="font-mono tabular-nums font-medium text-[#0F4C3A]">
                    {formatINR(summary.monthlySavings)}
                  </span>{' '}
                  per month.
                </>
              ) : (
                'Adjust your income sources, rent, or eligible Chapter VI-A deductions to evaluate regime differences for FY 2025–26.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              onClick={() => onNavigate('calculator')}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Update Income & Deductions
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('advisor')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F172A] hover:text-[#0F4C3A] transition-colors cursor-pointer whitespace-nowrap shrink-0 underline underline-offset-4 decoration-[#CBD5E1] hover:decoration-[#0F4C3A]"
            >
              Generate AI Recommendations
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-[#E2E8F0]">
          <img
            src={HERO_IMAGE}
            alt="Minimalist financial planning desk with emerald notebook and brass paperweight"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/75 via-[#0F172A]/20 to-transparent flex items-end p-6">
            <div className="text-white space-y-1">
              <div className="text-xs text-white/80">Estimated Annual Take-Home ({regimeLabel})</div>
              <div className="font-mono tabular-nums text-2xl font-semibold">
                {formatINR(recommended.annualTakeHome)}
              </div>
              <div className="text-xs text-white/80 font-mono tabular-nums">
                {formatINR(recommended.monthlyTakeHome)} / month net
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-column KPI strip */}
      <section className="bg-white border border-[#E5E7EB] rounded-lg grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB]">
        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B]">Gross Annual Income</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
            {formatINR(summary.grossTotalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {input.employmentType === 'salaried' ? 'Salaried' : input.employmentType === 'freelancer' ? 'Freelancer' : 'Self-employed'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            {input.cityType === 'metro' ? 'Metro' : 'Non-metro'}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B]">New Regime Liability</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
            {formatINR(summary.newRegime.netTaxLiability)}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B] font-mono tabular-nums">
            Effective {formatPercent(summary.newRegime.effectiveTaxRate)}
            {summary.recommendedRegime === 'new' ? ' · Recommended' : ''}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B]">Old Regime Liability</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
            {formatINR(summary.oldRegime.netTaxLiability)}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B] font-mono tabular-nums">
            Effective {formatPercent(summary.oldRegime.effectiveTaxRate)}
            {summary.recommendedRegime === 'old' ? ' · Recommended' : ''}
          </p>
        </div>

        <div className="p-6">
          <p className="text-xs font-medium text-[#64748B]">Optimal Tax Savings</p>
          <p className="mt-2 font-mono tabular-nums text-2xl font-semibold text-[#0F4C3A]">
            {formatINR(summary.taxSavings)}
          </p>
          <p className="mt-1.5 text-xs text-[#64748B] font-mono tabular-nums">
            {formatINR(summary.monthlySavings)} saved / month
          </p>
        </div>
      </section>

      {/* Analytical Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-lg p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-6">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">Tax Liability Components</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                FY 2025–26 breakdown across slab tax, rebates, cess, and net payable
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#475569]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#0F4C3A]" />
                New Regime
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#64748B]" />
                Old Regime
              </span>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} barGap={6} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis
                  dataKey="name"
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
                <Bar dataKey="New" fill="#0F4C3A" radius={[4, 4, 0, 0]} maxBarSize={36} />
                <Bar dataKey="Old" fill="#64748B" radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-4 bg-white border border-[#E5E7EB] rounded-lg p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Regime Verdict</h2>
            <p className="text-xs text-[#64748B] mt-0.5">Direct comparison of net annual tax</p>

            <div className="h-[140px] w-full mt-5">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={miniShareData} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={84}
                    tick={{ fill: '#0F172A', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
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
                  <Bar dataKey="tax" radius={[0, 4, 4, 0]} barSize={24}>
                    {miniShareData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E7EB] space-y-2 text-xs text-[#475569]">
            <div className="flex justify-between">
              <span>Eligible Deductions (Old)</span>
              <span className="font-mono tabular-nums text-[#0F172A]">
                {formatINR(summary.totalEligibleDeductionsOld)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Eligible Deductions (New)</span>
              <span className="font-mono tabular-nums text-[#0F172A]">
                {formatINR(summary.totalEligibleDeductionsNew)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#F1F5F9]">
              <span>Breakeven Note</span>
              <span className="text-right font-medium text-[#0F172A] max-w-[170px]">
                {summary.recommendedRegime === 'old'
                  ? 'Old Regime already optimal'
                  : summary.additionalDeductionsForOldToBeatNew
                    ? `+${formatINRCompact(summary.additionalDeductionsForOldToBeatNew)} needed`
                    : 'New Regime tax-free'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Saved Tax Plans */}
      <section className="bg-white border border-[#E5E7EB] rounded-lg">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Saved Tax Plans</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Compare previous FY 2025–26 scenarios stored in your private account
            </p>
          </div>
          {!user && (
            <button
              onClick={onSignIn}
              className="px-4 py-2 text-xs font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors cursor-pointer whitespace-nowrap"
            >
              Sign in with Google
            </button>
          )}
        </div>

        {!user ? (
          <div className="px-6 py-10 text-center">
            <FolderOpen className="w-6 h-6 text-[#94A3B8] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#0F172A]">No cloud plans linked yet</p>
            <p className="text-xs text-[#64748B] mt-1 max-w-md mx-auto">
              You can calculate and explore freely right now. Sign in with Google to save multiple
              tax scenarios, track changes, and persist AI recommendation evaluations.
            </p>
          </div>
        ) : loadingPlans ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-11 bg-[#F1F5F9] rounded animate-pulse" />
            ))}
          </div>
        ) : savedPlans.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#0F172A]">No saved tax plans yet</p>
            <p className="text-xs text-[#64748B] mt-1 mb-4">
              Save your current calculation using the Save Plan button in the top bar.
            </p>
            <button
              onClick={() => onNavigate('calculator')}
              className="px-4 py-2 text-xs font-medium text-[#0F4C3A] border border-[#0F4C3A]/30 rounded-md hover:bg-[#0F4C3A]/[0.05] transition-colors cursor-pointer"
            >
              Open Tax Calculator
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E5E7EB] text-left text-xs font-medium text-[#64748B] bg-[#F8F9FB]">
                  <th className="px-6 py-3">Plan Name</th>
                  <th className="px-4 py-3 text-right">Gross Income</th>
                  <th className="px-4 py-3 text-right">New Tax</th>
                  <th className="px-4 py-3 text-right">Old Tax</th>
                  <th className="px-4 py-3">Optimal</th>
                  <th className="px-6 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {savedPlans.map((plan) => (
                  <tr key={plan.id} className="hover:bg-[#F8F9FB]/70 transition-colors">
                    <td className="px-6 py-3 font-medium text-[#0F172A]">{plan.planName}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#0F172A]">
                      {formatINR(plan.grossTotalIncome)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">
                      {formatINR(plan.newRegimeTax)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#475569]">
                      {formatINR(plan.oldRegimeTax)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#0F4C3A] font-medium">
                      {plan.recommendedRegime === 'new' ? 'New Regime' : 'Old Regime'}
                      <span className="text-[#64748B] font-normal"> · saves {formatINRCompact(plan.taxSavings)}</span>
                    </td>
                    <td className="px-6 py-3 text-right">
                      <div className="inline-flex items-center gap-3">
                        <button
                          onClick={() => onLoadPlan(plan)}
                          className="text-xs font-medium text-[#0F4C3A] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          Load
                        </button>
                        <button
                          onClick={() => onDeletePlan(plan.id)}
                          className="text-[#64748B] hover:text-[#BE123C] transition-colors cursor-pointer"
                          aria-label={`Delete ${plan.planName}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
