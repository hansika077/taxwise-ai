import React, { useState } from 'react';
import {
  Check,
  Lightbulb,
  Loader2,
  Save,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AIRecommendation,
  RecommendationEvaluation,
  SavedAdvisoryReport,
  TaxComparisonSummary,
  TaxProfileInput,
} from '../types/tax';
import { formatINR } from '../lib/taxEngine';

interface AdvisorViewProps {
  input: TaxProfileInput;
  summary: TaxComparisonSummary;
  user: User | null;
  recommendations: AIRecommendation[];
  evaluations: Record<string, RecommendationEvaluation>;
  activeReportId: string | null;
  savedReports: SavedAdvisoryReport[];
  onSetRecommendations: (recs: AIRecommendation[], reportId?: string | null) => void;
  onUpdateEvaluation: (recId: string, patch: Partial<RecommendationEvaluation>) => void;
  onSaveReport: () => Promise<void>;
  onLoadReport: (report: SavedAdvisoryReport) => void;
  onDeleteReport: (reportId: string) => void;
  onSignIn: () => void;
  savingReport: boolean;
}

export const AdvisorView: React.FC<AdvisorViewProps> = ({
  input,
  summary,
  user,
  recommendations,
  evaluations,
  activeReportId,
  savedReports,
  onSetRecommendations,
  onUpdateEvaluation,
  onSaveReport,
  onLoadReport,
  onDeleteReport,
  onSignIn,
  savingReport,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: {
            profileName: input.profileName,
            ageCategory: input.ageCategory,
            employmentType: input.employmentType,
            cityType: input.cityType,
            income: input.income,
            deductions: input.deductions,
          },
          summary: {
            grossTotalIncome: summary.grossTotalIncome,
            recommendedRegime: summary.recommendedRegime,
            taxSavings: summary.taxSavings,
            oldNetTax: summary.oldRegime.netTaxLiability,
            newNetTax: summary.newRegime.netTaxLiability,
            oldTaxableIncome: summary.oldRegime.taxableIncome,
            newTaxableIncome: summary.newRegime.taxableIncome,
            hraExemption: summary.hraExemption,
            additionalDeductionsForOldToBeatNew: summary.additionalDeductionsForOldToBeatNew,
          },
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Could not generate recommendations.');
      }
      if (!Array.isArray(data.recommendations)) {
        throw new Error('Unexpected response format from AI advisor.');
      }
      onSetRecommendations(data.recommendations, null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reach AI advisor.');
    } finally {
      setLoading(false);
    }
  };

  const totalPotential = recommendations.reduce(
    (sum, r) => sum + (Number.isFinite(r.estimatedTaxSaving) ? r.estimatedTaxSaving : 0),
    0,
  );
  const appliedPotential = recommendations.reduce((sum, r) => {
    const ev = evaluations[r.id];
    return sum + (ev?.applied ? r.estimatedTaxSaving : 0);
  }, 0);
  const helpfulCount = Object.values(evaluations).filter((e) => e.vote === 'helpful').length;

  return (
    <div className="space-y-6">
      {/* Action Header */}
      <section className="bg-white border border-[#E5E7EB] rounded-lg p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-[#0F172A]">Personalised Tax-Saving Strategy</h2>
          <p className="text-sm text-[#475569] max-w-2xl">
            Analyse your FY 2025–26 income mix and unclaimed statutory limits to uncover relevant,
            compliant tax-saving opportunities, then rate each suggestion for usefulness.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {recommendations.length > 0 && (
            <button
              onClick={() => (user ? void onSaveReport() : onSignIn())}
              disabled={savingReport}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0F172A] bg-white border border-[#E5E7EB] rounded-md hover:bg-[#F8F9FB] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingReport ? 'Saving...' : activeReportId ? 'Update Evaluations' : 'Save Advisory Report'}
            </button>
          )}
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lightbulb className="w-4 h-4" />}
            {loading ? 'Analysing Profile...' : recommendations.length > 0 ? 'Regenerate Plan' : 'Generate Recommendations'}
          </button>
        </div>
      </section>

      {error && (
        <div className="bg-[#FFF1F2] border border-[#FECDD3] rounded-lg px-5 py-3.5 text-sm text-[#BE123C]">
          {error}
        </div>
      )}

      {/* Metrics Strip when recommendations exist */}
      {recommendations.length > 0 && (
        <section className="bg-white border border-[#E5E7EB] rounded-lg grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E5E7EB]">
          <div className="p-5">
            <p className="text-xs font-medium text-[#64748B]">Suggested Potential Savings</p>
            <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
              {formatINR(totalPotential)}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#64748B]">Marked as Applied</p>
            <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0F4C3A]">
              {formatINR(appliedPotential)}
            </p>
          </div>
          <div className="p-5">
            <p className="text-xs font-medium text-[#64748B]">Evaluation Feedback Logged</p>
            <p className="mt-1.5 font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
              {helpfulCount} / {recommendations.length}
            </p>
          </div>
        </section>
      )}

      {/* Recommendation list */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="bg-white border border-[#E5E7EB] rounded-lg p-6 space-y-3 animate-pulse">
              <div className="h-4 w-40 bg-[#E2E8F0] rounded" />
              <div className="h-5 w-72 bg-[#E2E8F0] rounded" />
              <div className="h-12 w-full bg-[#F1F5F9] rounded" />
            </div>
          ))}
        </div>
      ) : recommendations.length === 0 ? (
        <section className="bg-white border border-[#E5E7EB] rounded-lg px-6 py-14 text-center">
          <Lightbulb className="w-7 h-7 text-[#94A3B8] mx-auto mb-3" />
          <h3 className="text-base font-semibold text-[#0F172A]">Ready to analyse your tax profile</h3>
          <p className="text-sm text-[#64748B] mt-1.5 max-w-lg mx-auto">
            Based on your gross income of{' '}
            <span className="font-mono tabular-nums text-[#0F172A]">{formatINR(summary.grossTotalIncome)}</span>{' '}
            and currently favoured{' '}
            <span className="font-medium text-[#0F172A]">
              {summary.recommendedRegime === 'new' ? 'New Regime' : 'Old Regime'}
            </span>
            , click Generate Recommendations for specific FY 2025–26 steps.
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {recommendations.map((rec) => {
            const ev: RecommendationEvaluation = evaluations[rec.id] || {
              vote: null,
              applied: false,
            };
            const regimeLabel =
              rec.regimeImpact === 'both'
                ? 'Both Regimes'
                : rec.regimeImpact === 'new'
                  ? 'New Regime'
                  : 'Old Regime';

            return (
              <article
                key={rec.id}
                className={`bg-white border rounded-lg p-6 transition-colors ${
                  ev.applied ? 'border-[#0F4C3A]' : 'border-[#E5E7EB]'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <p className="text-xs text-[#64748B]">
                      <span>{rec.section}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{regimeLabel}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span
                        className={
                          rec.priority === 'high'
                            ? 'text-[#0F4C3A] font-medium'
                            : 'text-[#64748B]'
                        }
                      >
                        {rec.priority.charAt(0).toUpperCase() + rec.priority.slice(1)} priority
                      </span>
                    </p>
                    <h3 className="text-base font-semibold text-[#0F172A]">{rec.title}</h3>
                  </div>

                  <div className="md:text-right shrink-0">
                    <div className="text-[11px] text-[#64748B]">Est. Tax Saving</div>
                    <div className="font-mono tabular-nums text-xl font-semibold text-[#0F4C3A]">
                      {formatINR(rec.estimatedTaxSaving)}
                    </div>
                    {rec.suggestedActionAmount > 0 && (
                      <div className="text-[11px] font-mono tabular-nums text-[#64748B]">
                        Contribution: {formatINR(rec.suggestedActionAmount)}
                      </div>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-sm text-[#334155] leading-relaxed">{rec.rationale}</p>

                {rec.steps && rec.steps.length > 0 && (
                  <ul className="mt-4 space-y-1.5 text-sm text-[#475569]">
                    {rec.steps.map((step, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono text-xs text-[#64748B] mt-0.5">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <p className="mt-4 text-xs text-[#64748B]">
                  <span className="font-medium text-[#475569]">Considerations:</span> {rec.riskNote}
                </p>

                {/* Interactive Evaluation & Adoption Row */}
                <div className="mt-5 pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#64748B] mr-1">Was this useful?</span>
                    <button
                      onClick={() =>
                        onUpdateEvaluation(rec.id, {
                          vote: ev.vote === 'helpful' ? null : 'helpful',
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        ev.vote === 'helpful'
                          ? 'border-[#0F4C3A] bg-[#0F4C3A]/[0.08] text-[#0F4C3A]'
                          : 'border-[#E5E7EB] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" />
                      Helpful
                    </button>
                    <button
                      onClick={() =>
                        onUpdateEvaluation(rec.id, {
                          vote: ev.vote === 'not_relevant' ? null : 'not_relevant',
                        })
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                        ev.vote === 'not_relevant'
                          ? 'border-[#BE123C] bg-[#FFF1F2] text-[#BE123C]'
                          : 'border-[#E5E7EB] text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      <ThumbsDown className="w-3.5 h-3.5" />
                      Not Relevant
                    </button>
                  </div>

                  <button
                    onClick={() => onUpdateEvaluation(rec.id, { applied: !ev.applied })}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      ev.applied
                        ? 'bg-[#0F4C3A] text-white'
                        : 'bg-[#F1F5F9] text-[#0F172A] hover:bg-[#E2E8F0]'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {ev.applied ? 'Added to Report' : 'Mark as Applied'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Saved Advisory Reports History */}
      {user && savedReports.length > 0 && (
        <section className="bg-white border border-[#E5E7EB] rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E7EB]">
            <h3 className="text-base font-semibold text-[#0F172A]">Saved Advisory Reports</h3>
          </div>
          <div className="divide-y divide-[#E5E7EB]">
            {savedReports.map((rep) => (
              <div
                key={rep.id}
                className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 hover:bg-[#F8F9FB]/70"
              >
                <div>
                  <div className="text-sm font-medium text-[#0F172A]">{rep.planName}</div>
                  <div className="text-xs text-[#64748B]">
                    {rep.recommendations.length} recommendations
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Est. {formatINR(rep.totalEstimatedSaving)}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => onLoadReport(rep)}
                    className="text-xs font-medium text-[#0F4C3A] hover:underline cursor-pointer"
                  >
                    Open
                  </button>
                  <button
                    onClick={() => onDeleteReport(rep.id)}
                    className="text-[#64748B] hover:text-[#BE123C] cursor-pointer"
                    aria-label={`Delete advisory report ${rep.planName}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* AI Ethics & Governance Disclosure */}
      <section className="bg-[#F8F9FB] border border-[#E5E7EB] rounded-lg p-5 flex items-start gap-3">
        <ShieldAlert className="w-4 h-4 text-[#64748B] shrink-0 mt-0.5" />
        <div className="text-xs text-[#475569] leading-relaxed space-y-1">
          <p className="font-medium text-[#0F172A]">Responsible AI & Tax Advisory Notice</p>
          <p>
            Recommendations are generated for educational tax-planning support using FY 2025–26
            (Union Budget 2025) rules. AI requests are processed statelessly without retaining your
            financial inputs on model servers. Always verify final filings and eligibility for
            specific instruments with a qualified Chartered Accountant.
          </p>
        </div>
      </section>
    </div>
  );
};
