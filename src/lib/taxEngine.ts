import type {
  AgeCategory,
  BreakevenPoint,
  DeductionLine,
  RegimeResult,
  SlabRow,
  TaxComparisonSummary,
  TaxProfileInput,
} from '../types/tax';

// Union Budget FY 2025-26 Statutory Constants
export const STATUTORY_LIMITS = {
  STANDARD_DEDUCTION_NEW: 75_000,
  STANDARD_DEDUCTION_OLD: 50_000,
  SECTION_80C: 150_000,
  SECTION_80CCD_1B: 50_000,
  SECTION_80CCD_2_NEW_PCT: 0.14,
  SECTION_80CCD_2_OLD_PCT: 0.10,
  SECTION_80D_SELF_UNDER_60: 25_000,
  SECTION_80D_SELF_SENIOR: 50_000,
  SECTION_80D_PARENTS_UNDER_60: 25_000,
  SECTION_80D_PARENTS_SENIOR: 50_000,
  SECTION_24B: 200_000,
  SECTION_80TTA: 10_000,
  SECTION_80TTB: 50_000,
  PROFESSIONAL_TAX: 2_500,
  NEW_REGIME_REBATE_INCOME_CAP: 1_200_000,
  NEW_REGIME_REBATE_MAX: 60_000,
  OLD_REGIME_REBATE_INCOME_CAP: 500_000,
  OLD_REGIME_REBATE_MAX: 12_500,
  CESS_RATE: 0.04,
} as const;

interface SlabDefinition {
  min: number;
  max: number | null;
  rate: number;
  label: string;
}

export const NEW_REGIME_SLABS_FY2526: SlabDefinition[] = [
  { min: 0, max: 400_000, rate: 0, label: '₹0 – ₹4L' },
  { min: 400_000, max: 800_000, rate: 0.05, label: '₹4L – ₹8L' },
  { min: 800_000, max: 1_200_000, rate: 0.10, label: '₹8L – ₹12L' },
  { min: 1_200_000, max: 1_600_000, rate: 0.15, label: '₹12L – ₹16L' },
  { min: 1_600_000, max: 2_000_000, rate: 0.20, label: '₹16L – ₹20L' },
  { min: 2_000_000, max: 2_400_000, rate: 0.25, label: '₹20L – ₹24L' },
  { min: 2_400_000, max: null, rate: 0.30, label: 'Above ₹24L' },
];

export function getOldRegimeSlabs(ageCategory: AgeCategory): SlabDefinition[] {
  if (ageCategory === 'super_senior_80_plus') {
    return [
      { min: 0, max: 500_000, rate: 0, label: '₹0 – ₹5L' },
      { min: 500_000, max: 1_000_000, rate: 0.20, label: '₹5L – ₹10L' },
      { min: 1_000_000, max: null, rate: 0.30, label: 'Above ₹10L' },
    ];
  }
  if (ageCategory === 'senior_60_79') {
    return [
      { min: 0, max: 300_000, rate: 0, label: '₹0 – ₹3L' },
      { min: 300_000, max: 500_000, rate: 0.05, label: '₹3L – ₹5L' },
      { min: 500_000, max: 1_000_000, rate: 0.20, label: '₹5L – ₹10L' },
      { min: 1_000_000, max: null, rate: 0.30, label: 'Above ₹10L' },
    ];
  }
  return [
    { min: 0, max: 250_000, rate: 0, label: '₹0 – ₹2.5L' },
    { min: 250_000, max: 500_000, rate: 0.05, label: '₹2.5L – ₹5L' },
    { min: 500_000, max: 1_000_000, rate: 0.20, label: '₹5L – ₹10L' },
    { min: 1_000_000, max: null, rate: 0.30, label: 'Above ₹10L' },
  ];
}

