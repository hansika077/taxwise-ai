import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-helium';

const app = express();
app.use(express.json({ limit: '1mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(
      new Error('Gemini API key is not configured. Please check Settings > Secrets.'),
      { status: 500, code: 'MISSING_API_KEY' },
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function formatApiError(err: unknown): { status: number; message: string; code: string } {
  const e = err as { status?: number; message?: string; code?: string };
  const msg = e?.message || 'Unexpected server error while calling AI service.';
  if (e?.code === 'MISSING_API_KEY') {
    return { status: 500, message: msg, code: 'MISSING_API_KEY' };
  }
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || e?.status === 403) {
    return {
      status: 403,
      message: 'Please verify your Gemini API key in Settings > Secrets.',
      code: 'API_KEY_INVALID',
    };
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || e?.status === 429) {
    return {
      status: 429,
      message: 'Rate limit reached on the AI service. Please wait a moment and try again.',
      code: 'RESOURCE_EXHAUSTED',
    };
  }
  return {
    status: typeof e?.status === 'number' && e.status >= 400 && e.status < 600 ? e.status : 500,
    message: msg,
    code: 'AI_ERROR',
  };
}

// Health endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', financialYear: 'FY 2025-26' });
});

// 1. Natural Language Income & Deduction Parser
const parseProfileBodySchema = z.object({
  text: z.string().trim().min(10, 'Please describe your income or deductions in a few words.').max(2500),
});

app.post('/api/ai/parse-profile', async (req: Request, res: Response) => {
  try {
    const parsed = parseProfileBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input.' });
      return;
    }

    const ai = getGeminiClient();
    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `Extract Indian income tax profile values for FY 2025-26 from the following text. Convert monthly amounts to annual (multiply by 12), convert lakhs/L to exact INR numbers (e.g., 16.5L = 1650000), and use 0 for any unmentioned numeric field. Only infer basicSalary as ~45% of grossSalary if salary is given without basic.\n\nText: "${parsed.data.text}"`,
      system_instruction:
        'You are an accurate Indian income tax NLP extractor. Output only strict JSON matching the requested schema. All monetary values must be non-negative integers in INR.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            ageCategory: {
              type: 'string',
              enum: ['below_60', 'senior_60_79', 'super_senior_80_plus'],
            },
            employmentType: {
              type: 'string',
              enum: ['salaried', 'self_employed', 'freelancer'],
            },
            cityType: {
              type: 'string',
              enum: ['metro', 'non_metro'],
            },
            grossSalary: { type: 'integer' },
            basicSalary: { type: 'integer' },
            hraReceived: { type: 'integer' },
            annualRentPaid: { type: 'integer' },
            bonusAndOtherSalary: { type: 'integer' },
            rentalIncome: { type: 'integer' },
            businessIncome: { type: 'integer' },
            interestIncome: { type: 'integer' },
            otherIncome: { type: 'integer' },
            section80C: { type: 'integer' },
            section80CCD1B: { type: 'integer' },
            section80CCD2: { type: 'integer' },
            section80DSelf: { type: 'integer' },
            section80DParents: { type: 'integer' },
            parentsSenior: { type: 'boolean' },
            section24b: { type: 'integer' },
            section80E: { type: 'integer' },
            section80G: { type: 'integer' },
            section80TTAorB: { type: 'integer' },
            ltaExemption: { type: 'integer' },
            professionalTax: { type: 'integer' },
            summaryNote: {
              type: 'string',
              description: 'Short 1-sentence summary of what values were extracted and any assumptions made.',
            },
          },
          required: [
            'ageCategory',
            'employmentType',
            'cityType',
            'grossSalary',
            'basicSalary',
            'hraReceived',
            'annualRentPaid',
            'bonusAndOtherSalary',
            'rentalIncome',
            'businessIncome',
            'interestIncome',
            'otherIncome',
            'section80C',
            'section80CCD1B',
            'section80CCD2',
            'section80DSelf',
            'section80DParents',
            'parentsSenior',
            'section24b',
            'section80E',
            'section80G',
            'section80TTAorB',
            'ltaExemption',
            'professionalTax',
            'summaryNote',
          ],
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'The AI did not return structured profile data. Please try rephrasing.' });
      return;
    }

    const extracted = JSON.parse(jsonText);
    res.json({ extracted });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

// 2. Personalised FY 2025-26 Tax-Saving Recommendations
const recommendBodySchema = z.object({
  input: z.object({
    profileName: z.string().max(120),
    ageCategory: z.enum(['below_60', 'senior_60_79', 'super_senior_80_plus']),
    employmentType: z.enum(['salaried', 'self_employed', 'freelancer']),
    cityType: z.enum(['metro', 'non_metro']),
    income: z.record(z.string(), z.number()),
    deductions: z.record(z.string(), z.union([z.number(), z.boolean()])),
  }),
  summary: z.object({
    grossTotalIncome: z.number(),
    recommendedRegime: z.enum(['new', 'old']),
    taxSavings: z.number(),
    oldNetTax: z.number(),
    newNetTax: z.number(),
    oldTaxableIncome: z.number(),
    newTaxableIncome: z.number(),
    hraExemption: z.number(),
    additionalDeductionsForOldToBeatNew: z.number().nullable(),
  }),
});

