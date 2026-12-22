export type AgeCategory = 'below_60' | 'senior_60_79' | 'super_senior_80_plus';
export type EmploymentType = 'salaried' | 'self_employed' | 'freelancer';
export type CityType = 'metro' | 'non_metro';
export type RegimeChoice = 'new' | 'old';

export interface IncomeInput {
  grossSalary: number;
  basicSalary: number;
  hraReceived: number;
  annualRentPaid: number;
  bonusAndOtherSalary: number;
  rentalIncome: number; // Net annual value after municipal taxes (before 30% std deduction)
  businessIncome: number;
  interestIncome: number; // Savings + FD interest
  otherIncome: number;
  stcgNote: number; // Informational STCG (taxed separately at special rates)
  ltcgNote: number; // Informational LTCG (taxed separately above ₹1.25L)
}

export interface DeductionInput {
  section80C: number; // EPF, PPF, ELSS, LIC, Tuition, Home Loan Principal (cap 1,50,000)
  section80CCD1B: number; // Voluntary NPS (cap 50,000)
  section80CCD2: number; // Employer NPS (cap 14% basic New, 10% basic Old)
  section80DSelf: number; // Health insurance self/family (cap 25,000 or 50,000 if senior)
  section80DParents: number; // Health insurance parents (cap 25,000 or 50,000 if parentsSenior)
  parentsSenior: boolean;
  section24b: number; // Self-occupied home loan interest (cap 2,00,000)
  section80E: number; // Education loan interest (no statutory cap)
  section80G: number; // Qualifying charitable donations (eligible amount)
  section80TTAorB: number; // Savings interest (10,000 <60) or Savings+FD (50,000 >=60)
  ltaExemption: number; // Leave Travel Allowance
  professionalTax: number; // Sec 16(iii) cap 2,500
}

export interface TaxProfileInput {
  profileName: string;
  financialYear: string;
  ageCategory: AgeCategory;
  employmentType: EmploymentType;
  cityType: CityType;
  income: IncomeInput;
  deductions: DeductionInput;
}

export interface SlabRow {
  label: string;
  min: number;
  max: number | null;
  rate: number;
  taxableAmount: number;
  tax: number;
}

export interface DeductionLine {
  key: string;
  label: string;
  section: string;
  claimed: number;
  limit: number | null;
  allowedOld: number;
  allowedNew: number;
  note: string;
}

export interface RegimeResult {
  regime: RegimeChoice;
  grossTotalIncome: number;
  standardDeduction: number;
  hraExemption: number;
  housePropertyStdDeduction: number;
  totalChapterVIADeductions: number;
  totalExemptionsAndDeductions: number;
  taxableIncome: number;
  slabBreakdown: SlabRow[];
  baseTax: number;
  rebate87A: number;
  marginalRelief87A: number;
  taxAfterRebate: number;
  surchargeRate: number;
  surchargeBeforeRelief: number;
  surchargeMarginalRelief: number;
  surcharge: number;
  cess: number;
  netTaxLiability: number;
  effectiveTaxRate: number;
  monthlyTax: number;
  monthlyTakeHome: number;
  annualTakeHome: number;
}

export interface BreakevenPoint {
  deductionsLakhs: number;
  deductions: number;
  oldTax: number;
  newTax: number;
}

export interface TaxComparisonSummary {
  grossTotalIncome: number;
  hraExemption: number;
  oldRegime: RegimeResult;
  newRegime: RegimeResult;
  recommendedRegime: RegimeChoice;
  taxSavings: number;
  monthlySavings: number;
  deductionLines: DeductionLine[];
  breakevenCurve: BreakevenPoint[];
  additionalDeductionsForOldToBeatNew: number | null;
  totalEligibleDeductionsOld: number;
  totalEligibleDeductionsNew: number;
}

export interface AIRecommendation {
  id: string;
  title: string;
  section: string;
  regimeImpact: 'old' | 'new' | 'both';
  category: 'retirement' | 'insurance' | 'housing' | 'investment' | 'salary_structure' | 'education';
  priority: 'high' | 'medium' | 'low';
  suggestedActionAmount: number;
  estimatedTaxSaving: number;
  rationale: string;
  riskNote: string;
  steps: string[];
}

export type EvaluationVote = 'helpful' | 'not_relevant' | null;

export interface RecommendationEvaluation {
  vote: EvaluationVote;
  applied: boolean;
  note?: string;
}

export interface SavedTaxPlan {
  id: string;
  ownerId: string;
  planName: string;
  financialYear: string;
  recommendedRegime: RegimeChoice;
  grossTotalIncome: number;
  oldRegimeTax: number;
  newRegimeTax: number;
  taxSavings: number;
  input: TaxProfileInput;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedAdvisoryReport {
  id: string;
  ownerId: string;
  planName: string;
  financialYear: string;
  recommendedRegime: RegimeChoice;
  totalEstimatedSaving: number;
  recommendations: AIRecommendation[];
  evaluations: Record<string, RecommendationEvaluation>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConceptChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

export type ActiveView =
  | 'overview'
  | 'calculator'
  | 'comparison'
  | 'advisor'
  | 'guide'
  | 'reports';