function clampNonNegative(n: number): number {
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function computeSlabTax(taxableIncome: number, slabs: SlabDefinition[]): {
  rows: SlabRow[];
  totalTax: number;
} {
  const income = clampNonNegative(taxableIncome);
  let totalTax = 0;

  const rows: SlabRow[] = slabs.map((slab) => {
    const upper = slab.max ?? Infinity;
    const taxableAmount = Math.max(0, Math.min(income, upper) - slab.min);
    const tax = Math.round(taxableAmount * slab.rate);
    totalTax += tax;
    return {
      label: slab.label,
      min: slab.min,
      max: slab.max,
      rate: slab.rate,
      taxableAmount,
      tax,
    };
  });

  return { rows, totalTax };
}

function computeSurchargeWithRelief(
  taxableIncome: number,
  taxAfterRebate: number,
  isNewRegime: boolean,
  ageCategory: AgeCategory,
): {
  surchargeRate: number;
  surchargeBeforeRelief: number;
  surchargeMarginalRelief: number;
  surcharge: number;
} {
  if (taxAfterRebate <= 0 || taxableIncome <= 5_000_000) {
    return {
      surchargeRate: 0,
      surchargeBeforeRelief: 0,
      surchargeMarginalRelief: 0,
      surcharge: 0,
    };
  }

  const slabs = isNewRegime ? NEW_REGIME_SLABS_FY2526 : getOldRegimeSlabs(ageCategory);

  let rate = 0;
  let threshold = 5_000_000;
  let prevRate = 0;

  if (taxableIncome > 50_000_000 && !isNewRegime) {
    rate = 0.37;
    threshold = 50_000_000;
    prevRate = 0.25;
  } else if (taxableIncome > 20_000_000) {
    rate = 0.25;
    threshold = 20_000_000;
    prevRate = 0.15;
  } else if (taxableIncome > 10_000_000) {
    rate = 0.15;
    threshold = 10_000_000;
    prevRate = 0.10;
  } else {
    rate = 0.10;
    threshold = 5_000_000;
    prevRate = 0;
  }

  const surchargeBeforeRelief = Math.round(taxAfterRebate * rate);
  const taxAtThreshold = computeSlabTax(threshold, slabs).totalTax;
  const totalAtThreshold = Math.round(taxAtThreshold * (1 + prevRate));
  const maxAllowedTotal = totalAtThreshold + (taxableIncome - threshold);
  const actualTotal = taxAfterRebate + surchargeBeforeRelief;

  const surchargeMarginalRelief =
    actualTotal > maxAllowedTotal ? Math.round(actualTotal - maxAllowedTotal) : 0;
  const surcharge = Math.max(0, surchargeBeforeRelief - surchargeMarginalRelief);

  return {
    surchargeRate: rate,
    surchargeBeforeRelief,
    surchargeMarginalRelief,
    surcharge,
  };
}

export function computeHRAExemption(input: TaxProfileInput): number {
  if (input.employmentType !== 'salaried') return 0;
  const basic = clampNonNegative(input.income.basicSalary);
  const hraReceived = clampNonNegative(input.income.hraReceived);
  const rentPaid = clampNonNegative(input.income.annualRentPaid);

  if (basic <= 0 || hraReceived <= 0 || rentPaid <= 0) return 0;

  const cityPct = input.cityType === 'metro' ? 0.50 : 0.40;
  const excessRent = Math.max(0, rentPaid - Math.round(basic * 0.10));

  return Math.max(0, Math.min(hraReceived, Math.round(basic * cityPct), excessRent));
}

export function buildDeductionLines(input: TaxProfileInput): DeductionLine[] {
  const isSeniorSelf = input.ageCategory !== 'below_60';
  const isSalaried = input.employmentType === 'salaried';
  const basic = clampNonNegative(input.income.basicSalary);
  const hraExemption = computeHRAExemption(input);

  const cap80DSelf = isSeniorSelf
    ? STATUTORY_LIMITS.SECTION_80D_SELF_SENIOR
    : STATUTORY_LIMITS.SECTION_80D_SELF_UNDER_60;
  const cap80DParents = input.deductions.parentsSenior
    ? STATUTORY_LIMITS.SECTION_80D_PARENTS_SENIOR
    : STATUTORY_LIMITS.SECTION_80D_PARENTS_UNDER_60;
  const cap80CCD2Old = isSalaried
    ? Math.round(basic * STATUTORY_LIMITS.SECTION_80CCD_2_OLD_PCT)
    : 0;
  const cap80CCD2New = isSalaried
    ? Math.round(basic * STATUTORY_LIMITS.SECTION_80CCD_2_NEW_PCT)
    : 0;
  const cap80TTAorB = isSeniorSelf
    ? STATUTORY_LIMITS.SECTION_80TTB
    : STATUTORY_LIMITS.SECTION_80TTA;

  const lines: DeductionLine[] = [
    {
      key: 'std_ded',
      label: 'Standard Deduction',
      section: '16(ia)',
      claimed: isSalaried ? STATUTORY_LIMITS.STANDARD_DEDUCTION_NEW : 0,
      limit: isSalaried ? STATUTORY_LIMITS.STANDARD_DEDUCTION_NEW : 0,
      allowedOld: isSalaried ? STATUTORY_LIMITS.STANDARD_DEDUCTION_OLD : 0,
      allowedNew: isSalaried ? STATUTORY_LIMITS.STANDARD_DEDUCTION_NEW : 0,
      note: isSalaried
        ? '₹75,000 in New Regime · ₹50,000 in Old Regime'
        : 'Available for salaried & pension income only',
    },
    {
      key: 'hra',
      label: 'House Rent Allowance',
      section: '10(13A)',
      claimed: clampNonNegative(input.income.hraReceived),
      limit: hraExemption > 0 ? hraExemption : null,
      allowedOld: hraExemption,
      allowedNew: 0,
      note: `Computed minimum of HRA, ${input.cityType === 'metro' ? '50%' : '40%'} basic, rent minus 10% basic`,
    },
    {
      key: '80c',
      label: 'EPF, PPF, ELSS, LIC & Principal',
      section: '80C',
      claimed: clampNonNegative(input.deductions.section80C),
      limit: STATUTORY_LIMITS.SECTION_80C,
      allowedOld: Math.min(clampNonNegative(input.deductions.section80C), STATUTORY_LIMITS.SECTION_80C),
      allowedNew: 0,
      note: 'Combined statutory limit ₹1,50,000 (Old Regime only)',
    },
    {
      key: '80ccd1b',
      label: 'Voluntary NPS Contribution',
      section: '80CCD(1B)',
      claimed: clampNonNegative(input.deductions.section80CCD1B),
      limit: STATUTORY_LIMITS.SECTION_80CCD_1B,
      allowedOld: Math.min(clampNonNegative(input.deductions.section80CCD1B), STATUTORY_LIMITS.SECTION_80CCD_1B),
      allowedNew: 0,
      note: 'Additional ₹50,000 above Section 80C (Old Regime)',
    },
    {
      key: '80ccd2',
      label: 'Employer NPS Contribution',
      section: '80CCD(2)',
      claimed: clampNonNegative(input.deductions.section80CCD2),
      limit: cap80CCD2New,
      allowedOld: Math.min(clampNonNegative(input.deductions.section80CCD2), cap80CCD2Old),
      allowedNew: Math.min(clampNonNegative(input.deductions.section80CCD2), cap80CCD2New),
      note: 'Allowed in both regimes (up to 14% of Basic in New, 10% in Old)',
    },
    {
      key: '80d_self',
      label: 'Health Insurance (Self & Family)',
      section: '80D',
      claimed: clampNonNegative(input.deductions.section80DSelf),
      limit: cap80DSelf,
      allowedOld: Math.min(clampNonNegative(input.deductions.section80DSelf), cap80DSelf),
      allowedNew: 0,
      note: isSeniorSelf ? 'Senior citizen cap ₹50,000' : 'Standard cap ₹25,000',
    },
    {
      key: '80d_parents',
      label: 'Health Insurance (Parents)',
      section: '80D',
      claimed: clampNonNegative(input.deductions.section80DParents),
      limit: cap80DParents,
      allowedOld: Math.min(clampNonNegative(input.deductions.section80DParents), cap80DParents),
      allowedNew: 0,
      note: input.deductions.parentsSenior ? 'Senior parents cap ₹50,000' : 'Cap ₹25,000',
    },
    {
      key: '24b',
      label: 'Home Loan Interest (Self-Occupied)',
      section: '24(b)',
      claimed: clampNonNegative(input.deductions.section24b),
      limit: STATUTORY_LIMITS.SECTION_24B,
      allowedOld: Math.min(clampNonNegative(input.deductions.section24b), STATUTORY_LIMITS.SECTION_24B),
      allowedNew: 0,
      note: 'Statutory cap ₹2,00,000 (Old Regime)',
    },
    {
      key: '80e',
      label: 'Education Loan Interest',
      section: '80E',
      claimed: clampNonNegative(input.deductions.section80E),
      limit: null,
      allowedOld: clampNonNegative(input.deductions.section80E),
      allowedNew: 0,
      note: 'No upper monetary cap for up to 8 assessment years',
    },
    {
      key: '80g',
      label: 'Charitable Donations (Eligible)',
      section: '80G',
      claimed: clampNonNegative(input.deductions.section80G),
      limit: null,
      allowedOld: clampNonNegative(input.deductions.section80G),
      allowedNew: 0,
      note: 'Enter eligible deductible portion (50% or 100%)',
    },
    {
      key: '80tta',
      label: isSeniorSelf ? 'Bank Interest (Senior)' : 'Savings Account Interest',
      section: isSeniorSelf ? '80TTB' : '80TTA',
      claimed: clampNonNegative(input.deductions.section80TTAorB),
      limit: cap80TTAorB,
      allowedOld: Math.min(clampNonNegative(input.deductions.section80TTAorB), cap80TTAorB),
      allowedNew: 0,
      note: isSeniorSelf ? 'Cap ₹50,000 on savings & FD interest' : 'Cap ₹10,000 on savings interest',
    },
    {
      key: 'lta',
      label: 'Leave Travel Allowance',
      section: '10(5)',
      claimed: isSalaried ? clampNonNegative(input.deductions.ltaExemption) : 0,
      limit: null,
      allowedOld: isSalaried ? clampNonNegative(input.deductions.ltaExemption) : 0,
      allowedNew: 0,
      note: 'Domestic travel fares only (Old Regime)',
    },
    {
      key: 'prof_tax',
      label: 'Professional Tax',
      section: '16(iii)',
      claimed: isSalaried ? clampNonNegative(input.deductions.professionalTax) : 0,
      limit: STATUTORY_LIMITS.PROFESSIONAL_TAX,
      allowedOld: isSalaried
        ? Math.min(clampNonNegative(input.deductions.professionalTax), STATUTORY_LIMITS.PROFESSIONAL_TAX)
        : 0,
      allowedNew: 0,
      note: 'Max ₹2,500 per financial year',
    },
  ];

  return lines;
}

function computeRegimeTaxFromTaxableIncome(
  taxableIncome: number,
  isNewRegime: boolean,
  ageCategory: AgeCategory,
): {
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
} {
  // Round taxable income down to nearest multiple of ₹10 (Section 288A)
  const roundedTaxable = Math.floor(Math.max(0, taxableIncome) / 10) * 10;
  const slabs = isNewRegime ? NEW_REGIME_SLABS_FY2526 : getOldRegimeSlabs(ageCategory);
  const { rows: slabBreakdown, totalTax: baseTax } = computeSlabTax(roundedTaxable, slabs);

  let rebate87A = 0;
  let marginalRelief87A = 0;

  if (isNewRegime) {
    if (roundedTaxable <= STATUTORY_LIMITS.NEW_REGIME_REBATE_INCOME_CAP) {
      rebate87A = Math.min(baseTax, STATUTORY_LIMITS.NEW_REGIME_REBATE_MAX);
    } else {
      // Marginal relief u/s 87A for FY 2025-26 when taxable income exceeds ₹12,00,000
      const excessIncome = roundedTaxable - STATUTORY_LIMITS.NEW_REGIME_REBATE_INCOME_CAP;
      if (baseTax > excessIncome) {
        marginalRelief87A = baseTax - excessIncome;
      }
    }
  } else {
    if (roundedTaxable <= STATUTORY_LIMITS.OLD_REGIME_REBATE_INCOME_CAP) {
      rebate87A = Math.min(baseTax, STATUTORY_LIMITS.OLD_REGIME_REBATE_MAX);
    }
  }

  const taxAfterRebate = Math.max(0, baseTax - rebate87A - marginalRelief87A);
  const { surchargeRate, surchargeBeforeRelief, surchargeMarginalRelief, surcharge } =
    computeSurchargeWithRelief(roundedTaxable, taxAfterRebate, isNewRegime, ageCategory);

  const cess = Math.round((taxAfterRebate + surcharge) * STATUTORY_LIMITS.CESS_RATE);
  // Round final tax payable to nearest multiple of ₹10 (Section 288B)
  const netTaxLiability = Math.round((taxAfterRebate + surcharge + cess) / 10) * 10;

  return {
    slabBreakdown,
    baseTax,
    rebate87A,
    marginalRelief87A,
    taxAfterRebate,
    surchargeRate,
    surchargeBeforeRelief,
    surchargeMarginalRelief,
    surcharge,
    cess,
    netTaxLiability,
  };
}

export function calculateTaxComparison(input: TaxProfileInput): TaxComparisonSummary {
  const grossSalary = clampNonNegative(input.income.grossSalary);
  const bonus = clampNonNegative(input.income.bonusAndOtherSalary);
  const rentalIncome = clampNonNegative(input.income.rentalIncome);
  const housePropertyStdDeduction = Math.round(rentalIncome * 0.30);
  const businessIncome = clampNonNegative(input.income.businessIncome);
  const interestIncome = clampNonNegative(input.income.interestIncome);
  const otherIncome = clampNonNegative(input.income.otherIncome);

  const grossTotalIncome =
    grossSalary + bonus + rentalIncome + businessIncome + interestIncome + otherIncome;

  const isSalaried = input.employmentType === 'salaried';
  const hraExemption = computeHRAExemption(input);
  const deductionLines = buildDeductionLines(input);

  const stdDedNew = isSalaried ? STATUTORY_LIMITS.STANDARD_DEDUCTION_NEW : 0;
  const stdDedOld = isSalaried ? STATUTORY_LIMITS.STANDARD_DEDUCTION_OLD : 0;

  const chapterVIANew = deductionLines
    .filter((d) => d.key !== 'std_ded' && d.key !== 'hra')
    .reduce((sum, d) => sum + d.allowedNew, 0);

  const chapterVIAOld = deductionLines
    .filter((d) => d.key !== 'std_ded' && d.key !== 'hra')
    .reduce((sum, d) => sum + d.allowedOld, 0);

  const totalExOld = stdDedOld + hraExemption + housePropertyStdDeduction + chapterVIAOld;
  const totalExNew = stdDedNew + housePropertyStdDeduction + chapterVIANew;

  const taxableIncomeOld = Math.max(0, grossTotalIncome - totalExOld);
  const taxableIncomeNew = Math.max(0, grossTotalIncome - totalExNew);

  const oldCalc = computeRegimeTaxFromTaxableIncome(taxableIncomeOld, false, input.ageCategory);
  const newCalc = computeRegimeTaxFromTaxableIncome(taxableIncomeNew, true, input.ageCategory);

  const oldRegime: RegimeResult = {
    regime: 'old',
    grossTotalIncome,
    standardDeduction: stdDedOld,
    hraExemption,
    housePropertyStdDeduction,
    totalChapterVIADeductions: chapterVIAOld,
    totalExemptionsAndDeductions: totalExOld,
    taxableIncome: Math.floor(taxableIncomeOld / 10) * 10,
    ...oldCalc,
    effectiveTaxRate: grossTotalIncome > 0 ? (oldCalc.netTaxLiability / grossTotalIncome) * 100 : 0,
    monthlyTax: Math.round(oldCalc.netTaxLiability / 12),
    annualTakeHome: Math.max(0, grossTotalIncome - oldCalc.netTaxLiability),
    monthlyTakeHome: Math.round(Math.max(0, grossTotalIncome - oldCalc.netTaxLiability) / 12),
  };

  const newRegime: RegimeResult = {
    regime: 'new',
    grossTotalIncome,
    standardDeduction: stdDedNew,
    hraExemption: 0,
    housePropertyStdDeduction,
    totalChapterVIADeductions: chapterVIANew,
    totalExemptionsAndDeductions: totalExNew,
    taxableIncome: Math.floor(taxableIncomeNew / 10) * 10,
    ...newCalc,
    effectiveTaxRate: grossTotalIncome > 0 ? (newCalc.netTaxLiability / grossTotalIncome) * 100 : 0,
    monthlyTax: Math.round(newCalc.netTaxLiability / 12),
    annualTakeHome: Math.max(0, grossTotalIncome - newCalc.netTaxLiability),
    monthlyTakeHome: Math.round(Math.max(0, grossTotalIncome - newCalc.netTaxLiability) / 12),
  };

  const recommendedRegime = oldRegime.netTaxLiability < newRegime.netTaxLiability ? 'old' : 'new';
  const taxSavings = Math.abs(oldRegime.netTaxLiability - newRegime.netTaxLiability);
  const monthlySavings = Math.round(taxSavings / 12);

  // Breakeven curve: vary total Old Regime exemptions/deductions (above Std Ded) from ₹0 to ₹10L
  const breakevenCurve: BreakevenPoint[] = [];
  const step = 100_000;
  for (let ded = 0; ded <= 1_000_000; ded += step) {
    const oldTaxableAtDed = Math.max(
      0,
      grossTotalIncome - stdDedOld - housePropertyStdDeduction - ded,
    );
    const oldTaxAtDed = computeRegimeTaxFromTaxableIncome(
      oldTaxableAtDed,
      false,
      input.ageCategory,
    ).netTaxLiability;
    breakevenCurve.push({
      deductionsLakhs: ded / 100_000,
      deductions: ded,
      oldTax: oldTaxAtDed,
      newTax: newRegime.netTaxLiability,
    });
  }

  // Find exact additional deductions needed for Old Regime to beat New Regime
  let additionalDeductionsForOldToBeatNew: number | null = null;
  if (recommendedRegime === 'new' && newRegime.netTaxLiability > 0) {
    for (let extra = 25_000; extra <= 2_000_000; extra += 25_000) {
      const testTaxable = Math.max(0, oldRegime.taxableIncome - extra);
      const testTax = computeRegimeTaxFromTaxableIncome(
        testTaxable,
        false,
        input.ageCategory,
      ).netTaxLiability;
      if (testTax < newRegime.netTaxLiability) {
        additionalDeductionsForOldToBeatNew = extra;
        break;
      }
    }
  }

  return {
    grossTotalIncome,
    hraExemption,
    oldRegime,
    newRegime,
    recommendedRegime,
    taxSavings,
    monthlySavings,
    deductionLines,
    breakevenCurve,
    additionalDeductionsForOldToBeatNew,
    totalEligibleDeductionsOld: chapterVIAOld + hraExemption,
    totalEligibleDeductionsNew: chapterVIANew,
  };
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatINRCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(2)}Cr`;
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(2)}L`;
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}₹${Math.round(abs)}`;
}

export function formatPercent(val: number): string {
  return `${(Number.isFinite(val) ? val : 0).toFixed(2)}%`;
}
