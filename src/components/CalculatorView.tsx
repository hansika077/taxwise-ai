import React, { useState } from 'react';
import { ArrowRight, Loader2, RotateCcw, Wand2 } from 'lucide-react';
import type {
  ActiveView,
  AgeCategory,
  CityType,
  DeductionInput,
  EmploymentType,
  IncomeInput,
  TaxComparisonSummary,
  TaxProfileInput,
} from '../types/tax';
import { formatINR, formatPercent, STATUTORY_LIMITS } from '../lib/taxEngine';

interface CalculatorViewProps {
  input: TaxProfileInput;
  summary: TaxComparisonSummary;
  onChange: (next: TaxProfileInput) => void;
  onReset: () => void;
  onSavePlan: () => void;
  onNavigate: (view: ActiveView) => void;
  savingPlan: boolean;
}

interface CurrencyFieldProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint?: string;
  limit?: number;
}

const CurrencyField: React.FC<CurrencyFieldProps> = ({
  id,
  label,
  value,
  onChange,
  hint,
  limit,
}) => {
  const pct = limit && limit > 0 ? Math.min(100, Math.round((value / limit) * 100)) : null;
  const overLimit = limit !== undefined && limit > 0 && value > limit;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-[#0F172A]">
          {label}
        </label>
        {limit !== undefined && limit > 0 && (
          <span className={`text-[11px] font-mono tabular-nums ${overLimit ? 'text-[#B45309]' : 'text-[#64748B]'}`}>
            Cap {formatINR(limit)}
          </span>
        )}
      </div>
      <div className="relative">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-[#64748B] pointer-events-none">
          ₹
        </span>
        <input
          id={id}
          type="number"
          min={0}
          step={1000}
          value={value === 0 ? '' : value}
          placeholder="0"
          onChange={(e) => {
            const parsed = Number(e.target.value);
            onChange(Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0);
          }}
          className="w-full h-10 pl-7 pr-3 rounded-md border border-[#E5E7EB] bg-white text-sm font-mono tabular-nums text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]/20 focus:border-[#0F4C3A] transition-colors"
        />
      </div>
      {pct !== null && (
        <div className="h-1 w-full bg-[#F1F5F9] rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-200 ${overLimit ? 'bg-[#B45309]' : 'bg-[#0F4C3A]'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
      {hint && <p className="text-[11px] text-[#64748B] leading-snug">{hint}</p>}
    </div>
  );
};

export const CalculatorView: React.FC<CalculatorViewProps> = ({
  input,
  summary,
  onChange,
  onReset,
  onSavePlan,
  onNavigate,
  savingPlan,
}) => {
  const [nlpText, setNlpText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseStatus, setParseStatus] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const updateIncome = <K extends keyof IncomeInput>(key: K, value: IncomeInput[K]) => {
    onChange({ ...input, income: { ...input.income, [key]: value } });
  };

  const updateDeduction = <K extends keyof DeductionInput>(key: K, value: DeductionInput[K]) => {
    onChange({ ...input, deductions: { ...input.deductions, [key]: value } });
  };

  const handleSmartParse = async () => {
    if (nlpText.trim().length < 10) {
      setParseStatus({
        type: 'error',
        text: 'Please enter a short description of your salary, rent, or investments.',
      });
      return;
    }
    setParsing(true);
    setParseStatus(null);
    try {
      const resp = await fetch('/api/ai/parse-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: nlpText.trim() }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not parse your description.');
      }
      const ex = data.extracted;
      onChange({
        ...input,
        ageCategory: ex.ageCategory || input.ageCategory,
        employmentType: ex.employmentType || input.employmentType,
        cityType: ex.cityType || input.cityType,
        income: {
          ...input.income,
          grossSalary: Number(ex.grossSalary) || 0,
          basicSalary: Number(ex.basicSalary) || 0,
          hraReceived: Number(ex.hraReceived) || 0,
          annualRentPaid: Number(ex.annualRentPaid) || 0,
          bonusAndOtherSalary: Number(ex.bonusAndOtherSalary) || 0,
          rentalIncome: Number(ex.rentalIncome) || 0,
          businessIncome: Number(ex.businessIncome) || 0,
          interestIncome: Number(ex.interestIncome) || 0,
          otherIncome: Number(ex.otherIncome) || 0,
        },
        deductions: {
          ...input.deductions,
          section80C: Number(ex.section80C) || 0,
          section80CCD1B: Number(ex.section80CCD1B) || 0,
          section80CCD2: Number(ex.section80CCD2) || 0,
          section80DSelf: Number(ex.section80DSelf) || 0,
          section80DParents: Number(ex.section80DParents) || 0,
          parentsSenior: Boolean(ex.parentsSenior),
          section24b: Number(ex.section24b) || 0,
          section80E: Number(ex.section80E) || 0,
          section80G: Number(ex.section80G) || 0,
          section80TTAorB: Number(ex.section80TTAorB) || 0,
          ltaExemption: Number(ex.ltaExemption) || 0,
          professionalTax: Number(ex.professionalTax) || 0,
        },
      });
      setParseStatus({
        type: 'ok',
        text: ex.summaryNote || 'Profile fields updated from your description.',
      });
    } catch (err) {
      setParseStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to extract values.',
      });
    } finally {
      setParsing(false);
    }
  };

  const isSeniorSelf = input.ageCategory !== 'below_60';
  const cap80DSelf = isSeniorSelf
    ? STATUTORY_LIMITS.SECTION_80D_SELF_SENIOR
    : STATUTORY_LIMITS.SECTION_80D_SELF_UNDER_60;
  const cap80DParents = input.deductions.parentsSenior
    ? STATUTORY_LIMITS.SECTION_80D_PARENTS_SENIOR
    : STATUTORY_LIMITS.SECTION_80D_PARENTS_UNDER_60;
  const cap80CCD2New = Math.round(input.income.basicSalary * STATUTORY_LIMITS.SECTION_80CCD_2_NEW_PCT);
  const cap80TTAorB = isSeniorSelf
    ? STATUTORY_LIMITS.SECTION_80TTB
    : STATUTORY_LIMITS.SECTION_80TTA;

  return (
    <div className="space-y-6">
      {/* Natural language smart intake */}
      <section className="bg-white border border-[#E5E7EB] rounded-lg p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Quick Describe with AI</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Describe your income, rent, and investments in plain English to fill the form below automatically.
            </p>
          </div>
          <button
            onClick={() =>
              setNlpText(
                'Salaried in Mumbai earning 19.2 lakh with 8.5L basic and 3.4L HRA. I pay 35k/month rent, invest 1.5L in EPF and ELSS, 50k in NPS, 25k health insurance for myself and 45k for senior parents, and 1.6L home loan interest.',
              )
            }
            className="text-xs font-medium text-[#0F4C3A] hover:underline cursor-pointer whitespace-nowrap"
          >
            Try example
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <textarea
            value={nlpText}
            onChange={(e) => setNlpText(e.target.value)}
            rows={2}
            placeholder="e.g., I earn ₹15L salary with ₹6.5L basic in Bengaluru, pay ₹28k/month rent, invest ₹1.2L in PPF/ELSS and ₹22k in health insurance..."
            className="flex-1 px-3 py-2.5 text-sm border border-[#E5E7EB] rounded-md bg-[#F8F9FB]/60 text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0F4C3A]/20 focus:border-[#0F4C3A] resize-none"
          />
          <button
            onClick={handleSmartParse}
            disabled={parsing}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:self-end text-sm font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {parsing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
            {parsing ? 'Parsing...' : 'Parse Inputs'}
          </button>
        </div>
        {parseStatus && (
          <p
            className={`mt-2.5 text-xs ${
              parseStatus.type === 'ok' ? 'text-[#0F4C3A]' : 'text-[#BE123C]'
            }`}
          >
            {parseStatus.text}
          </p>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Form Columns */}
        <div className="xl:col-span-8 space-y-6">
          {/* Taxpayer Profile */}
          <section className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-[#E5E7EB] pb-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A]">1. Taxpayer Profile</h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Age bracket, employment status, and city determine slab limits and HRA rules.
                </p>
              </div>
              <button
                onClick={onReset}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Clear
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="md:col-span-2">
                <label htmlFor="planName" className="block text-xs font-medium text-[#0F172A] mb-1.5">
                  Plan Label
                </label>
                <input
                  id="planName"
                  type="text"
                  maxLength={120}
                  value={input.profileName}
                  onChange={(e) => onChange({ ...input, profileName: e.target.value })}
                  className="w-full h-10 px-3 rounded-md border border-[#E5E7EB] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F4C3A]/20 focus:border-[#0F4C3A]"
                />
              </div>

              <div>
                <span className="block text-xs font-medium text-[#0F172A] mb-1.5">Age Group</span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-md">
                  {(
                    [
                      { id: 'below_60', label: '< 60' },
                      { id: 'senior_60_79', label: '60–79' },
                      { id: 'super_senior_80_plus', label: '80+' },
                    ] as { id: AgeCategory; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ ...input, ageCategory: opt.id })}
                      className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        input.ageCategory === opt.id
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#0F172A] mb-1.5">City Type (for HRA)</span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-[#F1F5F9] rounded-md">
                  {(
                    [
                      { id: 'metro', label: 'Metro (50%)' },
                      { id: 'non_metro', label: 'Non-Metro (40%)' },
                    ] as { id: CityType; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ ...input, cityType: opt.id })}
                      className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        input.cityType === opt.id
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-2">
                <span className="block text-xs font-medium text-[#0F172A] mb-1.5">Primary Income Type</span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F5F9] rounded-md max-w-md">
                  {(
                    [
                      { id: 'salaried', label: 'Salaried' },
                      { id: 'self_employed', label: 'Self-Employed' },
                      { id: 'freelancer', label: 'Freelancer' },
                    ] as { id: EmploymentType; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ ...input, employmentType: opt.id })}
                      className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        input.employmentType === opt.id
                          ? 'bg-white text-[#0F172A] shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Income Sources */}
          <section className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-5">
            <div className="border-b border-[#E5E7EB] pb-4">
              <h2 className="text-base font-semibold text-[#0F172A]">2. Annual Income Sources</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Enter annual INR amounts across applicable heads of income for FY 2025–26.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <CurrencyField
                id="grossSalary"
                label="Gross Annual Salary"
                value={input.income.grossSalary}
                onChange={(v) => updateIncome('grossSalary', v)}
                hint="Excluding bonus entered below"
              />
              <CurrencyField
                id="bonusAndOtherSalary"
                label="Annual Bonus & Variable Pay"
                value={input.income.bonusAndOtherSalary}
                onChange={(v) => updateIncome('bonusAndOtherSalary', v)}
              />
              <CurrencyField
                id="basicSalary"
                label="Basic Salary (+ DA)"
                value={input.income.basicSalary}
                onChange={(v) => updateIncome('basicSalary', v)}
                hint="Used to calculate HRA exemption & 80CCD(2) cap"
              />
              <CurrencyField
                id="hraReceived"
                label="HRA Received (Annual)"
                value={input.income.hraReceived}
                onChange={(v) => updateIncome('hraReceived', v)}
              />
              <CurrencyField
                id="annualRentPaid"
                label="Actual Rent Paid (Annual)"
                value={input.income.annualRentPaid}
                onChange={(v) => updateIncome('annualRentPaid', v)}
                hint={`Computed Old Regime HRA exemption: ${formatINR(summary.hraExemption)}`}
              />
              <CurrencyField
                id="rentalIncome"
                label="Net Rental Income (House Property)"
                value={input.income.rentalIncome}
                onChange={(v) => updateIncome('rentalIncome', v)}
                hint="Automatic 30% standard deduction applied under Sec 24(a)"
              />
              <CurrencyField
                id="businessIncome"
                label="Business / Freelance Net Profit"
                value={input.income.businessIncome}
                onChange={(v) => updateIncome('businessIncome', v)}
              />
              <CurrencyField
                id="interestIncome"
                label="Savings & FD Interest Income"
                value={input.income.interestIncome}
                onChange={(v) => updateIncome('interestIncome', v)}
              />
              <CurrencyField
                id="otherIncome"
                label="Other Taxable Income (Dividends, etc.)"
                value={input.income.otherIncome}
                onChange={(v) => updateIncome('otherIncome', v)}
              />
            </div>
          </section>

          {/* Eligible Deductions */}
          <section className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-5">
            <div className="border-b border-[#E5E7EB] pb-4">
              <h2 className="text-base font-semibold text-[#0F172A]">3. Deductions & Exemptions</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Statutory caps are enforced automatically. Note: Employer NPS u/s 80CCD(2) applies in both regimes.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <CurrencyField
                id="sec80c"
                label="Section 80C (EPF, PPF, ELSS, LIC)"
                value={input.deductions.section80C}
                onChange={(v) => updateDeduction('section80C', v)}
                limit={STATUTORY_LIMITS.SECTION_80C}
                hint="Old Regime only"
              />
              <CurrencyField
                id="sec80ccd1b"
                label="Section 80CCD(1B) Voluntary NPS"
                value={input.deductions.section80CCD1B}
                onChange={(v) => updateDeduction('section80CCD1B', v)}
                limit={STATUTORY_LIMITS.SECTION_80CCD_1B}
                hint="Additional above 80C (Old Regime)"
              />
              <CurrencyField
                id="sec80ccd2"
                label="Section 80CCD(2) Employer NPS"
                value={input.deductions.section80CCD2}
                onChange={(v) => updateDeduction('section80CCD2', v)}
                limit={cap80CCD2New > 0 ? cap80CCD2New : undefined}
                hint="Allowed in both regimes (14% basic New, 10% Old)"
              />
              <CurrencyField
                id="sec24b"
                label="Section 24(b) Home Loan Interest"
                value={input.deductions.section24b}
                onChange={(v) => updateDeduction('section24b', v)}
                limit={STATUTORY_LIMITS.SECTION_24B}
                hint="Self-occupied property (Old Regime)"
              />
              <CurrencyField
                id="sec80dSelf"
                label="Section 80D Health Insurance (Self)"
                value={input.deductions.section80DSelf}
                onChange={(v) => updateDeduction('section80DSelf', v)}
                limit={cap80DSelf}
              />
              <div className="space-y-2">
                <CurrencyField
                  id="sec80dParents"
                  label="Section 80D Health Insurance (Parents)"
                  value={input.deductions.section80DParents}
                  onChange={(v) => updateDeduction('section80DParents', v)}
                  limit={cap80DParents}
                />
                <label className="inline-flex items-center gap-2 text-xs text-[#475569] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={input.deductions.parentsSenior}
                    onChange={(e) => updateDeduction('parentsSenior', e.target.checked)}
                    className="rounded border-[#CBD5E1] text-[#0F4C3A] focus:ring-[#0F4C3A]"
                  />
                  Parents are senior citizens (60+ years)
                </label>
              </div>
              <CurrencyField
                id="sec80e"
                label="Section 80E Education Loan Interest"
                value={input.deductions.section80E}
                onChange={(v) => updateDeduction('section80E', v)}
                hint="No upper limit for up to 8 years"
              />
              <CurrencyField
                id="sec80g"
                label="Section 80G Donations (Eligible)"
                value={input.deductions.section80G}
                onChange={(v) => updateDeduction('section80G', v)}
              />
              <CurrencyField
                id="sec80tta"
                label={isSeniorSelf ? 'Section 80TTB Bank Interest' : 'Section 80TTA Savings Interest'}
                value={input.deductions.section80TTAorB}
                onChange={(v) => updateDeduction('section80TTAorB', v)}
                limit={cap80TTAorB}
              />
              <CurrencyField
                id="lta"
                label="Leave Travel Allowance (LTA)"
                value={input.deductions.ltaExemption}
                onChange={(v) => updateDeduction('ltaExemption', v)}
              />
              <CurrencyField
                id="profTax"
                label="Professional Tax (Sec 16(iii))"
                value={input.deductions.professionalTax}
                onChange={(v) => updateDeduction('professionalTax', v)}
                limit={STATUTORY_LIMITS.PROFESSIONAL_TAX}
              />
            </div>
          </section>
        </div>

        {/* Sticky live summary rail */}
        <aside className="xl:col-span-4 xl:sticky xl:top-20 bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-[#64748B]">Live Calculation · FY 2025–26</p>
            <h3 className="text-lg font-semibold text-[#0F172A] mt-1">
              {summary.recommendedRegime === 'new' ? 'New Regime Optimal' : 'Old Regime Optimal'}
            </h3>
            <p className="text-xs text-[#0F4C3A] font-medium mt-0.5 font-mono tabular-nums">
              Saves {formatINR(summary.taxSavings)} annually
            </p>
          </div>

          <div className="divide-y divide-[#E5E7EB] text-sm">
            <div className="py-2.5 flex justify-between">
              <span className="text-[#475569]">Gross Total Income</span>
              <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                {formatINR(summary.grossTotalIncome)}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#475569]">New Taxable Income</span>
              <span className="font-mono tabular-nums text-[#0F172A]">
                {formatINR(summary.newRegime.taxableIncome)}
              </span>
            </div>
            <div className="py-2.5 flex justify-between">
              <span className="text-[#475569]">Old Taxable Income</span>
              <span className="font-mono tabular-nums text-[#0F172A]">
                {formatINR(summary.oldRegime.taxableIncome)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div
              className={`p-3.5 rounded-md border ${
                summary.recommendedRegime === 'new'
                  ? 'border-[#0F4C3A] bg-[#0F4C3A]/[0.04]'
                  : 'border-[#E5E7EB] bg-[#F8F9FB]'
              }`}
            >
              <div className="text-[11px] font-medium text-[#64748B]">New Regime Tax</div>
              <div className="font-mono tabular-nums text-base font-semibold text-[#0F172A] mt-1">
                {formatINR(summary.newRegime.netTaxLiability)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#64748B] mt-0.5">
                {formatPercent(summary.newRegime.effectiveTaxRate)} eff.
              </div>
            </div>

            <div
              className={`p-3.5 rounded-md border ${
                summary.recommendedRegime === 'old'
                  ? 'border-[#0F4C3A] bg-[#0F4C3A]/[0.04]'
                  : 'border-[#E5E7EB] bg-[#F8F9FB]'
              }`}
            >
              <div className="text-[11px] font-medium text-[#64748B]">Old Regime Tax</div>
              <div className="font-mono tabular-nums text-base font-semibold text-[#0F172A] mt-1">
                {formatINR(summary.oldRegime.netTaxLiability)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-[#64748B] mt-0.5">
                {formatPercent(summary.oldRegime.effectiveTaxRate)} eff.
              </div>
            </div>
          </div>

          {summary.additionalDeductionsForOldToBeatNew !== null && (
            <div className="text-xs text-[#475569] bg-[#F8F9FB] border border-[#E5E7EB] rounded-md p-3 leading-relaxed">
              You would need roughly{' '}
              <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                {formatINR(summary.additionalDeductionsForOldToBeatNew)}
              </span>{' '}
              in additional Old Regime deductions for Old to beat the New Regime.
            </div>
          )}

          <div className="space-y-2 pt-2">
            <button
              onClick={onSavePlan}
              disabled={savingPlan}
              className="w-full py-2.5 text-sm font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors cursor-pointer disabled:opacity-60"
            >
              {savingPlan ? 'Saving Plan...' : 'Save Tax Plan'}
            </button>
            <button
              onClick={() => onNavigate('comparison')}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#E5E7EB] rounded-md hover:bg-[#F8F9FB] transition-colors cursor-pointer"
            >
              View Detailed Comparison
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
