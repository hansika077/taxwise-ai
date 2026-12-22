import React, { useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import type { ConceptChatMessage, TaxComparisonSummary } from '../types/tax';
import { NEW_REGIME_SLABS_FY2526, getOldRegimeSlabs } from '../lib/taxEngine';

const GUIDE_IMAGE = '/src/assets/images/tax_planning_architecture_1797953180246.jpg';

interface GuideViewProps {
  summary: TaxComparisonSummary;
}

type GuideTab = 'slabs' | 'deductions' | 'heads' | 'rules';

const STARTER_QUESTIONS = [
  'How does the ₹12 lakh tax-free limit work in FY 2025–26 New Regime?',
  'What is marginal relief just above ₹12,00,000 taxable income?',
  'Can I claim HRA and Section 80C under the New Tax Regime?',
  'How does Employer NPS (Section 80CCD(2)) help in both regimes?',
];

const DEDUCTION_REFERENCE = [
  { section: '16(ia)', title: 'Standard Deduction', limit: '₹75,000 (New) / ₹50,000 (Old)', regime: 'Both', note: 'Automatic deduction for salaried employees and pensioners.' },
  { section: '10(13A)', title: 'House Rent Allowance (HRA)', limit: 'Min of HRA, 50%/40% basic, rent − 10% basic', regime: 'Old', note: 'Requires rent receipts and landlord PAN if annual rent exceeds ₹1L.' },
  { section: '80C', title: 'EPF, PPF, ELSS, LIC, Tuition', limit: '₹1,50,000 combined', regime: 'Old', note: 'Core long-term savings and home loan principal repayment bucket.' },
  { section: '80CCD(1B)', title: 'Voluntary NPS Tier-I', limit: '₹50,000 additional', regime: 'Old', note: 'Over and above Section 80C limit.' },
  { section: '80CCD(2)', title: 'Employer NPS Contribution', limit: '14% of Basic (New) / 10% (Old)', regime: 'Both', note: 'One of the strongest deductions available under the New Regime.' },
  { section: '80D', title: 'Health Insurance Premiums', limit: '₹25K–₹50K self + ₹25K–₹50K parents', regime: 'Old', note: 'Higher ₹50,000 limit applies to senior citizens (60+).' },
  { section: '24(b)', title: 'Home Loan Interest', limit: '₹2,00,000 (self-occupied)', regime: 'Old', note: 'No cap on let-out property, subject to ₹2L loss set-off cap.' },
  { section: '80E', title: 'Higher Education Loan Interest', limit: 'No monetary cap', regime: 'Old', note: 'Available for up to 8 consecutive assessment years.' },
  { section: '80TTA / 80TTB', title: 'Bank Interest Deduction', limit: '₹10,000 (<60) / ₹50,000 (60+)', regime: 'Old', note: '80TTB covers both savings and fixed deposit interest for seniors.' },
];

const INCOME_HEADS = [
  { head: 'Income from Salary', scope: 'Basic pay, HRA, bonuses, allowances, perquisites, and retirement benefits.' },
  { head: 'Income from House Property', scope: 'Rental income from let-out properties (after municipal tax and 30% standard deduction) or interest deduction on self-occupied homes.' },
  { head: 'Profits & Gains of Business or Profession', scope: 'Net earnings from businesses, consulting, freelancing, and professional practices (including presumptive taxation u/s 44AD/44ADA).' },
  { head: 'Capital Gains', scope: 'Profits from selling listed equities, mutual funds, real estate, or gold. Often taxed at special STCG/LTCG rates separate from slab rates.' },
  { head: 'Income from Other Sources', scope: 'Savings and fixed deposit interest, dividends, gifts above exempt thresholds, and family pension.' },
];

export const GuideView: React.FC<GuideViewProps> = ({ summary }) => {
  const [tab, setTab] = useState<GuideTab>('slabs');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ConceptChatMessage[]>([]);

  const askQuestion = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (trimmed.length < 3 || loading) return;

    const userMsg: ConceptChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setMessages((prev) => [...prev, userMsg]);
    setQuestion('');
    setLoading(true);
    setError(null);

    try {
      const resp = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          context: {
            grossIncome: summary.grossTotalIncome,
            recommendedRegime: summary.recommendedRegime,
            taxSavings: summary.taxSavings,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not fetch explanation.');
      }
      const assistantMsg: ConceptChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        text: data.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to answer right now.');
    } finally {
      setLoading(false);
    }
  };

  const oldSlabsUnder60 = getOldRegimeSlabs('below_60');

  return (
    <div className="space-y-6">
      {/* Editorial Header Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 bg-white border border-[#E5E7EB] rounded-lg overflow-hidden items-stretch">
        <div className="lg:col-span-7 p-7 flex flex-col justify-between gap-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#64748B]">Reference Guide · Union Budget FY 2025–26</p>
            <h2 className="text-2xl font-semibold tracking-tight text-[#0F172A]">
              Understand Indian Income Tax Rules & Concepts
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed max-w-xl">
              Explore the updated FY 2025–26 tax slabs, Section 87A rebate thresholds, deduction
              eligibility, and ask plain-English questions tailored to your financial scenario.
            </p>
          </div>

          <div className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void askQuestion(question);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask any Indian tax concept question..."
                className="flex-1 h-10 px-3 text-sm border border-[#E5E7EB] rounded-md bg-[#F8F9FB]/60 text-[#0F172A] focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#0F4C3A]/20 focus:border-[#0F4C3A]"
              />
              <button
                type="submit"
                disabled={loading || question.trim().length < 3}
                className="inline-flex items-center gap-2 px-4 h-10 text-sm font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Ask
              </button>
            </form>
            <div className="flex flex-wrap gap-2">
              {STARTER_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => void askQuestion(q)}
                  disabled={loading}
                  className="text-left text-xs text-[#475569] hover:text-[#0F4C3A] underline underline-offset-4 decoration-[#CBD5E1] hover:decoration-[#0F4C3A] cursor-pointer disabled:opacity-50"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 min-h-[200px] lg:min-h-full bg-[#E2E8F0]">
          <img
            src={GUIDE_IMAGE}
            alt="Frosted glass geometric prisms representing clarity in tax planning"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* AI Concept Q&A Responses */}
      {(messages.length > 0 || error) && (
        <section className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#0F172A]">Concept Explanations</h3>
            {messages.length > 0 && (
              <button
                onClick={() => setMessages([])}
                className="text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                Clear conversation
              </button>
            )}
          </div>
          {error && <p className="text-xs text-[#BE123C]">{error}</p>}
          <div className="space-y-4 divide-y divide-[#E5E7EB]">
            {messages.map((m) => (
              <div key={m.id} className="pt-4 first:pt-0">
                <div className="flex items-center justify-between text-xs text-[#64748B] mb-1">
                  <span className="font-medium text-[#0F172A]">
                    {m.role === 'user' ? 'Your Question' : 'Tax Guide Answer'}
                  </span>
                  <span>{m.timestamp}</span>
                </div>
                <p className="text-sm text-[#334155] leading-relaxed whitespace-pre-line">{m.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Structured Reference Tabs */}
      <section className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
        <div className="px-6 pt-4 border-b border-[#E5E7EB] flex flex-wrap gap-1">
          {(
            [
              { id: 'slabs', label: 'Tax Slabs (FY 2025–26)' },
              { id: 'deductions', label: 'Deduction Sections' },
              { id: 'heads', label: '5 Heads of Income' },
              { id: 'rules', label: 'Old vs New Rules' },
            ] as { id: GuideTab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'border-[#0F4C3A] text-[#0F4C3A]'
                  : 'border-transparent text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="p-6">
          {tab === 'slabs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h4 className="text-sm font-semibold text-[#0F172A] mb-3">
                  New Tax Regime (Default · FY 2025–26)
                </h4>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-left text-xs text-[#64748B]">
                      <th className="py-2">Income Bracket</th>
                      <th className="py-2 text-right">Tax Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {NEW_REGIME_SLABS_FY2526.map((s) => (
                      <tr key={s.label}>
                        <td className="py-2.5 text-[#0F172A]">{s.label}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                          {(s.rate * 100).toFixed(0)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-[#64748B] leading-relaxed">
                  Zero tax up to ₹12,00,000 taxable income via Section 87A rebate (₹60,000 max) —
                  effectively ₹12,75,000 gross salary with the ₹75,000 standard deduction. Marginal
                  relief applies just above ₹12,00,000.
                </p>
              </div>

              <div>
                <h4 className="text-sm font-semibold text-[#0F172A] mb-3">
                  Old Tax Regime (Below 60 Years)
                </h4>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E5E7EB] text-left text-xs text-[#64748B]">
                      <th className="py-2">Income Bracket</th>
                      <th className="py-2 text-right">Tax Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {oldSlabsUnder60.map((s) => (
                      <tr key={s.label}>
                        <td className="py-2.5 text-[#0F172A]">{s.label}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums text-[#0F172A]">
                          {(s.rate * 100).toFixed(0)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-3 text-xs text-[#64748B] leading-relaxed">
                  Senior citizens (60–79) have a ₹3L nil slab; super seniors (80+) have a ₹5L nil
                  slab. Section 87A rebate of up to ₹12,500 applies for taxable income up to ₹5,00,000.
                </p>
              </div>
            </div>
          )}

          {tab === 'deductions' && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-left text-xs text-[#64748B]">
                    <th className="py-2.5 pr-4">Section</th>
                    <th className="py-2.5 pr-4">Deduction</th>
                    <th className="py-2.5 pr-4">Statutory Limit</th>
                    <th className="py-2.5 pr-4">Regime</th>
                    <th className="py-2.5">Key Rule</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {DEDUCTION_REFERENCE.map((item) => (
                    <tr key={item.section}>
                      <td className="py-3 pr-4 font-mono text-xs text-[#0F4C3A] font-medium whitespace-nowrap">
                        {item.section}
                      </td>
                      <td className="py-3 pr-4 font-medium text-[#0F172A]">{item.title}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-[#475569]">{item.limit}</td>
                      <td className="py-3 pr-4 text-xs text-[#475569]">{item.regime}</td>
                      <td className="py-3 text-xs text-[#64748B]">{item.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'heads' && (
            <div className="divide-y divide-[#E5E7EB]">
              {INCOME_HEADS.map((item, idx) => (
                <div key={item.head} className="py-4 first:pt-0 last:pb-0 flex gap-4">
                  <span className="font-mono text-xs text-[#64748B] mt-1">0{idx + 1}.</span>
                  <div>
                    <h4 className="text-sm font-semibold text-[#0F172A]">{item.head}</h4>
                    <p className="text-sm text-[#475569] mt-1">{item.scope}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'rules' && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-left text-xs text-[#64748B]">
                    <th className="py-2.5 pr-4">Aspect</th>
                    <th className="py-2.5 pr-4">New Tax Regime</th>
                    <th className="py-2.5">Old Tax Regime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] text-[#334155]">
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#0F172A]">Default Status</td>
                    <td className="py-3 pr-4">Default regime for FY 2025–26</td>
                    <td className="py-3">Optional — must actively opt in</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#0F172A]">Standard Deduction</td>
                    <td className="py-3 pr-4 font-mono tabular-nums">₹75,000</td>
                    <td className="py-3 font-mono tabular-nums">₹50,000</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#0F172A]">Tax-Free Rebate (87A)</td>
                    <td className="py-3 pr-4">Up to ₹12,00,000 taxable (marginal relief above)</td>
                    <td className="py-3">Up to ₹5,00,000 taxable</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#0F172A]">Deductions (80C/80D/HRA)</td>
                    <td className="py-3 pr-4">Not allowed (except 80CCD(2) employer NPS)</td>
                    <td className="py-3">Fully eligible within statutory limits</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#0F172A]">Peak Surcharge</td>
                    <td className="py-3 pr-4">Capped at 25% above ₹2 Crore</td>
                    <td className="py-3">Up to 37% above ₹5 Crore</td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-4 font-medium text-[#0F172A]">Best Suited For</td>
                    <td className="py-3 pr-4">Lower deductions, simplicity, incomes near ₹12.75L</td>
                    <td className="py-3">High HRA + home loan + full 80C/80D/NPS claims</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
