# Tax Saving Assistant — FY 2025–26

An AI-powered Indian income tax planning and optimisation web application designed to help taxpayers calculate income tax, compare the **Old and New Tax Regimes**, evaluate personalised tax-saving recommendations, and export structured financial reports for **FY 2025–26 (AY 2026–27)**.

## Live Application

- **Frontend URL:** https://ais-pre-gwiocnx2kcqjsffvztjn6y-1044713084001.asia-southeast1.run.app

---

## Problem Statement

Indian taxpayers often find it difficult to compare the Old and New Tax Regimes, navigate statutory deduction limits, and identify practical tax-saving opportunities. Manual calculations can lead to confusion and missed savings. **Tax Saving Assistant** automates FY 2025–26 tax computation, compares both regimes side by side, parses plain-English financial profiles using AI, and offers personalised, auditable optimisation guidance.

---

## Key Features & Objectives

1. **Understand Indian Tax Planning Concepts (`Concepts & Slabs`)**
   - Reference guide covering FY 2025–26 New and Old Tax Regime slabs, key deduction sections, the five heads of income, and regime comparison rules.
   - Interactive AI Concept Explainer answering plain-English questions tailored to your active income context.

2. **Analyse Income & Deduction Requirements (`Tax Calculator`)**
   - Structured intake covering taxpayer profile (age group, employment type, metro/non-metro city), multiple income heads, and Chapter VI-A deductions with live statutory cap progress bars.
   - **Natural Language Smart Parser:** Paste a plain-English description of your salary, rent, and investments to populate all fields automatically via Gemini structured JSON output.
   - Includes realistic sample taxpayer presets for instant exploration.

3. **Exact FY 2025–26 Tax Computation Engine (`Regime Comparison`)**
   - **New Tax Regime (Union Budget 2025):** ₹75,000 standard deduction, updated 7-slab schedule (0% up to ₹4L through 30% above ₹24L), Section 87A rebate up to ₹60,000 (tax-free up to ₹12,00,000 taxable / ₹12.75L gross salaried), and Section 87A marginal relief.
   - **Old Tax Regime:** ₹50,000 standard deduction, age-tiered slabs (`<60`, `60–79`, `80+`), HRA exemption u/s 10(13A), Sections 80C, 80CCD(1B), 80CCD(2), 80D (self & parents), 24(b), 80E, 80G, 80TTA/TTB, LTA, and Professional Tax.
   - Employer NPS u/s 80CCD(2) applied across both regimes (up to 14% of basic in New, 10% in Old).
   - Surcharge (with marginal relief), 4% Health & Education Cess, and statutory rounding (Sections 288A/288B).
   - Interactive Recharts visualisations: grouped tax component breakdown, **Breakeven Deduction Curve**, slab-by-slab tables, and deduction eligibility matrix.

4. **Evaluate Optimisation & AI Recommendations (`AI Tax Advisor`)**
   - Generates tailored, compliant FY 2025–26 tax-saving suggestions with section codes, regime impact, rationale, risk considerations, and actionable steps.
   - Built-in **Evaluation Controls** to rate recommendations (*Helpful* / *Not Relevant*) and mark items as *Applied* to track projected vs. applied savings.

5. **Reporting, Cloud Persistence & Responsible AI (`Financial Reports`)**
   - Printable / Save-as-PDF executive Tax Computation Statement (`@media print` layout) and **RFC-4180 CSV Export**.
   - Google Sign-In via Firebase Authentication and private, owner-scoped Cloud Firestore storage for saving multiple tax plans and AI advisory reports across sessions.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend:** Node.js, Express, Zod validation
- **AI Integration:** Google GenAI SDK (`@google/genai`) via server-side `/api/ai/*` routes using the Interactions API (`gemini-helium`) with stateless execution (`store: false`)
- **Authentication & Database:** Firebase Authentication (Google Sign-In) & Cloud Firestore (Enterprise edition with owner-only security rules in `firestore.rules`)

---

## Environment Variables

Configure the following variables (see `.env.example` — never commit real secrets):

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="YOUR_DEPLOYED_APP_URL"
```

---

## Local Development

```bash
# Install dependencies
npm install

# Run full-stack dev server (Express API + Vite middleware on port 3000)
npm run dev

# Type-check
npm run lint

# Build frontend for production
npm run build

# Start production server
npm start
```

---

## Project Structure

```text
├── server.ts                  # Express backend & server-side Gemini API routes
├── firestore.rules            # Hardened owner-only Cloud Firestore security rules
├── firebase-blueprint.json    # Firestore entity schema blueprint
├── src/
│   ├── App.tsx                # Main workspace shell, Auth state & cloud persistence
│   ├── lib/
│   │   ├── taxEngine.ts       # Exact FY 2025–26 Old vs. New Tax Regime computation engine
│   │   ├── presets.ts         # Sample Indian taxpayer profiles
│   │   ├── firebase.ts        # Firebase Auth & Firestore client initialization
│   │   └── firestoreService.ts# CRUD helpers with schema bounds & error handling
│   ├── components/
│   │   ├── OverviewView.tsx
│   │   ├── CalculatorView.tsx
│   │   ├── ComparisonView.tsx
│   │   ├── AdvisorView.tsx
│   │   ├── GuideView.tsx
│   │   ├── ReportsView.tsx
│   │   ├── Sidebar.tsx
│   │   └── ErrorBoundary.tsx
│   └── types/tax.ts           # Shared TypeScript interfaces
```

---

## AI Ethics, Privacy & Disclaimer

- All AI calls run server-side with `store: false` so user financial inputs are not retained on model servers.
- Firestore rules strictly isolate user profiles, tax plans, and advisory reports to the authenticated owner (`request.auth.uid == resource.data.ownerId`).
- **Disclaimer:** This application is built for educational tax planning and scenario analysis under Union Budget FY 2025–26 rules. Special-rate capital gains (STCG u/s 111A, LTCG u/s 112A), foreign assets, and AMT provisions are excluded from slab computation. Always verify final filings with a qualified Chartered Accountant.
