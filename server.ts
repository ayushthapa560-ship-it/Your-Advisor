import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const advisorResponseSchema = {
  type: Type.OBJECT,
  properties: {
    dataset_structure_summary: {
      type: Type.STRING,
      description:
        'Concise narrative summarizing domain, granularity, feature mix, and sample size adequacy.',
    },
    data_quality_and_preprocessing: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          issue: { type: Type.STRING },
          affected_columns: { type: Type.ARRAY, items: { type: Type.STRING } },
          severity: { type: Type.STRING },
          recommended_action: { type: Type.STRING },
        },
        required: ['issue', 'affected_columns', 'severity', 'recommended_action'],
      },
    },
    analytical_objectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objective_title: { type: Type.STRING },
          problem_type: { type: Type.STRING },
          target_variable: { type: Type.STRING },
          relevant_input_variables: { type: Type.ARRAY, items: { type: Type.STRING } },
          excluded_variables: { type: Type.ARRAY, items: { type: Type.STRING } },
          ranked_algorithms: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rank: { type: Type.INTEGER },
                algorithm_name: { type: Type.STRING },
                suitability_score: { type: Type.STRING },
                why_it_fits: { type: Type.STRING },
                key_caveats: { type: Type.STRING },
              },
              required: [
                'rank',
                'algorithm_name',
                'suitability_score',
                'why_it_fits',
                'key_caveats',
              ],
            },
          },
          best_algorithm_justification: { type: Type.STRING },
        },
        required: [
          'objective_title',
          'problem_type',
          'target_variable',
          'relevant_input_variables',
          'excluded_variables',
          'ranked_algorithms',
          'best_algorithm_justification',
        ],
      },
    },
    statistical_and_analytical_techniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          technique: { type: Type.STRING },
          variables_involved: { type: Type.ARRAY, items: { type: Type.STRING } },
          purpose: { type: Type.STRING },
        },
        required: ['technique', 'variables_involved', 'purpose'],
      },
    },
    business_applications_outcomes_limitations: {
      type: Type.OBJECT,
      properties: {
        business_applications: { type: Type.ARRAY, items: { type: Type.STRING } },
        expected_outcomes: { type: Type.ARRAY, items: { type: Type.STRING } },
        limitations_and_risks: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['business_applications', 'expected_outcomes', 'limitations_and_risks'],
    },
  },
  required: [
    'dataset_structure_summary',
    'data_quality_and_preprocessing',
    'analytical_objectives',
    'statistical_and_analytical_techniques',
    'business_applications_outcomes_limitations',
  ],
};

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractReadableErrorMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Unexpected error calling Gemini API.';

  let parsedMessage = raw;
  let parsedCode: number | undefined;
  try {
    const jsonStart = raw.indexOf('{');
    if (jsonStart !== -1) {
      const obj = JSON.parse(raw.slice(jsonStart));
      if (obj?.error?.message) parsedMessage = String(obj.error.message);
      if (typeof obj?.error?.code === 'number') parsedCode = obj.error.code;
    }
  } catch {
    // Keep original message if not JSON
  }

  if (parsedMessage.includes('API_KEY_INVALID') || parsedMessage.includes('PERMISSION_DENIED') || parsedCode === 403) {
    return {
      status: 403,
      message:
        'The configured GEMINI_API_KEY is invalid or lacks permission. Please verify it in Settings > Secrets.',
    };
  }

  if (parsedMessage.includes('RESOURCE_EXHAUSTED') || parsedCode === 429) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota exceeded. Please wait briefly and try again.',
    };
  }

  if (parsedMessage.includes('UNAVAILABLE') || parsedMessage.includes('high demand') || parsedCode === 503) {
    return {
      status: 503,
      message: 'Gemini is temporarily experiencing high demand. Please try again in a few seconds.',
    };
  }

  return { status: 500, message: parsedMessage };
}

async function generateWithRetry(ai: GoogleGenAI, prompt: string) {
  const maxAttempts = 3;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction:
            'You are a Principal Data Scientist. Output strictly valid JSON matching the requested schema, grounded exclusively in the provided dataset schema and sample rows.',
          responseMimeType: 'application/json',
          responseSchema: advisorResponseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED');

      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000 * Math.pow(2, attempt - 1)));
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/analyze', async (req, res) => {
    const { profile, sampleRows } = req.body ?? {};

    if (!profile || !Array.isArray(profile.columns) || profile.columns.length === 0) {
      res.status(400).json({
        error: 'A valid dataset profile with at least one column is required.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }

    const safeSamples = Array.isArray(sampleRows) ? sampleRows.slice(0, 12) : [];

    const prompt = `You are an expert Principal Data Scientist and Business Analytics Advisor.
Analyze the following profiled dataset and dynamically generate tailored machine learning and analytical recommendations strictly grounded in the dataset's actual columns, types, row count, and quality metrics.

Requirements:
- Reference exact column names from the profile.
- For severity in data_quality_and_preprocessing, use exactly one of: "High", "Medium", or "Low".
- Provide 2 to 3 distinct analytical_objectives tailored to this dataset, each with 3 ranked_algorithms (rank 1, 2, 3) and suitability_score formatted like "92/100".
- Include 3 to 5 statistical_and_analytical_techniques grounded in actual column names.
- Provide concrete business_applications, expected_outcomes, and limitations_and_risks (including sample size constraints or leakage risks where relevant).

DATASET PROFILE:
${JSON.stringify(profile, null, 2)}

SAMPLE ROWS (first ${safeSamples.length} rows):
${JSON.stringify(safeSamples, null, 2)}`;


    try {
      const response = await generateWithRetry(ai, prompt);

      const rawText = response.text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini returned an empty response. Please try again.',
        });
        return;
      }

      const advice = JSON.parse(rawText);
      res.json({ advice });
    } catch (err: unknown) {
      const { status, message } = extractReadableErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
