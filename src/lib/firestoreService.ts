import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import type {
  AIRecommendation,
  RecommendationEvaluation,
  SavedAdvisoryReport,
  SavedTaxPlan,
  TaxComparisonSummary,
  TaxProfileInput,
} from '../types/tax';

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `id_${Date.now()}`;
}

function clampStr(val: string, max: number, fallback: string): string {
  const trimmed = (val || '').trim();
  return (trimmed || fallback).slice(0, max);
}

function clampNum(val: number): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  return Math.min(Math.round(val), 1_000_000_000);
}

export async function ensureUserProfile(user: User): Promise<void> {
  const uid = sanitizeId(user.uid);
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid,
        displayName: clampStr(user.displayName || '', 120, 'Taxpayer'),
        email: clampStr(user.email || '', 200, 'unknown@example.com'),
        defaultAgeCategory: 'below_60',
        defaultCityType: 'metro',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveTaxPlan(
  planName: string,
  input: TaxProfileInput,
  summary: TaxComparisonSummary,
  existingPlanId?: string,
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in with Google to save your tax plan.');
  const uid = sanitizeId(user.uid);
  const cleanName = clampStr(planName || input.profileName, 120, 'FY 2025–26 Tax Plan');
  const cleanFY = clampStr(input.financialYear, 20, 'FY 2025–26');

  const safeInput: TaxProfileInput = {
    profileName: cleanName,
    financialYear: cleanFY,
    ageCategory: input.ageCategory,
    employmentType: input.employmentType,
    cityType: input.cityType,
    income: {
      grossSalary: clampNum(input.income.grossSalary),
      basicSalary: clampNum(input.income.basicSalary),
      hraReceived: clampNum(input.income.hraReceived),
      annualRentPaid: clampNum(input.income.annualRentPaid),
      bonusAndOtherSalary: clampNum(input.income.bonusAndOtherSalary),
      rentalIncome: clampNum(input.income.rentalIncome),
      businessIncome: clampNum(input.income.businessIncome),
      interestIncome: clampNum(input.income.interestIncome),
      otherIncome: clampNum(input.income.otherIncome),
      stcgNote: clampNum(input.income.stcgNote),
      ltcgNote: clampNum(input.income.ltcgNote),
    },
    deductions: {
      section80C: clampNum(input.deductions.section80C),
      section80CCD1B: clampNum(input.deductions.section80CCD1B),
      section80CCD2: clampNum(input.deductions.section80CCD2),
      section80DSelf: clampNum(input.deductions.section80DSelf),
      section80DParents: clampNum(input.deductions.section80DParents),
      parentsSenior: Boolean(input.deductions.parentsSenior),
      section24b: clampNum(input.deductions.section24b),
      section80E: clampNum(input.deductions.section80E),
      section80G: clampNum(input.deductions.section80G),
      section80TTAorB: clampNum(input.deductions.section80TTAorB),
      ltaExemption: clampNum(input.deductions.ltaExemption),
      professionalTax: clampNum(input.deductions.professionalTax),
    },
  };

  const planId = existingPlanId ? sanitizeId(existingPlanId) : `plan_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `taxPlans/${planId}`;

  try {
    const ref = doc(db, 'taxPlans', planId);
    if (existingPlanId) {
      await updateDoc(ref, {
        planName: cleanName,
        financialYear: cleanFY,
        recommendedRegime: summary.recommendedRegime,
        grossTotalIncome: clampNum(summary.grossTotalIncome),
        oldRegimeTax: clampNum(summary.oldRegime.netTaxLiability),
        newRegimeTax: clampNum(summary.newRegime.netTaxLiability),
        taxSavings: clampNum(summary.taxSavings),
        input: safeInput,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        planName: cleanName,
        financialYear: cleanFY,
        recommendedRegime: summary.recommendedRegime,
        grossTotalIncome: clampNum(summary.grossTotalIncome),
        oldRegimeTax: clampNum(summary.oldRegime.netTaxLiability),
        newRegimeTax: clampNum(summary.newRegime.netTaxLiability),
        taxSavings: clampNum(summary.taxSavings),
        input: safeInput,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return planId;
  } catch (error) {
    handleFirestoreError(error, existingPlanId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function listTaxPlans(): Promise<SavedTaxPlan[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const uid = sanitizeId(user.uid);
  const path = 'taxPlans';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      orderBy('updatedAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedTaxPlan, 'id'>) }));
  } catch (error) {
    // Fallback without orderBy in case composite index is still initializing
    try {
      const qSimple = query(collection(db, path), where('ownerId', '==', uid), limit(25));
      const snap = await getDocs(qSimple);
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedTaxPlan, 'id'>) }));
    } catch (innerErr) {
      handleFirestoreError(innerErr, OperationType.LIST, path);
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteTaxPlan(planId: string): Promise<void> {
  const safeId = sanitizeId(planId);
  const path = `taxPlans/${safeId}`;
  try {
    await deleteDoc(doc(db, 'taxPlans', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveAdvisoryReport(
  planName: string,
  financialYear: string,
  recommendedRegime: 'new' | 'old',
  recommendations: AIRecommendation[],
  evaluations: Record<string, RecommendationEvaluation>,
  existingReportId?: string,
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in with Google to save advisory reports.');
  const uid = sanitizeId(user.uid);
  const safeRecs = recommendations.slice(0, 10);
  const totalEstimatedSaving = clampNum(
    safeRecs.reduce((sum, r) => sum + (Number.isFinite(r.estimatedTaxSaving) ? r.estimatedTaxSaving : 0), 0),
  );
  const reportId = existingReportId
    ? sanitizeId(existingReportId)
    : `adv_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `advisoryReports/${reportId}`;

  try {
    const ref = doc(db, 'advisoryReports', reportId);
    if (existingReportId) {
      await updateDoc(ref, {
        evaluations,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        planName: clampStr(planName, 120, 'Advisory Report'),
        financialYear: clampStr(financialYear, 20, 'FY 2025–26'),
        recommendedRegime,
        totalEstimatedSaving,
        recommendations: safeRecs,
        evaluations,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return reportId;
  } catch (error) {
    handleFirestoreError(error, existingReportId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function listAdvisoryReports(): Promise<SavedAdvisoryReport[]> {
  const user = auth.currentUser;
  if (!user) return [];
  const uid = sanitizeId(user.uid);
  const path = 'advisoryReports';
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(15));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SavedAdvisoryReport, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteAdvisoryReport(reportId: string): Promise<void> {
  const safeId = sanitizeId(reportId);
  const path = `advisoryReports/${safeId}`;
  try {
    await deleteDoc(doc(db, 'advisoryReports', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