app.post('/api/ai/recommend', async (req: Request, res: Response) => {
  try {
    const parsed = recommendBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid tax profile summary provided.' });
      return;
    }

    const { input, summary } = parsed.data;
    const ai = getGeminiClient();

    const prompt = `Analyze this Indian taxpayer's FY 2025-26 (AY 2026-27) tax profile and generate 5 concrete, high-impact, legally compliant tax-saving recommendations.

Taxpayer Context:
- Age Category: ${input.ageCategory}
- Employment: ${input.employmentType}
- City Type: ${input.cityType}
- Gross Total Income: ₹${summary.grossTotalIncome.toLocaleString('en-IN')}
- Income Details: ${JSON.stringify(input.income)}
- Current Deductions Claimed: ${JSON.stringify(input.deductions)}
- Computed HRA Exemption (Old Regime): ₹${summary.hraExemption.toLocaleString('en-IN')}
- New Regime Taxable Income: ₹${summary.newTaxableIncome.toLocaleString('en-IN')} | Net Tax: ₹${summary.newNetTax.toLocaleString('en-IN')}
- Old Regime Taxable Income: ₹${summary.oldTaxableIncome.toLocaleString('en-IN')} | Net Tax: ₹${summary.oldNetTax.toLocaleString('en-IN')}
- Current Winner: ${summary.recommendedRegime.toUpperCase()} Regime (saves ₹${summary.taxSavings.toLocaleString('en-IN')})
- Additional deductions needed for Old Regime to beat New Regime: ${summary.additionalDeductionsForOldToBeatNew ? '₹' + summary.additionalDeductionsForOldToBeatNew.toLocaleString('en-IN') : 'N/A or already optimal'}

CRITICAL FY 2025-26 RULES:
- New Regime slabs: 0–4L 0%, 4–8L 5%, 8–12L 10%, 12–16L 15%, 16–20L 20%, 20–24L 25%, >24L 30%. Standard deduction ₹75,000. Section 87A rebate makes taxable income up to ₹12,00,000 tax-free (₹12.75L gross for salaried) with marginal relief just above ₹12L.
- Employer NPS u/s 80CCD(2) is allowed in BOTH New (up to 14% of Basic) and Old (up to 10% of Basic) Regimes!
- Old Regime allows 80C (cap ₹1.5L), 80CCD(1B) (cap ₹50K), 80D (₹25K/₹50K self + ₹25K/₹50K parents), 24(b) (cap ₹2L), HRA 10(13A), 80E, 80G, 80TTA/TTB.
- Do NOT suggest claiming deductions already maxed out! Focus on genuine headroom and regime-appropriate moves.
- Provide realistic estimatedTaxSaving in INR based on the taxpayer's actual marginal tax slab (never claim huge savings if taxpayer already pays ₹0 tax under 87A rebate!).`;

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: prompt,
      system_instruction:
        'You are a knowledgeable Indian personal tax planning educator specializing in FY 2025-26 (Union Budget 2025) rules. Give realistic, transparent, non-promotional recommendations strictly compliant with the Income Tax Act, 1961. Never invent tax loopholes.',
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              section: { type: 'string' },
              regimeImpact: { type: 'string', enum: ['old', 'new', 'both'] },
              category: {
                type: 'string',
                enum: ['retirement', 'insurance', 'housing', 'investment', 'salary_structure', 'education'],
              },
              priority: { type: 'string', enum: ['high', 'medium', 'low'] },
              suggestedActionAmount: { type: 'integer' },
              estimatedTaxSaving: { type: 'integer' },
              rationale: { type: 'string' },
              riskNote: { type: 'string' },
              steps: {
                type: 'array',
                items: { type: 'string' },
              },
            },
            required: [
              'id',
              'title',
              'section',
              'regimeImpact',
              'category',
              'priority',
              'suggestedActionAmount',
              'estimatedTaxSaving',
              'rationale',
              'riskNote',
              'steps',
            ],
          },
        },
      },
    });

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'No recommendations were returned. Please try again.' });
      return;
    }

    const recommendations = JSON.parse(jsonText);
    res.json({ recommendations });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

// 3. Tax Concepts & Planning Explainer
const explainBodySchema = z.object({
  question: z.string().trim().min(3, 'Please enter a tax question.').max(1000),
  context: z
    .object({
      grossIncome: z.number().optional(),
      recommendedRegime: z.string().optional(),
      taxSavings: z.number().optional(),
    })
    .optional(),
});

app.post('/api/ai/explain', async (req: Request, res: Response) => {
  try {
    const parsed = explainBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid question.' });
      return;
    }

    const { question, context } = parsed.data;
    const ai = getGeminiClient();

    const contextLine = context?.grossIncome
      ? `\n\nOptional user profile context: Gross income ₹${context.grossIncome.toLocaleString('en-IN')}, currently favored regime: ${context.recommendedRegime || 'unknown'}, regime difference: ₹${(context.taxSavings || 0).toLocaleString('en-IN')}.`
      : '';

    const interaction = await ai.interactions.create({
      model: MODEL_NAME,
      input: `${question}${contextLine}`,
      system_instruction:
        'You are an educational Indian Income Tax guide for FY 2025-26 (AY 2026-27). Explain tax concepts, Old vs New Tax Regime rules, Section 87A rebate (₹12L taxable / ₹12.75L salaried in New Regime with marginal relief), slabs, and deduction sections clearly in plain English with crisp short paragraphs and concrete INR examples where helpful. Keep answers under 220 words. Avoid markdown tables or excessive bolding. Include a brief reminder when appropriate that this is educational guidance, not certified CA advice.',
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'Could not generate an explanation. Please try again.' });
      return;
    }

    res.json({ answer });
  } catch (err) {
    const info = formatApiError(err);
    res.status(info.status).json({ error: info.message, code: info.code });
  }
});

// Mount Vite in dev or serve built assets in production
async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE);
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tax Saving Assistant server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
