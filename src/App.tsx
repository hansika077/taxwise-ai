import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Menu, Save } from 'lucide-react';
import type {
  AIRecommendation,
  ActiveView,
  RecommendationEvaluation,
  SavedAdvisoryReport,
  SavedTaxPlan,
  TaxProfileInput,
} from './types/tax';
import { calculateTaxComparison } from './lib/taxEngine';
import { DEFAULT_TAX_INPUT, EMPTY_TAX_INPUT, type TaxPreset } from './lib/presets';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  deleteAdvisoryReport,
  deleteTaxPlan,
  ensureUserProfile,
  listAdvisoryReports,
  listTaxPlans,
  saveAdvisoryReport,
  saveTaxPlan,
} from './lib/firestoreService';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { CalculatorView } from './components/CalculatorView';
import { ComparisonView } from './components/ComparisonView';
import { AdvisorView } from './components/AdvisorView';
import { GuideView } from './components/GuideView';
import { ReportsView } from './components/ReportsView';

const VIEW_TITLES: Record<ActiveView, string> = {
  overview: 'Overview',
  calculator: 'Tax Calculator',
  comparison: 'Regime Comparison',
  advisor: 'AI Tax Advisor',
  guide: 'Concepts & Slabs',
  reports: 'Financial Reports',
};

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Tax planning state
  const [input, setInput] = useState<TaxProfileInput>(DEFAULT_TAX_INPUT);
  const [activePlanId, setActivePlanId] = useState<string | null>(null);
  const summary = useMemo(() => calculateTaxComparison(input), [input]);

  // AI advisory state
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [evaluations, setEvaluations] = useState<Record<string, RecommendationEvaluation>>({});
  const [activeReportId, setActiveReportId] = useState<string | null>(null);

  // Auth & Firestore persistence state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [savedPlans, setSavedPlans] = useState<SavedTaxPlan[]>([]);
  const [savedReports, setSavedReports] = useState<SavedAdvisoryReport[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [savingReport, setSavingReport] = useState(false);

  // Lightweight inline notification
  const [toast, setToast] = useState<{ type: 'ok' | 'error'; message: string } | null>(null);

  const showToast = useCallback((type: 'ok' | 'error', message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const refreshCloudData = useCallback(async () => {
    setLoadingPlans(true);
    try {
      const [plans, reports] = await Promise.all([listTaxPlans(), listAdvisoryReports()]);
      setSavedPlans(plans);
      setSavedReports(reports);
    } catch (err) {
      console.error('Failed to load cloud data:', err);
      showToast('error', 'Unable to load saved plans from the cloud.');
    } finally {
      setLoadingPlans(false);
    }
  }, [showToast]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        try {
          await ensureUserProfile(currentUser);
        } catch (err) {
          console.error('Profile sync failed:', err);
        }
        await refreshCloudData();
      } else {
        setSavedPlans([]);
        setSavedReports([]);
      }
    });
    return unsubscribe;
  }, [refreshCloudData]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      showToast('ok', 'Signed in with Google.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      showToast('error', msg.includes('popup-closed') ? 'Sign-in cancelled.' : 'Could not sign in with Google.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    try {
      await signOutUser();
      setActivePlanId(null);
      setActiveReportId(null);
      showToast('ok', 'Signed out.');
    } catch {
      showToast('error', 'Could not sign out.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSavePlan = async () => {
    if (!auth.currentUser) {
      await handleSignIn();
      return;
    }
    setSavingPlan(true);
    try {
      const savedId = await saveTaxPlan(input.profileName, input, summary, activePlanId || undefined);
      setActivePlanId(savedId);
      await refreshCloudData();
      showToast('ok', `Saved "${input.profileName}" to your account.`);
    } catch (err) {
      console.error('Save plan failed:', err);
      showToast('error', 'Could not save your tax plan. Please try again.');
    } finally {
      setSavingPlan(false);
    }
  };

  const handleLoadPlan = (plan: SavedTaxPlan) => {
    setInput(plan.input);
    setActivePlanId(plan.id);
    setActiveView('calculator');
    showToast('ok', `Loaded "${plan.planName}".`);
  };

  const handleDeletePlan = async (planId: string) => {
    try {
      await deleteTaxPlan(planId);
      if (activePlanId === planId) setActivePlanId(null);
      await refreshCloudData();
      showToast('ok', 'Plan deleted.');
    } catch {
      showToast('error', 'Could not delete plan.');
    }
  };

  const handleApplyPreset = (preset: TaxPreset) => {
    setInput(structuredClone(preset.input));
    setActivePlanId(null);
    setRecommendations([]);
    setEvaluations({});
    setActiveReportId(null);
    showToast('ok', `Loaded sample profile: ${preset.label}.`);
  };

  const handleSetRecommendations = (recs: AIRecommendation[], reportId: string | null = null) => {
    setRecommendations(recs);
    setActiveReportId(reportId);
    if (!reportId) {
      setEvaluations({});
    }
  };

  const handleUpdateEvaluation = (recId: string, patch: Partial<RecommendationEvaluation>) => {
    setEvaluations((prev) => ({
      ...prev,
      [recId]: {
        vote: prev[recId]?.vote ?? null,
        applied: prev[recId]?.applied ?? false,
        ...patch,
      },
    }));
  };

  const handleSaveReport = async () => {
    if (!auth.currentUser) {
      await handleSignIn();
      return;
    }
    setSavingReport(true);
    try {
      const reportId = await saveAdvisoryReport(
        input.profileName,
        input.financialYear,
        summary.recommendedRegime,
        recommendations,
        evaluations,
        activeReportId || undefined,
      );
      setActiveReportId(reportId);
      await refreshCloudData();
      showToast('ok', activeReportId ? 'Evaluations updated.' : 'Advisory report saved.');
    } catch {
      showToast('error', 'Could not save advisory report.');
    } finally {
      setSavingReport(false);
    }
  };

  const handleLoadReport = (report: SavedAdvisoryReport) => {
    setRecommendations(report.recommendations);
    setEvaluations(report.evaluations || {});
    setActiveReportId(report.id);
    showToast('ok', `Opened advisory report for "${report.planName}".`);
  };

  const handleDeleteReport = async (reportId: string) => {
    try {
      await deleteAdvisoryReport(reportId);
      if (activeReportId === reportId) setActiveReportId(null);
      await refreshCloudData();
      showToast('ok', 'Advisory report deleted.');
    } catch {
      showToast('error', 'Could not delete advisory report.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] text-[#0F172A] flex">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        user={user}
        authBusy={authBusy || !authReady}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onApplyPreset={handleApplyPreset}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="no-print sticky top-0 z-20 h-16 bg-white/95 backdrop-blur border-b border-[#E5E7EB] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#475569] hover:text-[#0F172A] cursor-pointer"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#64748B] whitespace-nowrap shrink-0">
                FY 2025–26
              </span>
              <span className="hidden sm:inline text-[#CBD5E1]" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-[#0F172A] truncate">
                {VIEW_TITLES[activeView]}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleSavePlan}
              disabled={savingPlan}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#0F4C3A] rounded-md hover:bg-[#0B3B2D] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <Save className="w-3.5 h-3.5" />
              {savingPlan ? 'Saving...' : user ? 'Save Plan' : 'Sign in to Save'}
            </button>
          </div>
        </header>

        {/* Main content viewport */}
        <main className="flex-1 w-full max-w-[1240px] mx-auto px-4 sm:px-8 py-7 lg:py-8">
          {toast && (
            <div
              role="status"
              className={`no-print mb-5 px-4 py-3 rounded-md border text-sm flex items-center justify-between gap-4 ${
                toast.type === 'ok'
                  ? 'bg-[#0F4C3A]/[0.06] border-[#0F4C3A]/20 text-[#0F4C3A]'
                  : 'bg-[#FFF1F2] border-[#FECDD3] text-[#BE123C]'
              }`}
            >
              <span>{toast.message}</span>
              <button
                onClick={() => setToast(null)}
                className="text-xs font-medium underline cursor-pointer whitespace-nowrap"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeView === 'overview' && (
            <OverviewView
              input={input}
              summary={summary}
              user={user}
              savedPlans={savedPlans}
              loadingPlans={loadingPlans}
              onNavigate={setActiveView}
              onLoadPlan={handleLoadPlan}
              onDeletePlan={handleDeletePlan}
              onSignIn={handleSignIn}
            />
          )}

          {activeView === 'calculator' && (
            <CalculatorView
              input={input}
              summary={summary}
              onChange={setInput}
              onReset={() => {
                setInput(structuredClone(EMPTY_TAX_INPUT));
                setActivePlanId(null);
              }}
              onSavePlan={handleSavePlan}
              onNavigate={setActiveView}
              savingPlan={savingPlan}
            />
          )}

          {activeView === 'comparison' && <ComparisonView summary={summary} />}

          {activeView === 'advisor' && (
            <AdvisorView
              input={input}
              summary={summary}
              user={user}
              recommendations={recommendations}
              evaluations={evaluations}
              activeReportId={activeReportId}
              savedReports={savedReports}
              onSetRecommendations={handleSetRecommendations}
              onUpdateEvaluation={handleUpdateEvaluation}
              onSaveReport={handleSaveReport}
              onLoadReport={handleLoadReport}
              onDeleteReport={handleDeleteReport}
              onSignIn={handleSignIn}
              savingReport={savingReport}
            />
          )}

          {activeView === 'guide' && <GuideView summary={summary} />}

          {activeView === 'reports' && (
            <ReportsView
              input={input}
              summary={summary}
              recommendations={recommendations}
              evaluations={evaluations}
            />
          )}
        </main>

        {/* Quiet Footer */}
        <footer className="no-print border-t border-[#E5E7EB] px-4 sm:px-8 py-4 text-xs text-[#64748B] flex flex-wrap items-center justify-between gap-2 max-w-[1240px] w-full mx-auto">
          <span>Tax Saving Assistant · Indian Income Tax FY 2025–26 (AY 2026–27)</span>
          <span>Educational planning tool · Verify final filings with a Chartered Accountant</span>
        </footer>
      </div>
    </div>
  );
}
