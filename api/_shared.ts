import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import Groq, { toFile } from 'groq-sdk';
import fs from 'node:fs';
import path from 'node:path';
import { SAHLAH_LOGO, FURQAN_LOGO } from './_logos.js';

// Clean Institution Headers
function getInstitutionHeader(settings: any, outputType?: string): string {
  const isAr = settings.contentLanguage === 'ar';
  const inst = settings.institution || 'both';

  // For official Weekly Lesson Plan: Render exact template header (Title + Logo)
  if (outputType === 'lesson-plan') {
    let logoHtml = '';
    if (inst === 'both') {
      logoHtml = `<div style="display:flex; justify-content:center; align-items:center; gap:20px; margin-bottom:8px;">
        <img src="${SAHLAH_LOGO}" alt="أكاديمية سهلة الدولية" style="height: 38px; max-width: 170px; object-fit: contain;" />
        <div style="width:1px; height:30px; background:#cbd5e1;"></div>
        <img src="${FURQAN_LOGO}" alt="مدارس الفرقان العالمية" style="height: 44px; max-width: 120px; object-fit: contain;" />
      </div>`;
    } else if (inst === 'furqan') {
      logoHtml = `<div style="margin-bottom: 6px;">
        <img src="${FURQAN_LOGO}" alt="مدارس الفرقان العالمية" style="height: 48px; max-width: 220px; object-fit: contain; display: inline-block;" />
      </div>`;
    } else {
      logoHtml = `<div style="margin-bottom: 6px;">
        <img src="${SAHLAH_LOGO}" alt="أكاديمية سهلة الدولية" style="height: 40px; max-width: 220px; object-fit: contain; display: inline-block;" />
      </div>`;
    }

    return `<div class="sahlah-lesson-header" style="text-align: center; margin-bottom: 20px;">
      <div style="font-size: 16px; font-weight: 800; color: #1e293b; margin-bottom: 12px; letter-spacing: 0.5px;">${isAr ? 'خطة الدرس الأسبوعية المعتمدة' : 'Official Weekly Lesson Plan'}</div>
      ${logoHtml}
    </div>`;
  }

  let logosHtml = '';
  if (inst === 'both') {
    logosHtml = `<div style="display:flex; justify-content:center; align-items:center; gap:16px; margin-bottom:8px;">
      <img src="${SAHLAH_LOGO}" alt="أكاديمية سهلة" style="height:32px; max-width:140px; object-fit:contain;" />
      <div style="width:1px; height:24px; background:#cbd5e1;"></div>
      <img src="${FURQAN_LOGO}" alt="الفرقان" style="height:36px; max-width:90px; object-fit:contain;" />
    </div>`;
  } else if (inst === 'furqan') {
    logosHtml = `<div style="margin-bottom:8px;"><img src="${FURQAN_LOGO}" alt="الفرقان" style="height:40px; object-fit:contain; display:inline-block;" /></div>`;
  } else {
    logosHtml = `<div style="margin-bottom:8px;"><img src="${SAHLAH_LOGO}" alt="سهلة" style="height:34px; object-fit:contain; display:inline-block;" /></div>`;
  }

  const titleText =
    inst === 'sahlah'
      ? (isAr ? 'أَكَادِيمِيَّةُ سَهْلَةَ الدَّوْلِيَّةُ' : 'Sahlah Academy')
      : inst === 'furqan'
      ? (isAr ? 'مَدْرَسَةُ الْفُرْقَانِ الْعَالَمِيَّةُ' : 'Al-Furqan International School')
      : (isAr ? 'أَكَادِيمِيَّةُ سَهْلَةَ الدَّوْلِيَّةُ & مَدْرَسَةُ الْفُرْقَانِ الْعَالَمِيَّةُ' : 'Sahlah Academy & Al-Furqan International School');

  return `<div style="text-align:center; margin-bottom:18px; padding-bottom:12px; border-bottom:2px solid #e2e8f0;">
    ${logosHtml}
    <h2 style="font-size:1.35rem; font-weight:800; color:#1e3a8a; margin:0 0 4px 0;">${titleText}</h2>
  </div>`;
}

export function getApiKeys(): string[] {
  const keys: string[] = [];

  // 1. Check GEMINI_API_KEYS (comma or newline separated list)
  const multiKeys = process.env.GEMINI_API_KEYS;
  if (multiKeys) {
    multiKeys
      .split(/[,\n]/)
      .map((k) => k.trim())
      .filter((k) => k && !k.startsWith('MY_'))
      .forEach((k) => {
        if (!keys.includes(k)) keys.push(k);
      });
  }

  // 2. Check GEMINI_API_KEY and API_KEY (can also be comma-separated or single)
  const singleKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
  if (singleKey) {
    singleKey
      .split(/[,\n]/)
      .map((k) => k.trim())
      .filter((k) => k && !k.startsWith('MY_'))
      .forEach((k) => {
        if (!keys.includes(k)) keys.push(k);
      });
  }

  // 3. Check numbered keys GEMINI_API_KEY_1 to GEMINI_API_KEY_10
  for (let i = 1; i <= 10; i++) {
    const numberedKey = process.env[`GEMINI_API_KEY_${i}`];
    if (numberedKey && !numberedKey.startsWith('MY_')) {
      const clean = numberedKey.trim();
      if (clean && !keys.includes(clean)) keys.push(clean);
    }
  }

  // 4. Also load and merge any keys defined in .env
  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const envText = fs.readFileSync(envPath, 'utf-8');
      const matches = envText.matchAll(/GEMINI_API_KEY(?:_\d+|S)?=([^\r\n]+)/g);
      for (const m of matches) {
        const val = m[1]?.trim();
        if (val && !val.startsWith('MY_')) {
          val.split(/[,\n]/).forEach((k) => {
            const cleaned = k.trim();
            if (cleaned && !cleaned.startsWith('MY_') && !keys.includes(cleaned)) {
              keys.push(cleaned);
            }
          });
        }
      }
    }
  } catch {
    // ignore
  }

  return keys;
}

export function getApiKey(): string | undefined {
  const keys = getApiKeys();
  return keys.length > 0 ? keys[0] : undefined;
}

export function getGroqApiKeys(): string[] {
  const keys: string[] = [];

  const multiKeys = process.env.GROQ_API_KEYS;
  if (multiKeys) {
    multiKeys
      .split(/[,\n]/)
      .map((k) => k.trim())
      .filter((k) => k && !k.startsWith('MY_'))
      .forEach((k) => {
        if (!keys.includes(k)) keys.push(k);
      });
  }

  const singleKey = process.env.GROQ_API_KEY;
  if (singleKey) {
    singleKey
      .split(/[,\n]/)
      .map((k) => k.trim())
      .filter((k) => k && !k.startsWith('MY_'))
      .forEach((k) => {
        if (!keys.includes(k)) keys.push(k);
      });
  }

  for (let i = 1; i <= 5; i++) {
    const numbered = process.env[`GROQ_API_KEY_${i}`];
    if (numbered && !numbered.startsWith('MY_')) {
      const clean = numbered.trim();
      if (clean && !keys.includes(clean)) keys.push(clean);
    }
  }

  try {
    const envPath = path.resolve(process.cwd(), '.env');
    if (fs.existsSync(envPath)) {
      const envText = fs.readFileSync(envPath, 'utf-8');
      const matches = envText.matchAll(/GROQ_API_KEY(?:_\d+|S)?=([^\r\n]+)/g);
      for (const m of matches) {
        const val = m[1]?.trim();
        if (val && !val.startsWith('MY_')) {
          val.split(/[,\n]/).forEach((k) => {
            const cleaned = k.trim();
            if (cleaned && !keys.includes(cleaned)) keys.push(cleaned);
          });
        }
      }
    }
  } catch {
    // ignore
  }

  return keys;
}

export function getGroqApiKey(): string | undefined {
  const keys = getGroqApiKeys();
  return keys.length > 0 ? keys[0] : undefined;
}

/**
 * Convert heterogeneous contents (string, array of {text}, or inlineData parts)
 * into OpenAI/Groq compatible chat messages.
 */
function convertContentsToGroqMessages(contents: any): Array<{ role: 'system' | 'user' | 'assistant'; content: any }> {
  if (typeof contents === 'string') {
    return [{ role: 'user', content: contents }];
  }

  if (Array.isArray(contents)) {
    const hasMedia = contents.some((item) => item?.inlineData);

    if (hasMedia) {
      const contentParts: any[] = [];
      for (const item of contents) {
        if (typeof item === 'string') {
          contentParts.push({ type: 'text', text: item });
        } else if (item?.text) {
          contentParts.push({ type: 'text', text: item.text });
        } else if (item?.inlineData) {
          const mime = item.inlineData.mimeType || 'image/png';
          const data = item.inlineData.data;
          contentParts.push({
            type: 'image_url',
            image_url: {
              url: `data:${mime};base64,${data}`,
            },
          });
        }
      }
      return [{ role: 'user', content: contentParts }];
    }

    const textPieces: string[] = [];
    for (const item of contents) {
      if (typeof item === 'string') {
        textPieces.push(item);
      } else if (item?.text) {
        textPieces.push(item.text);
      } else if (Array.isArray(item?.parts)) {
        const partText = item.parts
          .map((p: any) => (typeof p === 'string' ? p : p?.text || ''))
          .filter(Boolean)
          .join('\n\n');
        if (partText) textPieces.push(partText);
      } else if (typeof item === 'object') {
        textPieces.push(JSON.stringify(item));
      }
    }

    if (textPieces.length === 1) {
      return [{ role: 'user', content: textPieces[0] }];
    }

    const first = textPieces[0];
    const isSystemLike = /^(أنت|You are|Instructions:|System:)/i.test(first.trim());
    if (isSystemLike && textPieces.length > 1) {
      return [
        { role: 'system', content: first },
        { role: 'user', content: textPieces.slice(1).join('\n\n') },
      ];
    }

    return [{ role: 'user', content: textPieces.join('\n\n') }];
  }

  return [{ role: 'user', content: String(contents || '') }];
}

const GROQ_MAX_PROMPT_CHARS = 12000;
const PRIMARY_GROQ_MODELS = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];

let cachedGroqTextModels: { models: string[]; fetchedAt: number } | null = null;
const groqModelCooldownUntil = new Map<string, number>();

async function discoverGroqTextModels(groq: Groq): Promise<string[]> {
  if (cachedGroqTextModels && Date.now() - cachedGroqTextModels.fetchedAt < 10 * 60 * 1000) {
    return cachedGroqTextModels.models;
  }

  try {
    const listRes = await groq.models.list();
    // Exclude slow thinking/heavy models (qwen, gpt-oss-120b), Arabic-illiterate small models (gpt-oss-20b), and non-chat models
    const excludedPattern = /whisper|tts|guard|orpheus|playai|distil-whisper|prompt-guard|safeguard|embed|rerank|vision|qwen|gpt-oss|compound/i;
    const allIds = (listRes.data || [])
      .filter((m: any) => m?.id && m?.active !== false && !excludedPattern.test(m.id))
      .map((m: any) => String(m.id));

    const priorityPatterns = [
      /^llama-3\.3-70b-versatile$/i,
      /llama-3\.3-70b/i,
      /llama-4-maverick/i,
      /llama-4-scout/i,
      /^llama-3\.1-8b-instant$/i,
      /llama-3\.1-8b/i,
      /llama/i,
      /kimi/i,
    ];

    const scoreModel = (id: string) => {
      const idx = priorityPatterns.findIndex((re) => re.test(id));
      return idx === -1 ? 999 : idx;
    };

    const ranked = Array.from(new Set(allIds)).sort((a, b) => scoreModel(a) - scoreModel(b));
    if (ranked.length > 0) {
      cachedGroqTextModels = { models: ranked, fetchedAt: Date.now() };
      console.log(`[Dual-Engine / Groq] Discovered active fast models:`, ranked.slice(0, 5).join(', '));
      return ranked;
    }
  } catch (err: any) {
    console.warn('[Dual-Engine / Groq] Model discovery failed:', err?.message || err);
  }

  return [...PRIMARY_GROQ_MODELS];
}

function stripModelThinkTags(raw: string): string {
  return raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function hasBinaryMediaParts(contents: any): boolean {
  if (!Array.isArray(contents)) return false;
  return contents.some(
    (item: any) =>
      Boolean(item?.inlineData || item?.fileData) ||
      (Array.isArray(item?.parts) && item.parts.some((p: any) => Boolean(p?.inlineData || p?.fileData)))
  );
}

function estimateContentsCharLength(contents: any): number {
  if (typeof contents === 'string') return contents.length;
  if (Array.isArray(contents)) {
    let total = 0;
    for (const item of contents) {
      if (typeof item === 'string') {
        total += item.length;
      } else if (typeof item?.text === 'string') {
        total += item.text.length;
      } else if (Array.isArray(item?.parts)) {
        for (const p of item.parts) {
          if (typeof p === 'string') total += p.length;
          else if (typeof p?.text === 'string') total += p.text.length;
        }
      }
    }
    return total;
  }
  return String(contents || '').length;
}

/**
 * Groq Text Engine (PRIMARY for text generation):
 * Ultra-fast inference engine with dynamic model discovery, per-model timeout, and 429 cooldown caching.
 */
export async function callGroqText(
  contents: any,
  options?: { fast?: boolean; model?: string; responseMimeType?: string }
): Promise<{ text: string; engine: 'groq'; model: string }> {
  const groqKey = getGroqApiKey();
  if (!groqKey) {
    throw new Error('مفتاح التشغيل الأساسي (GROQ_API_KEY) غير مهيأ.');
  }

  const groq = new Groq({ apiKey: groqKey });
  const messages = convertContentsToGroqMessages(contents);

  const hasImage = messages.some(
    (m) => Array.isArray(m.content) && m.content.some((part: any) => part.type === 'image_url')
  );

  const explicitGroqModel =
    options?.model && !options.model.startsWith('gemini-') ? options.model : undefined;

  const discovered = hasImage ? [] : await discoverGroqTextModels(groq);

  const candidateModels = hasImage
    ? ['meta-llama/llama-4-scout-17b-16e-instruct', 'llama-3.2-90b-vision-preview']
    : Array.from(new Set([explicitGroqModel, ...discovered].filter(Boolean) as string[])).slice(0, 2);

  let lastGroqError: any = null;
  const groqDeadline = Date.now() + 26000;

  for (let mIdx = 0; mIdx < candidateModels.length; mIdx++) {
    const modelToUse = candidateModels[mIdx];
    const remainingMs = groqDeadline - Date.now();
    if (remainingMs < 4000) break;

    const cooldownUntil = groqModelCooldownUntil.get(modelToUse) || 0;
    if (cooldownUntil > Date.now()) {
      continue;
    }

    const useJsonMode = options?.responseMimeType === 'application/json';
    const extraParams: Record<string, any> = {};
    // Keep reasoning models ultra-fast on Groq instead of spending 15-20s on hidden reasoning tokens
    if (/gpt-oss/i.test(modelToUse)) {
      extraParams.reasoning_effort = 'low';
    } else if (/qwen3|qwen\/qwen3/i.test(modelToUse)) {
      extraParams.reasoning_effort = 'none';
    }
    if (useJsonMode) {
      extraParams.response_format = { type: 'json_object' as const };
    }

    const runGroqCall = async (paramsOverride: Record<string, any>, timeoutBudgetMs: number) => {
      let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutHandle = setTimeout(() => {
          const timeoutErr = new Error(`Groq API call to ${modelToUse} timed out after ${Math.round(timeoutBudgetMs / 1000)}s`);
          (timeoutErr as any).name = 'TimeoutError';
          reject(timeoutErr);
        }, timeoutBudgetMs);
      });

      const completionPromise = groq.chat.completions.create({
        model: modelToUse,
        messages: messages as any,
        temperature: options?.fast ? 0.2 : 0.35,
        max_tokens: 6500,
        top_p: 0.95,
        ...paramsOverride,
      } as any);

      try {
        return await Promise.race([completionPromise, timeoutPromise]);
      } finally {
        if (timeoutHandle) clearTimeout(timeoutHandle);
      }
    };

    try {
      console.log(`[Dual-Engine / Groq] Calling model: ${modelToUse} (fast=${Boolean(options?.fast)}, reasoning=${extraParams.reasoning_effort || 'default'})...`);
      const perModelTimeout = Math.min(mIdx === 0 ? 16000 : 12000, Math.max(5000, remainingMs));
      const completion: any = await runGroqCall(extraParams, perModelTimeout);

      const rawText = completion.choices?.[0]?.message?.content || '';
      const text = stripModelThinkTags(rawText);
      if (!text) {
        throw new Error(`Groq model ${modelToUse} returned empty content`);
      }
      return {
        text,
        engine: 'groq',
        model: modelToUse,
      };
    } catch (err: any) {
      const msg = err?.message || String(err);
      // If reasoning_effort or response_format is unsupported by this Groq model, retry once cleanly without them
      if (/reasoning_effort|response_format|json_object|unsupported.*parameter|invalid_request_error/i.test(msg) && Object.keys(extraParams).length > 0) {
        try {
          const fallbackParams: Record<string, any> = {};
          if (useJsonMode && !/response_format|json_object/i.test(msg)) {
            fallbackParams.response_format = { type: 'json_object' as const };
          }
          const retryBudget = Math.min(13000, Math.max(5000, groqDeadline - Date.now()));
          const retryCompletion: any = await runGroqCall(fallbackParams, retryBudget);
          const retryText = stripModelThinkTags(retryCompletion.choices?.[0]?.message?.content || '');
          if (retryText) {
            return { text: retryText, engine: 'groq', model: modelToUse };
          }
        } catch (retryErr: any) {
          lastGroqError = retryErr;
        }
      }
      if (/413|payload too large|request too large|request entity too large|tokens per minute/i.test(msg)) {
        console.warn(`[Dual-Engine / Groq] Payload exceeded Groq token/size limit (413) on ${modelToUse}. Fast-forwarding immediately to Gemini...`);
        lastGroqError = err;
        break;
      }
      if (/429|rate_limit|quota|model_not_found|decommissioned|404/i.test(msg)) {
        groqModelCooldownUntil.set(modelToUse, Date.now() + 90_000);
      }
      console.warn(`[Dual-Engine / Groq] Model ${modelToUse} failed:`, msg.slice(0, 180));
      lastGroqError = err;
    }
  }

  throw lastGroqError || new Error('All Groq candidate models failed.');
}

// Order prioritized by response speed, Arabic linguistic mastery, and stability
const CANDIDATE_MODELS = [
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
  'gemini-2.5-flash',
];

let currentKeyIndex = 0;
// Short cooldown cache for models that hit 429 quota limits so we never waste latency retrying a rate-limited model
const modelQuotaCooldownUntil = new Map<string, number>();

/**
 * Unified AI Caller with Smart Context Routing & Dual-Engine Architecture:
 * - Short text prompts (<= 12,000 chars): PRIMARY = Groq (llama-3.3-70b-versatile -> llama-3.1-8b-instant), FALLBACK = Gemini
 * - Long text prompts (> 12,000 chars) & Binary PDFs/Images: PRIMARY = Gemini directly (prevents Groq 413 & wasted wait time)
 */
export async function callGemini(
  contents: any,
  options?: { fast?: boolean; model?: string; responseMimeType?: string; thinkingLevel?: 'LOW' | 'MEDIUM'; preferGemini?: boolean }
) {
  const keys = getApiKeys();
  const groqKey = getGroqApiKey();
  const hasBinaryMedia = hasBinaryMediaParts(contents);
  const promptCharLength = estimateContentsCharLength(contents);
  const exceedsGroqContext = promptCharLength > GROQ_MAX_PROMPT_CHARS;
  const attemptErrors: string[] = [];

  if (exceedsGroqContext && !hasBinaryMedia) {
    console.log(
      `[Dual-Engine / Smart Routing] Prompt length (${promptCharLength} chars > ${GROQ_MAX_PROMPT_CHARS}). Bypassing Groq to prevent 413 and routing directly to Gemini...`
    );
  }

  // 1. PRIMARY ENGINE = GROQ ONLY for compact text requests (<= 12,000 chars) without binary media
  const useGroqPrimary = Boolean(groqKey) && !hasBinaryMedia && !exceedsGroqContext && !options?.preferGemini;
  if (useGroqPrimary) {
    try {
      return await callGroqText(contents, options);
    } catch (groqPrimaryErr: any) {
      const msg = groqPrimaryErr?.message || String(groqPrimaryErr);
      attemptErrors.push(`groq-primary: ${msg.slice(0, 140)}`);
      console.warn('[Dual-Engine] Primary Groq failed, automatically falling back to Gemini:', msg.slice(0, 180));
      if (keys.length === 0) {
        throw groqPrimaryErr;
      }
    }
  }

  // If no Gemini keys are configured, dispatch to Groq if not already tried
  if (keys.length === 0) {
    if (groqKey && !useGroqPrimary) {
      console.log('[Dual-Engine] No Gemini API key detected. Seamlessly delegating request to Groq...');
      return await callGroqText(contents, options);
    }
    const err = new Error(
      'مفتاح الذكاء الاصطناعي (GROQ_API_KEY أو GEMINI_API_KEY) غير مهيأ. يرجى إضافة مفتاح التشغيل في إعدادات البيئة.'
    );
    (err as any).statusCode = 401;
    throw err;
  }

  // Determine Gemini model fallback sequence
  let modelsToTry = [...CANDIDATE_MODELS];
  if (options?.model && options.model.startsWith('gemini-')) {
    modelsToTry = [options.model, ...modelsToTry.filter((m) => m !== options.model)];
  } else if (options?.fast) {
    modelsToTry = ['gemini-3.1-flash-lite', 'gemini-4-hydrogen', 'gemini-2.5-flash'];
  }

  // Round-robin index rotation across available keys to distribute load
  const startIndex = currentKeyIndex % keys.length;
  currentKeyIndex = (currentKeyIndex + 1) % keys.length;

  const orderedKeys = [
    ...keys.slice(startIndex),
    ...keys.slice(0, startIndex),
  ];

  let lastError: any;

  // Keep total Gemini window bounded safely under Vercel's 60s maxDuration
  const geminiDeadline = Date.now() + (useGroqPrimary ? 26000 : groqKey ? 36000 : 50000);

  // Try each API key in case of quota exhaustion or rate limits (429 / RESOURCE_EXHAUSTED)
  for (let kIdx = 0; kIdx < orderedKeys.length; kIdx++) {
    if (geminiDeadline - Date.now() < 6000) {
      break;
    }

    const apiKey = orderedKeys[kIdx];
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    for (const model of modelsToTry) {
      if (groqKey && geminiDeadline - Date.now() < 6000) {
        break;
      }

      const cooldownKey = `${kIdx}:${model}`;
      const cooldownUntil = modelQuotaCooldownUntil.get(cooldownKey) || 0;
      if (cooldownUntil > Date.now()) {
        attemptErrors.push(`${model}: skipped (429 cooldown)`);
        continue;
      }

      const maxAttemptsForModel = 2;
      let skipThinkingConfig = false;

      for (let attempt = 1; attempt <= maxAttemptsForModel; attempt++) {
        const remainingMs = geminiDeadline - Date.now();
        if (groqKey && remainingMs < 6000) {
          break;
        }

        try {
          const config: Record<string, any> = {};
          // Use MINIMAL thinking on gemini-3.1-flash-lite for maximum speed, and LOW on Gemini 4 models
          // (Never pass MINIMAL to Gemini 4 models — it is unsupported and returns 400 INVALID_ARGUMENT)
          if (!skipThinkingConfig) {
            if (model === 'gemini-3.1-flash-lite') {
              config.thinkingConfig = {
                thinkingLevel:
                  options?.thinkingLevel === 'LOW'
                    ? ThinkingLevel.LOW
                    : options?.thinkingLevel === 'MEDIUM'
                    ? ThinkingLevel.MEDIUM
                    : ThinkingLevel.MINIMAL,
              };
            } else if (model.startsWith('gemini-4-')) {
              config.thinkingConfig = {
                thinkingLevel: options?.thinkingLevel === 'MEDIUM' ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW,
              };
            }
          }
          if (options?.responseMimeType) {
            config.responseMimeType = options.responseMimeType;
          }

          // Normal flash-lite completions finish in 4-14s; cap at 20s so rare stalls fail over quickly without 35s+ waits
          const desiredTimeoutMs = 20000;
          const timeoutMs = groqKey ? Math.min(desiredTimeoutMs, Math.max(6000, remainingMs)) : Math.min(42000, Math.max(10000, remainingMs));
          let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
          const timeoutPromise = new Promise((_, reject) => {
            timeoutHandle = setTimeout(() => {
              const timeoutErr = new Error(`Gemini API call to ${model} timed out after ${Math.round(timeoutMs / 1000)}s`);
              (timeoutErr as any).name = 'TimeoutError';
              reject(timeoutErr);
            }, timeoutMs);
          });

          const callPromise = ai.models.generateContent({
            model,
            contents,
            ...(Object.keys(config).length > 0 ? { config } : {}),
          });

          let response: any;
          try {
            response = await Promise.race([callPromise, timeoutPromise]);
          } finally {
            if (timeoutHandle) clearTimeout(timeoutHandle);
          }

          return {
            ...response,
            text: response.text || '',
            engine: 'gemini',
            model,
          };
        } catch (err: any) {
          const errMessage = err?.message || String(err);
          attemptErrors.push(`${model}#${attempt}: ${errMessage.slice(0, 140)}`);

          const isThinkingConfigError =
            errMessage.includes('Thinking level') || errMessage.includes('thinkingConfig');
          const isTransientOverload =
            errMessage.includes('503') ||
            errMessage.includes('UNAVAILABLE') ||
            errMessage.includes('high demand') ||
            errMessage.includes('overloaded');
          const isQuotaOrRateLimit =
            errMessage.includes('429') ||
            errMessage.includes('RESOURCE_EXHAUSTED') ||
            errMessage.includes('quota') ||
            errMessage.includes('rate limit');
          const isAuthError =
            errMessage.includes('401') ||
            errMessage.includes('403') ||
            errMessage.includes('API key') ||
            errMessage.includes('API_KEY_INVALID');

          if (isThinkingConfigError && !skipThinkingConfig && attempt < maxAttemptsForModel) {
            console.warn(`Model ${model} rejected thinkingConfig. Retrying without thinkingConfig...`);
            skipThinkingConfig = true;
            lastError = err;
            continue;
          }

          if (isTransientOverload && attempt < maxAttemptsForModel && geminiDeadline - Date.now() > 8000) {
            console.warn(`Model ${model} returned transient 503 (attempt ${attempt}). Retrying after 0.9s...`);
            await new Promise((r) => setTimeout(r, 900));
            lastError = err;
            continue;
          }

          if (isQuotaOrRateLimit) {
            modelQuotaCooldownUntil.set(cooldownKey, Date.now() + 90_000);
          }

          // If key reached its quota or is invalid, switch immediately to next key instead of retrying models
          if ((isQuotaOrRateLimit || isAuthError) && orderedKeys.length > 1) {
            console.warn(`Key #${kIdx + 1} failed (${isAuthError ? 'Auth error' : 'Quota/Rate limit'}). Switching to next key in pool...`);
            lastError = err;
            break; // break to next API key
          }

          console.warn(`Model ${model} failed, switching to fallback candidate:`, errMessage.slice(0, 180));
          lastError = err;
          break;
        }
      }
    }
  }

  // AUTOMATIC SILENT RESCUE FALLBACK TO GROQ (only when Groq was NOT already tried as primary)
  if (groqKey && !useGroqPrimary) {
    try {
      console.warn(
        `[Dual-Engine Fallback] Gemini failed or timed out (${lastError?.message?.slice(0, 120) || 'All models exhausted'}). Automatically activating Groq fallback...`
      );
      return await callGroqText(contents, options);
    } catch (groqErr: any) {
      attemptErrors.push(`groq: ${(groqErr?.message || String(groqErr)).slice(0, 120)}`);
      console.error('[Dual-Engine Fallback] Groq fallback also failed:', groqErr?.message);
    }
  }

  const finalError = lastError || new Error('فشلت جميع نماذج ومفاتيح الذكاء الاصطناعي المتاحة (Gemini & Groq).');
  if (attemptErrors.length > 0 && !String(finalError.message || '').includes(' | ')) {
    finalError.attemptErrors = attemptErrors;
  }
  throw finalError;
}

export function formatApiError(error: any): { status: number; message: string } {
  const rawMessage = error?.message || String(error);
  const customStatus = error?.statusCode;
  if (customStatus) {
    return { status: customStatus, message: rawMessage };
  }

  if (
    rawMessage.includes('Timeout') ||
    rawMessage.includes('timed out') ||
    rawMessage.includes('504') ||
    error?.name === 'TimeoutError'
  ) {
    return {
      status: 504,
      message: 'استغرق توليد المحتوى وقتاً أطول من المتوقع، تم تحسين سرعة المعالجة الاحتياطية. يرجى إعادة المحاولة الآن.',
    };
  }

  if (
    rawMessage.includes('API key not valid') ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('401') ||
    rawMessage.includes('Unauthorized') ||
    rawMessage.includes('غير مهيأ') ||
    rawMessage.includes('ACCOUNT_STATE_INVALID')
  ) {
    return {
      status: 401,
      message: 'مفتاح الذكاء الاصطناعي (GEMINI_API_KEY أو GROQ_API_KEY) غير صالح أو تم إلغاؤه. يرجى التحقق من المفاتيح في إعدادات البيئة.',
    };
  }

  if (
    rawMessage.includes('503') ||
    rawMessage.includes('UNAVAILABLE') ||
    rawMessage.includes('high demand')
  ) {
    return {
      status: 503,
      message: 'خدمة الذكاء الاصطناعي تشهد ضغطاً مؤقتاً، يرجى إعادة المحاولة بعد لحظات.',
    };
  }

  if (
    rawMessage.includes('413') ||
    /payload too large|request entity too large|request too large/i.test(rawMessage)
  ) {
    return {
      status: 413,
      message: 'حجم الملف المرفق كبير جداً، يُرجى إرفاق الصفحات الأساسية أو لصق نص الدرس المطلوب لضمان سرعة التوليد.',
    };
  }

  if (rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'تم تجاوز الحد المسموح به من الطلبات مؤقتاً، يرجى الانتظار دقيقة واحدة.',
    };
  }

  return {
    status: 500,
    message: rawMessage || 'حدث خطأ أثناء معالجة الطلب، يرجى المحاولة مرة أخرى.',
  };
}

export function extractHtml(text: string): string {
  let cleaned = stripModelThinkTags(text || '');
  cleaned = cleaned.replace(/^```html\s*/i, '');
  cleaned = cleaned.replace(/^```xml\s*/i, '');
  cleaned = cleaned.replace(/^```\s*/i, '');
  cleaned = cleaned.replace(/```$/i, '');
  cleaned = cleaned.trim();

  // Strip full-document wrappers and embedded <head>/<style>/<script> blocks so raw CSS never leaks into the editor
  cleaned = cleaned.replace(/<!DOCTYPE[^>]*>/gi, '');
  cleaned = cleaned.replace(/<head[\s\S]*?<\/head>/gi, '');
  cleaned = cleaned.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  cleaned = cleaned.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
  cleaned = cleaned.replace(/<\/?(?:html|body)[^>]*>/gi, '');
  cleaned = cleaned.trim();

  // Strip conversational chat preambles (both raw text and inside <p>...</p>)
  cleaned = cleaned.replace(
    /^(?:<p[^>]*>)?\s*(?:بصفتي|يسرني|أهلاً|مرحباً|إليك|أقدم لك|بالتأكيد|عزيزي المعلم|مرحباً بك)[\s\S]*?(?:<\/p>|---|###|(?=<h[1-6]|<table|<div))/i,
    ''
  );

  return cleaned.trim();
}

function normalizeMcqCompareText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip Arabic diacritics & tatweel
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/^[\s\[\]«»"'\(\)\-–:.،؛؟!?]+|[\s\[\]«»"'\(\)\-–:.،؛؟!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

/**
 * Deterministic verifier that ensures every Answer Key letter (أ/ب/ج/د or A/B/C/D)
 * matches the actual column of the cited answer text inside the 6-column MCQ HTML table.
 */
function alignMcqTableAndAnswerKey(html: string, isAr: boolean): string {
  try {
    const tableMatch = html.match(/<table[\s\S]*?<\/table>/i);
    if (!tableMatch) return html;

    const optionMap = new Map<number, string[]>();
    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRegex.exec(tableMatch[0])) !== null) {
      const cells: string[] = [];
      const tdRegex = /<td[^>]*>([\s\S]*?)<\/td>/gi;
      let tdMatch: RegExpExecArray | null;
      while ((tdMatch = tdRegex.exec(rowMatch[1])) !== null) {
        cells.push(tdMatch[1]);
      }
      if (cells.length >= 6) {
        const numText = cells[0].replace(/<[^>]+>/g, '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).trim();
        const qNum = parseInt(numText, 10);
        if (!Number.isNaN(qNum) && qNum > 0) {
          optionMap.set(qNum, [
            normalizeMcqCompareText(cells[2]),
            normalizeMcqCompareText(cells[3]),
            normalizeMcqCompareText(cells[4]),
            normalizeMcqCompareText(cells[5]),
          ]);
        }
      }
    }

    if (optionMap.size === 0) return html;

    const letters = isAr ? ['أ', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
    const tableEndIdx = (tableMatch.index || 0) + tableMatch[0].length;
    const beforeAndTable = html.slice(0, tableEndIdx);
    const afterTable = html.slice(tableEndIdx);

    const fixedAfter = afterTable.replace(
      /(<li[^>]*>\s*(?:<strong[^>]*>)?\s*)(\d+|[٠-٩]+)(\s*[-–:.]\s*\(\s*)([أابجدهA-Da-d])(\s*\)\s*)([^:<]+)(:?)/g,
      (full, prefix, numStr, sep1, letter, sep2, answerLabel, colon) => {
        const qNum = parseInt(
          String(numStr).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))),
          10
        );
        const opts = optionMap.get(qNum);
        if (!opts) return full;

        const normCited = normalizeMcqCompareText(answerLabel);
        if (!normCited) return full;

        let matchedIdx = opts.findIndex((opt) => opt && opt === normCited);
        if (matchedIdx === -1) {
          const partialMatches = opts
            .map((opt, idx) => ({ opt, idx }))
            .filter(({ opt }) => opt && (opt.includes(normCited) || normCited.includes(opt)));
          if (partialMatches.length === 1) {
            matchedIdx = partialMatches[0].idx;
          }
        }

        if (matchedIdx >= 0 && matchedIdx < 4) {
          const correctLetter = letters[matchedIdx];
          return `${prefix}${numStr}${sep1}${correctLetter}${sep2}${answerLabel}${colon}`;
        }
        return full;
      }
    );

    return beforeAndTable + fixedAfter;
  } catch {
    return html;
  }
}

function isNonNativeSubject(subject?: string): boolean {
  if (!subject) return false;
  const s = subject.toLowerCase();
  return (
    s.includes('nonnative') ||
    s.includes('non-native') ||
    s.includes('غير الناطقين') ||
    s.includes('afl') ||
    s.includes('foreign')
  );
}

type GradeAgeBand = 'kg' | 'lower-primary' | 'upper-primary' | 'middle' | 'high' | 'general';

function getGradeAgeBand(grade?: string): GradeAgeBand {
  if (!grade) return 'general';
  const g = grade.toLowerCase();
  if (g.includes('روضة') || g.includes('تمهيدي') || g.includes('kindergarten') || /\bkg\b/.test(g)) {
    return 'kg';
  }
  if (
    g.includes('الأول') || g.includes('الاول') ||
    g.includes('الثاني') && !g.includes('الثاني عشر') ||
    g.includes('الثالث') ||
    /\bgrade\s*[123]\b/.test(g)
  ) {
    // Disambiguate "الأول الإعدادي / الأول الثانوي" if typed manually
    if (g.includes('ثانوي')) return 'high';
    if (g.includes('إعدادي') || g.includes('اعدادي') || g.includes('متوسط')) return 'middle';
    return 'lower-primary';
  }
  if (
    g.includes('الرابع') || g.includes('الخامس') || g.includes('السادس') ||
    /\bgrade\s*[456]\b/.test(g)
  ) {
    return 'upper-primary';
  }
  if (
    g.includes('السابع') || g.includes('الثامن') || g.includes('التاسع') ||
    g.includes('إعدادي') || g.includes('اعدادي') || g.includes('متوسط') ||
    /\bgrade\s*[789]\b/.test(g)
  ) {
    return 'middle';
  }
  if (
    g.includes('العاشر') || g.includes('الحادي عشر') || g.includes('الثاني عشر') ||
    g.includes('ثانوي') || /\bgrade\s*(10|11|12)\b/.test(g)
  ) {
    return 'high';
  }
  return 'general';
}

function buildGradeCalibrationDirective(grade?: string, isAr: boolean = true): string {
  const band = getGradeAgeBand(grade);
  const gradeLabel = grade || (isAr ? 'المرحلة المحددة' : 'the target grade');

  if (!isAr) {
    const mapEn: Record<GradeAgeBand, string> = {
      kg: `Age & Grade Calibration (${gradeLabel}, Ages 4-6): Use very short, concrete, familiar everyday sentences (3-5 words), visual/tactile concepts, foundational phonics/vocabulary, and zero abstract grammatical jargon.`,
      'lower-primary': `Age & Grade Calibration (${gradeLabel}, Ages 6-9): Use clear, short sentences (5-8 words), familiar child-friendly contexts, basic foundational skills, and avoid complex multi-clause analysis or advanced terminology.`,
      'upper-primary': `Age & Grade Calibration (${gradeLabel}, Ages 9-12): Use well-structured, engaging grade-level sentences (7-12 words), age-appropriate analytical concepts, and avoid high-school-level abstraction.`,
      middle: `Age & Grade Calibration (${gradeLabel}, Ages 12-15): Use coherent multi-paragraph contexts, intermediate analytical and reasoning rigor, and curriculum-accurate terminology for middle school.`,
      high: `Age & Grade Calibration (${gradeLabel}, Ages 15-18): Use rigorous academic/literary texts, critical synthesis, advanced domain terminology, and university-prep analytical depth.`,
      general: `Age & Grade Calibration (${gradeLabel}): Strictly match vocabulary, sentence complexity, cognitive depth, and curriculum scope to ${gradeLabel}.`,
    };
    return `\n\n${mapEn[band]}`;
  }

  const mapAr: Record<GradeAgeBand, string> = {
    kg: `معايرة المرحلة العمرية (${gradeLabel} — 4 إلى 6 سنوات): جمل قصيرة جداً ومألوفة (2-4 كلمات)، ومفاهيم ملموسة، وممنوع تماماً المصطلحات النحوية المجردة.`,
    'lower-primary': `معايرة المرحلة العمرية (${gradeLabel} — الصفوف الأولية 6-9 سنوات): جمل قصيرة وسلسة (4-7 كلمات) من عالم الطفل وبمستوى الصفوف الأولية فقط. ممنوع إدخال أبواب نحوية متقدمة لا تناسب هذا العمر.`,
    'upper-primary': `معايرة المرحلة العمرية (${gradeLabel} — الابتدائية العليا 9-12 سنة): جمل واضحة متوسطة الطول (6-12 كلمة) بمفردات وتراكيب تناسب الصفوف العليا الابتدائية، وممنوع القواعد الإعدادية أو الثانوية المعقدة.`,
    middle: `معايرة المرحلة العمرية (${gradeLabel} — الإعدادية/المتوسطة 12-15 سنة): نصوص وجمل مترابطة متوسطة العمق تناسب طلاب المرحلة المتوسطة/الإعدادية.`,
    high: `معايرة المرحلة العمرية (${gradeLabel} — الثانوية 15-18 سنة): نصوص أدبية وفكرية رصينة وتحليل نحوي وبلاغي عميق يناسب المرحلة الثانوية.`,
    general: `معايرة المرحلة العمرية (${gradeLabel}): اضبط طول الجمل ومستوى المفردات والقواعد لتطابق عمر طلاب (${gradeLabel}) بدقة.`,
  };

  return `\n\n${mapAr[band]}`;
}

type SubjectDomain = 'arabic' | 'quran' | 'islamic' | 'math' | 'science' | 'english' | 'social' | 'general';

function detectSubjectDomain(subject?: string): SubjectDomain {
  const s = String(subject || '').toLowerCase();
  if (!s) return 'general';
  if (s.includes('عربي') || s.includes('arabic')) return 'arabic';
  if (s.includes('قرآن') || s.includes('قران') || s.includes('quran')) return 'quran';
  if (s.includes('إسلامي') || s.includes('اسلامي') || s.includes('islamic') || s.includes('دين')) return 'islamic';
  if (s.includes('رياضيات') || s.includes('math') || s.includes('جبر') || s.includes('هندسة')) return 'math';
  if (s.includes('علوم') || s.includes('science') || s.includes('فيزياء') || s.includes('كيمياء') || s.includes('أحياء') || s.includes('physics') || s.includes('chemistry') || s.includes('biology')) return 'science';
  if (s.includes('إنجليز') || s.includes('انجليز') || s.includes('english')) return 'english';
  if (s.includes('اجتماعي') || s.includes('تاريخ') || s.includes('جغرافيا') || s.includes('social') || s.includes('history') || s.includes('geography')) return 'social';
  return 'general';
}

function buildDomainExpertPersona(subject?: string, isAr: boolean = true): string {
  const domain = detectSubjectDomain(subject);
  if (!isAr) {
    const mapEn: Record<SubjectDomain, string> = {
      arabic: 'an expert Arabic Language (native & AFL) curriculum designer and assessment specialist',
      quran: 'an expert Quranic Studies and Tajweed curriculum designer and assessment specialist',
      islamic: 'an expert Islamic Studies curriculum designer and pedagogical specialist',
      math: 'an expert Mathematics curriculum designer and assessment specialist with strict numerical and algebraic precision',
      science: 'an expert Science curriculum designer and STEM inquiry assessment specialist',
      english: 'an expert English Language Arts (ELA/ESL) curriculum designer and assessment specialist',
      social: 'an expert Social Studies, History, and Geography curriculum designer and assessment specialist',
      general: 'an expert K-12 curriculum developer and pedagogical assessment specialist',
    };
    return mapEn[domain];
  }

  const mapAr: Record<SubjectDomain, string> = {
    arabic: 'خبير أكاديمي متخصص في اللغة العربية والنحو والصرف والبلاغة وبناء المناهج والاختبارات التربوية',
    quran: 'خبير أكاديمي متخصص في علوم القرآن الكريم وأحكام التجويد وبناء المناهج والاختبارات التربوية',
    islamic: 'خبير أكاديمي متخصص في التربية الإسلامية والعلوم الشرعية وبناء المناهج والاختبارات التربوية',
    math: 'خبير أكاديمي متخصص في الرياضيات والقياس والتقويم وبناء المسائل والاختبارات بدقة حسابية ومنطقية تامة',
    science: 'خبير أكاديمي متخصص في العلوم الطبيعية والاستقصاء العلمي وبناء الدروس والاختبارات بدقة علمية تامة',
    english: 'خبير أكاديمي متخصص في مناهج اللغة الإنجليزية وتقييم الكفايات اللغوية',
    social: 'خبير أكاديمي متخصص في الدراسات الاجتماعية والتاريخ والجغرافيا وبناء المناهج والاختبارات',
    general: 'خبير أكاديمي متخصص في تصميم المناهج وبناء الخطط الدراسية والاختبارات التربوية المعيارية',
  };
  return mapAr[domain];
}

function stripBase64ImagesForAi(html: string): { sanitized: string; placeholders: Map<string, string> } {
  const placeholders = new Map<string, string>();
  let idx = 0;
  const sanitized = String(html || '').replace(/src=(["'])(data:image\/[^"']+)\1/gi, (_full, quote, dataUri) => {
    const token = `__AI_IMG_DATA_${idx++}__`;
    placeholders.set(token, dataUri);
    return `src=${quote}${token}${quote}`;
  });
  return { sanitized, placeholders };
}

function restoreBase64Images(html: string, placeholders: Map<string, string>): string {
  let restored = String(html || '');
  placeholders.forEach((dataUri, token) => {
    restored = restored.split(token).join(dataUri);
  });
  return restored;
}

function extractPlainLessonText(html: string): string {
  return String(html || '')
    .replace(/src=(["'])data:image\/[^"']+\1/gi, 'src=""')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildArabicLinguistVerificationProtocol(settings: any, isAssessment: boolean = true): string {
  const topicTitle = String(settings?.lessonTitle || '').trim();
  const topicBundle = [
    settings?.lessonTitle,
    settings?.teacherPrompt,
    settings?.customStandards,
    settings?.sourceText,
  ]
    .filter(Boolean)
    .join(' ');
  const isAdverbLesson = /ظرف|الظرف|ظروف|المفعول\s+فيه/.test(topicBundle);
  const isFiveNounsLesson = /الأسماء\s+الخمسة|الاسماء\s+الخمسة|أسماء\s+خمسة/.test(topicBundle);

  const adverbSpecialRule = isAdverbLesson
    ? `
- قاعدة خاصة بدرس الظروف فقط: فرّق بدقة بين الظرف المنصوب بتقدير «في» بلا حرف جر ظاهر (زمان مثل: صباحاً، مساءً، ليلاً، غداً، أمسِ، قبلَ، بعدَ؛ ومكان مبهم مثل: أمامَ، خلفَ، فوقَ، تحتَ، بينَ، عندَ، حولَ) وبين الجار والمجرور (مثل: «في الصباحِ»، «في الحديقةِ»، «على الطاولةِ») أو اسم المكان المختص/المفعول به (مثل: «زارَ الطالبُ متحفاً»). ممنوع منعاً باتاً عدّ الجار والمجرور ظرفاً!`
    : '';

  const fiveNounsSpecialRule = isFiveNounsLesson
    ? `
- قاعدة خاصة بدرس الأسماء الخمسة فقط: الأسماء الخمسة في النحو العربي هي حصراً: (أب، أخ، حم، فو، ذو). ولا تُعرب بالحروف (الواو رفعاً، والألف نصباً، والياء جراً) إلا بتحقق جميع شروطها: أن تكون مفردة، مكبّرة، مضافة لغير ياء المتكلم، وأن تكون «فو» خالية من الميم، و«ذو» بمعنى صاحب ومضافة لاسم ظاهر. عند السؤال عن مثال مستوفٍ لشروط الأسماء الخمسة، استخدم دائماً أمثلة مضافة صريحة مثل (أبوكَ، أخاكَ، حميكَ، فوكَ، ذو علمٍ) ولا تضع كلمة مجردة من الإضافة مثل «أبٌ» كإجابة مستوفية للشروط!`
    : '';

  return `

بروتوكول خبير اللغة العربية والتدقيق النحوي (إلزامي 100%):
1. الالتزام الحصري الصارم بموضوع الدرس المطلوب:
   - الموضوع المطلوب حصراً هو: ${topicTitle ? `«${topicTitle}»` : 'الموضوع المحدد في توجيهات المعلم أو الملفات المرفقة'}.
   - يجب أن تتركز جميع الأسئلة والأمثلة والشرح حصراً على هذا الموضوع المطلوب فقط، ويُحظر تماماً الانحراف إلى أي درس أو باب نحوي آخر لم يطلبه المعلم!
2. التدقيق النحوي واللغوي الكامل لكل جملة قبل اعتمادها:
   - تحقق نحوياً من صحة كل جملة وشاهد وخيار: تأكد من تحقق جميع شروط القاعدة النحوية المطلوبة في الإجابة الصحيحة، وتأكد أن المشتتات الثلاثة الأخرى خاطئة يقيناً بلا لبس، وتحقق من مطابقة الفعل للفاعل تذكيراً وتأنيثاً (مثل: «سافرتِ العائلةُ» لا «سافرَ العائلةُ»)، وتوافق زمن الفعل مع دلالة الجملة، وسلامة الصيغ («أيُّ الجمل التالية» لا «أيُّ جملةٍ التالية»).${adverbSpecialRule}${fiveNounsSpecialRule}
   - لا تُشكّل كل حرف في النص؛ اكتب بعربية فصيحة واضحة وضع الحركات الإعرابية فقط على أواخر الكلمات المطلوبة والشواهد النحوية.${
     isAssessment
       ? `
3. معايير صياغة أسئلة اللغة العربية:
   - كل سؤال يجب أن يكون كامل الصيغة وينتهي بعلامة استفهام (؟) أو طلب واضح، وجمله طبيعية منطقية المعنى ومناسبة تماماً لعمر طلاب (${settings?.grade || 'الصف المختار'}).
   - يُمنع منعاً باتاً تكرار السؤال نفسه أو إعادة استخدام الجملة نفسها مرتين في الاختبار الواحد؛ يجب أن يكون كل سؤال فريداً ويقيس جانباً مختلفاً من القاعدة (التعرف، الإعراب، الشروط، إكمال الفراغ، تصويب الخطأ، التمييز).
   - إذا سألت عن إعراب أو استخراج أو نوع كلمة داخل جملة فاذكر الكلمة صراحة داخل الجملة ولا تترك مكانها فراغاً (استخدم الفراغ "......" فقط في أسئلة «أكمل الفراغ»).
   - في أسئلة الاستخراج من جملة، اجعل الخيارات الأربعة (أ، ب، ج، د) من كلمات نفس الجملة، ونوّع أنماط الأسئلة، ووزّع الإجابات الصحيحة بتوازن بين (أ، ب، ج، د) ومطابقة تماماً لنموذج الإجابة والتعليل.`
       : ''
   }`;
}

function buildSubjectGuidance(settings: any, outputType: string = ''): string {
  const isAr = settings.contentLanguage === 'ar';
  const nonNative = isNonNativeSubject(settings.subject);
  const domain = detectSubjectDomain(settings.subject);
  const isAssessment = ['quiz', 'qti-exam', 'standardized-test', 'worksheet'].includes(outputType);
  const includeArabicLinguistProtocol = isAr && domain === 'arabic';
  const gradeCalibration = buildGradeCalibrationDirective(settings.grade, isAr);

  let domainRules = '';
  if (isAr) {
    if (domain === 'math') {
      domainRules = `\n- قواعد تخصصية للرياضيات: تحقّق من صحة كل عملية حسابية ومعادلة ونتيجة قبل كتابتها، وتأكد أن الإجابة الصحيحة واحدة فقط ومطابقة للحل الرياضي الخطوة بخطوة.`;
    } else if (domain === 'science') {
      domainRules = `\n- قواعد تخصصية للعلوم: التزم بالدقة العلمية التامة والمصطلحات المنهجية السليمة والربط بالتجارب والملاحظة الواقعية المناسبة للمرحلة.`;
    } else if (domain === 'quran' || domain === 'islamic') {
      domainRules = `\n- قواعد تخصصية للقرآن والتربية الإسلامية: التزم بصحة الآيات والأحاديث والأحكام الشرعية والتجويدية بدقة تامة دون اختلاق نصوص غير موثقة.`;
    } else if (domain === 'social') {
      domainRules = `\n- قواعد تخصصية للدراسات الاجتماعية: التزم بدقة التواريخ والحقائق الجغرافية والتاريخية والمفاهيم الوطنية والمدنية.`;
    } else if (domain !== 'arabic') {
      domainRules = `\n- التزم بالدقة العلمية والتربوية الصارمة لمادة (${settings.subject || 'المادة المختارة'}) وبموضوع الدرس المطلوب حصراً.`;
    }
  } else {
    if (domain === 'math') {
      domainRules = `\n- Mathematics Rigor: Double-check every calculation, unit, formula, and final numeric answer so there is strictly one unambiguous correct answer.`;
    } else if (domain === 'science') {
      domainRules = `\n- Science Rigor: Ensure complete scientific accuracy, authentic lab/phenomenon connections, and grade-level terminology.`;
    }
  }

  if (nonNative) {
    const base = isAr
      ? `\n\nتوجيهات خاصة: المادة لغير الناطقين بالعربية (AFL). بسّط التراكيب والمفردات، وأضف دعماً بصرياً ومفردات مساعدة مناسبة لمتعلمي اللغة الثانية.${domainRules}`
      : `\n\nSpecial guidance: This subject is designed for non-native speakers (AFL / Second Language Learners). Simplify language structures, include visual supports and bilingual glossaries, and calibrate difficulty accordingly.${domainRules}`;
    return `${base}${gradeCalibration}${includeArabicLinguistProtocol ? buildArabicLinguistVerificationProtocol(settings, isAssessment) : ''}`;
  }

  const base = isAr
    ? `\n\nتوجيهات التخصص: التزم التزاماً تاماً بطبيعة مادة (${settings.subject || 'المادة المحددة'})، وبالدقة العلمية والتربوية، وملاءمة المرحلة العمرية.${domainRules}`
    : `\n\nSubject Guidance: Strictly adhere to the domain conventions of (${settings.subject || 'the selected subject'}), academic accuracy, and age-appropriate rigor.${domainRules}`;

  return `${base}${gradeCalibration}${includeArabicLinguistProtocol ? buildArabicLinguistVerificationProtocol(settings, isAssessment) : ''}`;
}

function getTermLabel(term?: string, isAr: boolean = true): string {
  if (!term) return '';
  if (isAr) {
    if (term === 'term-1') return 'الفصل الدراسي الأول';
    if (term === 'term-2') return 'الفصل الدراسي الثاني';
    if (term === 'term-3') return 'الفصل الدراسي الثالث';
    return term;
  }
  if (term === 'term-1') return 'Term 1 / Semester 1';
  if (term === 'term-2') return 'Term 2 / Semester 2';
  if (term === 'term-3') return 'Term 3';
  return term;
}

function getLmsXmlSchemaDirective(lmsTarget?: string, isAr: boolean = true): string {
  const isSahlah = lmsTarget === 'sahlah_cypher';
  if (isSahlah) {
    return isAr
      ? `\nتنبيه هام لإصدار QTI لأكاديمية سهلة (QTI v1.2 ZIP - CYPHER LMS):
يجب أن يتضمن كل عنصر سؤال <item> نص السؤال كاملاً داخل وسم <mattext texttype="text/html"><![CDATA[<p>نص السؤال كاملاً هنا</p>]]></mattext> دون تركه فارغاً، وفق معيار IMS QTI v1.2.`
      : `\nQTI Schema Directive for Sahlah Academy (QTI v1.2): Use IMS QTI v1.2 <questestinterop> with <assessment>, <section>, and <item> format. Every <item> MUST contain the full question text inside <mattext texttype="text/html"><![CDATA[<p>Question text...</p>]]></mattext>. Never leave mattext empty!`;
  }

  return isAr
    ? `\nتنبيه إصدار QTI لمدرسة الفرقان العالمية (QTI v2.1 ZIP):
يجب أن يكون كود XML متوافقاً مع معيار IMS QTI v2.1 القياسي باستخدام <assessmentItem> و<responseDeclaration> و<itemBody> و<choiceInteraction>.`
    : `\nQTI Schema Directive for Al-Furqan International School (QTI v2.1): Use IMS QTI v2.1 XML items with <assessmentItem>, <responseDeclaration>, <itemBody>, and <choiceInteraction>.`;
}

function buildStandardizedPrompt(settings: any, isAr: boolean, ctx: string): string {
  const fw = settings.standardFramework || 'abt';
  const sourceText = settings.sourceText?.trim();
  const isAllMcq = settings.questionFormat === 'all-mcq';
  const targetCount = Math.min(50, Math.max(5, Number(settings.questionCount) || 12));
  const termLabel = getTermLabel(settings.term, isAr);
  const domain = detectSubjectDomain(settings.subject);

  let sourceDirective = '';
  if (sourceText) {
    sourceDirective = isAr
      ? `\n\nالمادة العلمية / النص المصدري الإلزامي للاختبار:\n"""\n${sourceText.slice(0, 28000)}\n"""\nقاعدة صارمة: يجب أن تكون جميع أسئلة الاختبار مستخرجة حصراً من هذا النص المرفق أعلاه.`
      : `\n\nMandatory Source Text / Material:\n"""\n${sourceText.slice(0, 28000)}\n"""\nStrict rule: All assessment questions must be derived directly from this provided text.`;
  } else {
    sourceDirective = isAr
      ? `\n\nملاحظة المصدر: إذا لم تُرفق ملفات مصدرية في نهاية الطلب، فأنشئ نص انطلاق أو سياقاً علمياً/قرائياً أصيلاً ومناسباً لموضوع الدرس (${settings.lessonTitle || settings.subject || 'الموضوع المحدد'}) وللصف (${settings.grade || 'الصف المختار'}) ثم ابنِ الأسئلة عليه.`
      : `\n\nSource note: If no attached files are provided below, generate an authentic, grade-appropriate stimulus passage/context strictly aligned with (${settings.lessonTitle || settings.subject || 'the requested topic'}) for (${settings.grade || 'the selected grade'}) and base the assessment upon it.`;
  }

  const formatDirectiveAr = isAllMcq
    ? `\nتوجيه إلزامي لصيغة الأسئلة: طلب المعلم صراحةً نمط "اختيار من متعدد فقط (All MCQ)". يجب أن تكون جميع الأسئلة بلا استثناء (${targetCount} سؤالاً بالضبط) من نوع الاختيار من متعدد بأربعة بدائل (أ، ب، ج، د) داخل جدول HTML من 6 أعمدة (رقم السؤال | السؤال والمعيار المقاس | أ | ب | ج | د)، مع نموذج إجابة واضح. لا تضع أسئلة مقالية في هذا النمط (ما لم يطلب المعلم خلاف ذلك في توجيهاته الخاصة).`
    : `\nتوجيه إلزامي لصيغة الأسئلة: طلب المعلم النمط "المتنوع الشامل (Mixed)" بإجمالي ${targetCount} سؤالاً موزعة بتوازن بين: أسئلة اختيار من متعدد (4 خيارات)، أسئلة صواب وخطأ أو استيعاب قصيرة، وأسئلة تحليلية/مقالية أو تطبيقية مع سلم تقدير لفظي (Rubric).`;

  const formatDirectiveEn = isAllMcq
    ? `\nMandatory Question Format: The teacher explicitly requested "Multiple Choice Only (All MCQ)". Generate strictly ${targetCount} multiple-choice items (4 options: A, B, C, D) in a clean 6-column HTML table (Q# | Question & Standard Tag | A | B | C | D) with a matching Answer Key. Do not include essay questions unless explicitly requested in teacher instructions.`
    : `\nMandatory Question Format: The teacher requested "Comprehensive Mixed Format" totaling ${targetCount} questions balanced across: 4-option MCQs, short analytical/comprehension items, and an applied/written prompt with an analytical rubric.`;

  const teacherOverrideFooterAr = settings.teacherPrompt?.trim()
    ? `\n\nتأكيد أولوية توجيهات المعلم: التزم حرفياً بجميع توجيهات المعلم الخاصة الواردة أعلاه (بما في ذلك أي تخصيص لعدد الأسئلة أو نوعها أو موضوعها) وقدّمها على أي قاعدة افتراضية.`
    : '';
  const teacherOverrideFooterEn = settings.teacherPrompt?.trim()
    ? `\n\nTeacher Priority Confirmation: Strictly follow every custom instruction written by the teacher above (including any override to question count, format, or topic focus) over any default template rule.`
    : '';

  if (isAr) {
    let frameworkDetails = '';
    if (fw === 'diagnostic_gap' || fw === 'diagnostic') {
      frameworkDetails = `الإطار المعتمد: الاختبار التشخيصي ومصفوفة رصد الفجوات (Diagnostic & Learning Gap Analysis).
الهدف التربوي: قياس جاهزية الطالب للصف الحالي عبر اختبار المهارات القبلية التراكمية (Prerequisite Skills) لكشف الفاقد التعليمي.
عناصر الإطار:
- أسئلة تشخيصية معايرة مع مشتتات مبنية على أخطاء مفاهيمية شائعة.
- جدول مصفوفة تشخيص الفجوات (Diagnostic Gap Matrix): رقم السؤال | المهارة القبلية | سبب الخطأ المتوقع | نوع الفجوة | مستوى التمكن (متقن / يحتاج دعم / حرج).
- الخطة العلاجية والتدخلات التدريسية المباشرة للمعلم.`;
    } else if (fw === 'map_growth') {
      frameworkDetails = `الإطار المعتمد: مقاييس التقدم الدولية (MAP Growth / RIT Benchmarks).
الهدف التربوي: اختبار متدرج الصعوبة معاير وفق نطاقات RIT Score Bands (من التأسيسي إلى المتقدم).
عناصر الإطار:
- تصنيف كل سؤال حسب نطاق RIT المستهدف ومؤشر النمو.
- مصفوفة نطاقات RIT: دون المستوى | قريب من المستوى | في المستوى | متفوق.
- خطة تفريد التعلم والتمايز بناءً على نتائج MAP Growth.`;
    } else if (fw === 'ib_criteria' || fw === 'ib') {
      frameworkDetails = `الإطار المعتمد: معايير تقييم البكالوريا الدولية (IB Assessment Criteria A, B, C, D).
الهدف التربوي: قياس الكفايات التحليلية والتنظيمية والإنتاجية واللغوية وفق سلالم IB (من 1 إلى 8 درجات):
- المعيار A: التحليل والمعرفة | المعيار B: التنظيم والاستقصاء | المعيار C: إنتاج المحتوى ومعالجة البيانات | المعيار D: استخدام اللغة والتفكير الناقد.
- تصنيف الأسئلة صراحة تحت كل معيار مع سلم تقدير تحليلي (IB Analytical Rubric 1-8).`;
    } else if (fw === 'cambridge_igcse') {
      frameworkDetails = `الإطار المعتمد: معايير كامبريدج وإدكسل الدولية (Cambridge IGCSE & Checkpoint Mark Scheme).
أهداف التقييم: AO1 (المعرفة والفهم الصريح)، AO2 (التحليل والتفسير والتطبيق)، AO3 (التقييم والاستنتاج والنقد).
- جدول مواصفات كامبريدج (Mark Scheme Grid) يحدد الدرجات ومعايير قبول الإجابات.`;
    } else if (fw === 'us_common_core') {
      frameworkDetails = `الإطار المعتمد: المعايير الأمريكية المشتركة (US Common Core / CCSS Standards) ومستويات عمق المعرفة (Webb's DOK 1-4).
- تصنيف كل سؤال وفق كود المعيار الدقيق (CCSS Strand Code) ومستوى DOK.
- مصفوفة توافق المعايير (CCSS Standards Crosswalk Matrix).`;
    } else if (fw === 'cefr_languages' || fw === 'cefr') {
      frameworkDetails = `الإطار المعتمد: الإطار الأوروبي المرجعي للغات (CEFR Framework A1 - C2).
- قياس الكفايات اللغوية التواصلية (المستوى التأسيسي A1/A2، المستقل B1/B2، المتقن C1/C2).
- جدول تصنيف الكفايات المعجمية والنحوية والاستيعابية.`;
    } else if (fw === 'pirls_pisa') {
      frameworkDetails = `الإطار المعتمد: المعايير الدولية للقراءة والعلوم (PIRLS / PISA Aligned Literacy).
- قياس الاسترجاع الصريح، الاستدلال المباشر، تفسير ودمج الأفكار، وفحص وتقييم المحتوى في سياقات واقعية.
- مصفوفة مؤشرات PISA/PIRLS الدولية.`;
    } else if (fw === 'bloom') {
      frameworkDetails = `الإطار المعتمد: هرم بلوم المعرفي المعدّل (Revised Bloom's Taxonomy).
- توزيع متدرج للأسئلة عبر المستويات الستة: التذكر، الفهم، التطبيق، التحليل، التقويم، والابتكار.
- جدول مواصفات هرم بلوم يربط كل سؤال بمستواه المعرفي ومؤشر الأداء.`;
    } else if (fw === 'abt') {
      const isArabicA = settings.abtTrack !== 'arabic-b';
      frameworkDetails = `الإطار المعتمد: اختبار القياس المعياري للغة العربية (ABT - Arabic Benchmark Test) - مسار: ${
        isArabicA ? 'Arabic A (للناطقين باللغة العربية)' : 'Arabic B (لغير الناطقين بها)'
      }.
أقسام الاختبار: فهم المقروء، قواعد اللغة والتراكيب، التطبيق الأسلوبي/البلاغي، مصفوفة نواتج التعلم، وسلم التقدير.`;
    } else {
      frameworkDetails = `الإطار المعتمد: معايير خاصة حددها المعلم:
"""\n${settings.customStandards || 'نواتج التعلم المعيارية للمنهج'}\n"""`;
    }

    const subCriteriaText =
      Array.isArray(settings.selectedSubCriteria) && settings.selectedSubCriteria.length > 0
        ? `\nالمعايير والمؤشرات الفرعية المختارة من المعلم (إلزامي تغطيتها في الأسئلة):\n${settings.selectedSubCriteria.map((c: string) => `- ${c}`).join('\n')}`
        : '';

    const teacherCustomStandardsText = settings.customStandards?.trim()
      ? `\nمعايير إضافية كتبها المعلم (إلزامي تضمينها):\n"""\n${settings.customStandards.trim()}\n"""`
      : '';

    return `${ctx}${sourceDirective}${formatDirectiveAr}
المطلوب: توليد "اختبار معياري / تشخيصي متكامل" يحتوي على ${targetCount} سؤالاً حول موضوع «${settings.lessonTitle || 'المحتوى المحدد'}»${termLabel ? ` (${termLabel})` : ''} في مادة (${settings.subject || 'المادة المحددة'}) للصف (${settings.grade || 'الصف المختار'}) بصيغة HTML احترافي جاهز للعرض والطباعة.
قاعدة الالتزام بالموضوع والدقة: يجب أن تدور جميع الأسئلة حصراً حول الموضوع المطلوب والمادة المحددة${domain === 'arabic' ? ' مع ضبط أواخر الكلمات والشواهد النحوية بدقة' : ' بدقة علمية وتربوية تامة'}.
تفاصيل الإطار المعياري المستهدف:
${frameworkDetails}
${subCriteriaText}
${teacherCustomStandardsText}

الهيكل الإلزامي للمخرج (HTML Structure):
1. ترويسة الاختبار المعياري (Assessment Header): بيانات المادة، الصف، ${termLabel ? `الفصل الدراسي (${termLabel})، ` : ''}نوع الإطار المعياري، عدد الأسئلة (${targetCount})، زمن الاختبار، والدرجة الكلية.
2. نص الانطلاق / السياق العلمي (Stimulus Text): في إطار بصري مميز مناسب للمادة والموضوع.
3. بنك الأسئلة المعيارية (Item Bank — ${targetCount} سؤالاً بالضبط): كل سؤال مكتوب بوضوح وموضح بجانبه كود/اسم المعيار المقاس ومستواه المعرفي.
4. مصفوفة مؤشرات الأداء والتحليل المعياري (Standards & Assessment Matrix):
   جدول رسمي يشمل الأعمدة: (رقم السؤال | كود واسم المعيار المستهدف | مستوى التفكير / DOK | مؤشر الإتقان | الإجراء العلاجي المقترح عند الخطأ).
5. الخطة العلاجية والإثرائية المباشرة للمعلم.
6. نموذج الإجابات النموذجية والتعليل (Answer Key & Scoring Rubrics) بصيغة واضحة: "1 - (ب) [نص الخيار]: [التعليل العلمي/التربوي]".
تنبيه: لا تكتب كود QTI XML يدوياً في نهاية الرد (المنصة تولّد حزمة QTI ZIP تلقائياً).
استخدم وسوم HTML القياسية فقط دون <html> أو <body> أو <style> ودون ماركداون.${teacherOverrideFooterAr}`;
  } else {
    let frameworkDetails = '';
    if (fw === 'diagnostic_gap' || fw === 'diagnostic') {
      frameworkDetails = `Framework: Diagnostic Assessment & Learning Gap Analysis.
Key Components:
1. Stimulus / Context text.
2. Diagnostic Item Bank (prerequisite skills testing with misconception-based distractors).
3. Diagnostic Gap Matrix (Item # | Prerequisite Skill | Likely Misconception | Severity: Mastered / Needs Support / Critical Gap).
4. Targeted Remediation Action Plan for the teacher.`;
    } else if (fw === 'map_growth') {
      frameworkDetails = `Framework: MAP Growth / RIT Benchmarks.
Key Components:
1. Calibrated items aligned with RIT score bands (from Below Basic to Advanced).
2. Competency and Growth Indicator tagged per question.
3. RIT Proficiency Bands Matrix (Low, Low Average, Average, High Average, High) and differentiated instruction plan.`;
    } else if (fw === 'ib_criteria' || fw === 'ib') {
      frameworkDetails = `Framework: IB Assessment Criteria (MYP / DP Criteria A, B, C, D with 1-8 Rubrics).
Key Components:
1. Items explicitly tagged under Criteria A (Analysing), B (Organising), C (Producing), D (Using Language/Reflection).
2. Comprehensive 1-8 achievement level descriptors (Analytical Rubrics).`;
    } else if (fw === 'cambridge_igcse') {
      frameworkDetails = `Framework: Cambridge IGCSE & Checkpoint Mark Scheme.
Key Components:
1. Assessment Objectives: AO1 (Knowledge & Understanding), AO2 (Analysis & Application), AO3 (Evaluation & Judgment).
2. Official Cambridge-style Mark Scheme Table with grade boundaries and acceptance criteria.`;
    } else if (fw === 'us_common_core') {
      frameworkDetails = `Framework: US Common Core (CCSS Standards) & Webb's Depth of Knowledge (DOK 1-4).
Key Components:
1. Tag each item with specific CCSS strand code and DOK level.
2. CCSS Standards Alignment Crosswalk Table.`;
    } else if (fw === 'cefr_languages' || fw === 'cefr') {
      frameworkDetails = `Framework: CEFR Framework (Levels A1 to C2).
Key Components:
1. Lexical, grammatical, and reading comprehension competency bands.
2. CEFR Can-Do descriptors table and level classification (A1-C2).`;
    } else if (fw === 'pirls_pisa') {
      frameworkDetails = `Framework: PIRLS / PISA Aligned Reading Literacy & Higher-Order Problem Solving.
Key Components:
1. Authentic stimulus text or real-world problem scenario.
2. Cognitive processes: Retrieve Explicit Information, Straightforward Inferences, Interpret & Integrate, Examine & Evaluate.
3. PISA proficiency scale matrix.`;
    } else if (fw === 'bloom') {
      frameworkDetails = `Framework: Revised Bloom's Taxonomy.
Key Components:
1. Balanced items progressing across Remembering, Understanding, Applying, Analyzing, Evaluating, and Creating.
2. Bloom Specification Matrix mapping every question to its cognitive level and learning outcome.`;
    } else if (fw === 'abt') {
      frameworkDetails = `Framework: Language Benchmark Test (ABT Style).
Key Components: Reading Comprehension, Language Mechanics, Standards Grid, and Assessment Rubric.`;
    } else {
      frameworkDetails = `Framework: Custom Teacher Standards:"""\n${settings.customStandards || 'Align with lesson outcomes'}\n"""`;
    }

    const subCriteriaEn =
      Array.isArray(settings.selectedSubCriteria) && settings.selectedSubCriteria.length > 0
        ? `\nTeacher-Selected Sub-Criteria (MUST be assessed):\n${settings.selectedSubCriteria.map((c: string) => `- ${c}`).join('\n')}`
        : '';

    const customStandardsEn = settings.customStandards?.trim()
      ? `\nAdditional Teacher Custom Standards (Mandatory):\n"""\n${settings.customStandards.trim()}\n"""`
      : '';

    return `${ctx}${sourceDirective}${formatDirectiveEn}
Task: Generate a comprehensive "Standardized / Diagnostic Assessment" containing exactly ${targetCount} questions on «${settings.lessonTitle || 'the requested topic'}»${termLabel ? ` (${termLabel})` : ''} in (${settings.subject || 'Subject'}) for (${settings.grade || 'Grade'}) strictly in professional academic English formatted in clean HTML.
Framework details:
${frameworkDetails}
${subCriteriaEn}
${customStandardsEn}

Required HTML Structure:
1. Assessment Header (Subject, Grade, ${termLabel ? `Term: ${termLabel}, ` : ''}Framework Type, Total Questions: ${targetCount}, Duration, Total Marks).
2. Stimulus Text / Context (in a clean container).
3. Item Bank (${targetCount} questions, each tagged with target standard / competency).
4. Standards Measurement or Learning Gap Matrix Table.
5. Targeted Remediation Action Plan (Actionable classroom interventions).
6. Official Answer Key & Analytical Rubric (formatted clearly as "1 - (B) [Option]: [Rationale]").
Note: Do NOT output raw QTI XML — the QTI ZIP package is deterministically generated from the HTML items and answer key above.
Use only standard HTML tags without <html>, <body>, <style>, or markdown fences.${teacherOverrideFooterEn}`;
  }
}

function buildBasePrompt(settings: any, outputType: string): string {
  const isAr = settings.contentLanguage === 'ar';
  const subjectGuidance = buildSubjectGuidance(settings, outputType);
  const domain = detectSubjectDomain(settings.subject);
  const expertPersona = buildDomainExpertPersona(settings.subject, isAr);
  const termLabel = getTermLabel(settings.term, isAr);

  let customStandardsText = '';
  if (settings.customStandards?.trim() && outputType !== 'standardized-test') {
    customStandardsText = isAr
      ? `\n- المعايير والمؤشرات الإلزامية المحددة:\n"""\n${settings.customStandards.trim()}\n"""`
      : `\n- Custom Standards/Outcomes to enforce:\n"""\n${settings.customStandards.trim()}\n"""`;
  }

  let teacherPromptText = '';
  const mergedTeacherPrompt = [
    settings.teacherPrompt?.trim(),
    outputType === 'worksheet' &&
    settings.worksheetSettings?.teacherCustomPrompt?.trim() &&
    settings.worksheetSettings.teacherCustomPrompt.trim() !== settings.teacherPrompt?.trim()
      ? settings.worksheetSettings.teacherCustomPrompt.trim()
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  if (mergedTeacherPrompt) {
    teacherPromptText = isAr
      ? `\n\n⚠️ توجيهات ومتطلبات خاصة من المعلم (أولوية قصوى والتزام إجباري 100%):\n"""\n${mergedTeacherPrompt}\n"""\nقاعدة صارمة: هذه التوجيهات كتبها المعلم بنفسه لتحديد ما يريده بدقة. يجب عليك الالتزام الحرفي والتام بكل ما ورد فيها، وتقديمها على أي خيارات افتراضية أو نمطية في القالب أدناه (سواء طلب عدداً مختلفاً من الأسئلة، أو نوعاً محدداً، أو محوراً معيناً).`
      : `\n\n⚠️ SPECIAL TEACHER INSTRUCTIONS (STRICT HIGHEST PRIORITY - 100% MANDATORY):\n"""\n${mergedTeacherPrompt}\n"""\nStrict rule: These instructions were explicitly provided by the teacher. You MUST strictly comply with every requirement, count, format, or emphasis mentioned here above any default template rule below.`;
  }

  let sourceTextSection = '';
  if (settings.sourceText?.trim() && outputType !== 'standardized-test') {
    const safeSource = settings.sourceText.trim().slice(0, 28000);
    sourceTextSection = isAr
      ? `\n\nالمادة العلمية / النص المصدري المرفق من المعلم:\n"""\n${safeSource}\n"""\nاعتمد على هذا النص كمصدر أساسي لاستخراج الأمثلة والأسئلة والمحتوى.`
      : `\n\nTeacher-Provided Source Text / Material:\n"""\n${safeSource}\n"""\nUse this passage as the primary reference for questions, examples, and content.`;
  }

  const teacherOverrideFooterAr = mergedTeacherPrompt
    ? `\n\nتأكيد نهائي: التزم حرفياً بتوجيهات المعلم الخاصة المذكورة في بداية الطلب وقدّمها على أي افتراضات قالبية.`
    : '';
  const teacherOverrideFooterEn = mergedTeacherPrompt
    ? `\n\nFinal Confirmation: Strictly obey all custom teacher instructions stated above over any default template settings.`
    : '';

  const topicDisplayAr = settings.lessonTitle?.trim()
    ? `«${settings.lessonTitle.trim()}»`
    : 'الموضوع المستخرج من توجيهات المعلم أو الملفات المرفقة';
  const topicDisplayEn = settings.lessonTitle?.trim()
    ? `"${settings.lessonTitle.trim()}"`
    : 'the topic derived from teacher instructions or attached source files';

  if (isAr) {
    const languageRuleAr =
      domain === 'arabic'
        ? 'استخدم عربية فصيحة سليمة خالية من أي خطأ نحوي أو صرفي أو إملائي، واضبط أواخر الكلمات الإعرابية والشواهد النحوية بدقة (دون إثقال بالتشكيل الكامل على كل حرف من النص العادي).'
        : 'استخدم لغة عربية علمية فصيحة وواضحة ومباشرة خالية من الأخطاء العلمية واللغوية (دون تشكيل على كل حرف)، والتزم بمصطلحات المادة الدراسية المختارة بدقة.';

    const ctx = `أنت ${expertPersona} لأكاديمية سهلة الدولية ومدرسة الفرقان العالمية، وتراعي بصرامة المادة الدراسية والمرحلة العمرية والصف الدراسي المختار.

قاعدة الالتزام الصارم بطلب المعلم:
يجب الالتزام الحصري بموضوع الطلب (${topicDisplayAr}) وبمادة (${settings.subject || 'المادة المحددة'}) وبصف (${settings.grade || 'الصف المختار'}). ${languageRuleAr}

معلومات الطلب:
- المادة الدراسية: ${settings.subject || 'غير محدد'}
- الصف الدراسي: ${settings.grade || 'غير محدد'}
- مدة الدرس: ${settings.duration || 'غير محدد'}
- مستوى الطلاب: ${settings.studentLevel || 'غير محدد'}
- اسم المعلم: ${settings.teacherName || 'غير محدد'}
- عنوان الدرس / الموضوع: ${settings.lessonTitle?.trim() || 'يُستنتج بدقة من توجيهات المعلم أو الملفات المرفقة'}${termLabel ? `\n- الفصل الدراسي: ${termLabel}` : ''}
${subjectGuidance}
${customStandardsText}
${sourceTextSection}
${teacherPromptText}`;

    switch (outputType) {
      case 'standardized-test':
        return buildStandardizedPrompt(settings, true, ctx);

      case 'lesson-plan': {
        const todayDate = settings.lessonDate || new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' });
        const weekText = settings.weekNumber || 'الأسبوع الأول';
        const teacher = settings.teacherName || '—';
        const subj = settings.subject || '—';
        const grd = settings.grade || '—';
        const dur = settings.duration || '—';
        const title = settings.lessonTitle?.trim() || 'يُستنتج من المحتوى المرفق';

        return `${ctx}
المطلوب: توليد "خطة درس أسبوعية معتمدة" احترافية ومكثفة تربوياً حول موضوع (${topicDisplayAr}) تطابق النموذج الرسمي لأكاديمية سهلة الدولية ومدارس الفرقان.

قواعد الصياغة للسرعة والجودة:
- ممنوع أي مقدمات حوارية أو رموز ماركداون (\`\`\` أو ### أو **). ابدأ فوراً بجدول الترويسة.
- استخدم HTML نظيفاً ومختصر التنسيقات (الجداول منسّقة تلقائياً في CSS) واكتب كل بند بإيجاز تربوي عملي مباشر ومرتبط فعلياً بموضوع الدرس (${topicDisplayAr}) وبمادة (${subj}) وبمستوى طلاب (${settings.studentLevel || 'متوسط'}).
- وزّع أزمنة خطوات الدرس بحيث يساوي مجموعها الزمن المحدد للحصة (${dur}).

الهيكل الرسمي المعتمد:
1. جدول الترويسة (2 صفوف × 4 خلايا):
<table>
  <tr>
    <td style="background:#1e293b;color:#fff;font-weight:bold;width:18%;text-align:center;">الأسبوع - التاريخ</td>
    <td style="background:#f8fafc;width:32%;">${weekText} - ${todayDate}</td>
    <td style="background:#1e293b;color:#fff;font-weight:bold;width:18%;text-align:center;">اسم المعلم</td>
    <td style="background:#f8fafc;width:32%;">${teacher}</td>
  </tr>
  <tr>
    <td style="background:#1e293b;color:#fff;font-weight:bold;width:18%;text-align:center;">المادة</td>
    <td style="background:#f8fafc;width:32%;">${subj}</td>
    <td style="background:#1e293b;color:#fff;font-weight:bold;width:18%;text-align:center;">الصف</td>
    <td style="background:#f8fafc;width:32%;">${grd}</td>
  </tr>
</table>

2. جدول معلومات وأساسيات الدرس (8 صفوف، عمودان: العمود الأول بـ style="background:#13748e;color:#fff;font-weight:bold;width:22%;"):
1. عنوان الدرس: ${title}
2. التاريخ: ${todayDate}
3. مدة الدرس: ${dur}
4. الأهداف: 4 أهداف سلوكية قابلة للقياس ومرتبطة مباشرة بـ ${topicDisplayAr} (معرفي، مهاري، تحليلي، وجداني).
5. المعايير: المعايير التعليمية المعتمدة لمادة (${subj}) للصف (${grd}).
6. القيم الإسلامية والوطنية: ربط تربوي أصيل بالموضوع.
7. المصادر - تطبيق التكنولوجيا: الكتاب المدرسي، LMS، وأدوات تفاعلية مناسبة للمادة.
8. المهارات الحياتية: التفكير الناقد، التواصل، العمل الجماعي، والتعلم الذاتي.

<div class="page-break"></div>
<h3 style="font-size:1.15rem;font-weight:800;color:#0f172a;margin:16px 0 8px 0;">خطوات الدرس :</h3>

3. جدول خطوات الدرس (4 أعمدة: النشاط | المدة الزمنية | الوصف | أساليب التقييم):
- صف الرأس بخلفية #1e293b ونص أبيض، وعمود "النشاط" بـ style="background:#13748e;color:#fff;font-weight:bold;".
- الصفوف الستة (بإجراءات عملية مركزة ومرتبطة بمادة ${subj} وموضوع ${topicDisplayAr}):
1. النشاط التحفيزي
2. الشرح المباشر — النمذجة (I Do) مع أمثلة علمية/منهجية دقيقة من صميم الدرس
3. التطبيق الموجه — عمل تعاوني (We Do)
4. العمل الفردي — تطبيق مستقل (You Do)
5. تذكرة الخروج — سؤال إغلاق قياسي مباشر على هدف الدرس
6. التقييم (الواجبات والاختبارات والتقييم التكويني)

<div class="page-break"></div>

4. جدول التمايز وملاحظات المعلم (صفان بعمودين: الأول style="background:#13748e;color:#fff;font-weight:bold;width:22%;"):
- التمايز: دعم المتعثرين، مهام المتوسطين، إثراء المتفوقين، وأنماط التعلم.
- ملاحظات المعلم الشخصية للدرس: نقاط القوة، الأخطاء الشائعة في هذا الموضوع ومعالجتها، وإدارة الوقت.${teacherOverrideFooterAr}`;
      }

      case 'worksheet': {
        const ws = settings.worksheetSettings || {};
        const pageCount = Math.min(4, Math.max(1, Number(ws.pageCount) || 2));
        const standardsSel = ws.standardsSelection?.trim() || '';
        const themeStyle = ws.themeStyle || 'classic';
        const isAutoPilot = ws.aiAutoPilot !== false;

        let themeDirective = '';
        if (themeStyle === 'modern') {
          themeDirective = 'التنسيق المرئي: نمط عصري جذاب مع إطارات ناعمة وبطاقات للأنشطة وأيقونات توضيحية.';
        } else if (themeStyle === 'minimal') {
          themeDirective = 'التنسيق المرئي: نمط أحادي بسيط وعالي الوضوح أبيض وأسود موفر للحبر ومثالي للطباعة.';
        } else {
          themeDirective = 'التنسيق المرئي: نمط أكاديمي كلاسيكي محكم يتضمن جداول وإطارات أنيقة.';
        }

        const pageBreakDirective =
          pageCount > 1
            ? `لتوزيع المحتوى بدقة على ${pageCount} صفحات، ضع ${pageCount - 1} فواصل صفحات بين الأقسام بالصيغة التالية:\n<div class="page-break">--- فاصل صفحة (Page Break) ---</div>`
            : 'اجمع ورقة العمل كاملة في صفحة واحدة مركزة ومناسبة للطباعة دون فواصل صفحات.';

        return `${ctx}
المطلوب: توليد "ورقة عمل تفاعلية مبنية على هرم بلوم المعرفي" جاهزة للطباعة حول موضوع (${topicDisplayAr}) لمادة (${settings.subject || 'المادة المحددة'}) للصف (${settings.grade || 'الصف المختار'}) على شكل HTML نظيف.

تخصيصات المعلم لورقة العمل:
- عدد الصفحات المطلوبة: ${pageCount} ${pageCount === 1 ? 'صفحة' : 'صفحات'}.
- مستوى الطلاب: ${settings.studentLevel || 'متوسط'}.
${themeDirective}
${standardsSel ? `- المعايير المستهدفة: ${standardsSel}` : ''}
${isAutoPilot ? '- نظام الطيار الآلي (AI AutoPilot): مفعل — وزّع الأسئلة والأنشطة بتدرج مثالي من التذكر حتى الابتكار.' : ''}

هيكل ورقة العمل المتدرجة حسب هرم بلوم:
1. ترويسة ورقة العمل (اسم الطالب، الصف، التاريخ، المادة، عنوان الدرس، الدرجة).
2. القسم الأول - مستوى التذكر والفهم (Remembering & Understanding): استرجاع المفاهيم، اختيار من متعدد، صح أو خطأ مع التعليل، إكمال الفراغ.
3. القسم الثاني - مستوى التطبيق والتحليل (Applying & Analyzing): تدريبات ومسائل تطبيقية من صميم مادة (${settings.subject || 'المادة'})، مقارنة في جدول، استنتاج.
4. القسم الثالث - مستوى التقويم والابتكار (Evaluating & Creating): سؤال تفكير ناقد، تصويب خطأ شائع مع التعليل، أو مهمة تطبيقية/إبداعية مناسبة لعمر الطالب وللمادة.
5. مفتاح إجابات مختصر للمعلم في النهاية.

فواصل الصفحات:
${pageBreakDirective}

استخدم وسوم HTML فقط دون ماركداون: <h1>, <h2>, <h3>, <p>, <table>, <tr>, <th>, <td>, <ul>, <li>, <strong>, <ol>, <div>.${teacherOverrideFooterAr}`;
      }

      case 'slides': {
        const ps = settings.presentationSettings || {};
        const slideCount = Math.min(20, Math.max(3, Number(ps.slideCount) || 8));
        const depthMapAr: Record<string, string> = {
          concise: 'موجز وسريع (3 نقاط قصيرة مركزة جداً لكل شريحة)',
          detailed: 'تفصيلي متوازن (3-5 نقاط ثرية مع مثال تطبيقي في كل شريحة)',
          comprehensive_script: 'شامل مع سيناريو شرح متكامل ومفصل للمعلم في كل شريحة',
        };
        const depthDirective = depthMapAr[ps.depthLevel || 'detailed'] || depthMapAr.detailed;
        const outlineTitles: string[] = Array.isArray(ps.outlineTitles) ? ps.outlineTitles.filter(Boolean) : [];
        const outlineDirective =
          outlineTitles.length > 0
            ? `\nخطة وعناوين الشرائح المعتمدة من المعلم (التزم بها بالترتيب الدقيق لكل شريحة من 1 إلى ${outlineTitles.length}):\n${outlineTitles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`
            : '';

        return `${ctx}
المطلوب: توليد "عرض شرائح تقديمي حديث على طريقة GAMMA AI" حول موضوع (${topicDisplayAr}) لمادة (${settings.subject || 'المادة'}) للصف (${settings.grade || 'الصف'})، موزّع على ${slideCount} شرائح بالضبط.

تخصيصات العرض التقديمي:
- عدد الشرائح الإلزامي: ${slideCount} شرائح بالضبط.
- عمق المحتوى: ${depthDirective}.
${ps.tone ? `- أسلوب العرض: ${ps.tone}.` : ''}${outlineDirective}

مبادئ تصميم الشرائح:
1. تنوع أنماط الشرائح: غلاف (hero)، مقارنة بعمودين (split)، شبكة 3 بطاقات (grid)، خطوات متسلسلة (timeline)، تحدي وتقويم (quiz)، وملخص ختامي (summary).
2. الهيكل الدقيق لكل شريحة (حافظ على أسماء الكلاسات .slide و .slide-content و .teacher-notes):
<div class="slide" data-slide-index="N" data-layout="hero|split|grid|timeline|quiz|summary" style="border:1px solid #e2e8f0;border-radius:14px;padding:20px;margin-bottom:20px;background:#fff;">
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:12px;">
    <h2 style="color:#0f172a;margin:0;font-size:1.3rem;">عنوان الشريحة</h2>
    <span style="background:#f0fdf4;color:#166534;padding:2px 10px;border-radius:10px;font-size:0.85em;font-weight:700;">الشريحة N من ${slideCount}</span>
  </div>
  <div class="slide-content">
    <ul><li>نقطة واضحة ومركزة...</li></ul>
  </div>
  <div class="teacher-notes" style="background:#f8fafc;border-right:4px solid #0284c7;padding:10px 14px;margin-top:12px;border-radius:8px;font-size:0.9em;">
    <strong>🎙️ سيناريو المعلم:</strong> شرح عملي للمعلم. <strong>❓ سؤال نقاش:</strong> سؤال تفاعلي للفصل.
  </div>
</div>

استخدم وسوم HTML فقط بدون أي مقدمات أو ماركداون.${teacherOverrideFooterAr}`;
      }

      case 'quiz':
      case 'qti-exam': {
        const isFullBloom = outputType === 'qti-exam';
        const subj = settings.subject || 'المادة الدراسية';
        const grd = settings.grade || 'الصف المختار';
        const topic = settings.lessonTitle?.trim() || 'الموضوع المحدد في المحتوى المرفق';
        const isMixed = settings.questionFormat === 'mixed';
        const defaultCount = isFullBloom ? 20 : 10;
        const qCount = Math.min(50, Math.max(5, Number(settings.questionCount) || defaultCount));
        const rationaleLabel = domain === 'arabic' ? 'التعليل النحوي والتربوي الدقيق' : 'التعليل العلمي والتربوي الدقيق';
        const bloomSplit = isFullBloom
          ? `\nتوزيع الأسئلة حسب هرم بلوم (${qCount} سؤالاً): 30% تذكر وفهم، 40% تطبيق وتحليل، 30% تقويم وتفكير عليا.`
          : '';

        if (isMixed) {
          const mcqCount = Math.max(3, Math.round(qCount * 0.4));
          const tfCount = Math.max(2, Math.round(qCount * 0.25));
          const shortCount = Math.max(2, Math.round(qCount * 0.25));
          const essayCount = Math.max(1, qCount - mcqCount - tfCount - shortCount);

          return `${ctx}
المطلوب حصرياً: توليد "${isFullBloom ? `امتحان بلوم الشامل المتنوع (${qCount} سؤالاً)` : `اختبار قصير شامل للأنواع المختلفة (${qCount} سؤالاً)`}" حول موضوع (${topicDisplayAr}) لمادة (${subj}) للصف (${grd})، بنمط (اختبار شامل متنوع — Comprehensive Mixed)، بصيغة HTML منسق وجاهز للطباعة.
قاعدة الالتزام بالموضوع والتدقيق:
- جميع الأسئلة يجب أن تقيس موضوع (${topicDisplayAr}) ومادة (${subj}) حصراً (وما ورد في الملفات المرفقة وتوجيهات المعلم).${bloomSplit}
- ممنوع أي مقدمات حوارية أو رموز ماركداون (\`\`\` أو ### أو **). ابدأ فوراً بوسوم HTML التالية:

1. عنوان الاختبار:
<h1 style="color:#0369a1; text-align:center; font-size:22px; font-weight:800; margin-bottom:20px;">${isFullBloom ? 'امتحان بلوم الشامل المتنوع' : 'اختبار متنوع شامل'}: ${topic} (${subj} - ${grd})</h1>

2. القسم الأول: أسئلة الاختيار من متعدد (${mcqCount} أسئلة في جدول HTML من 6 أعمدة: رقم السؤال | السؤال | أ | ب | ج | د)، مع خيار واحد صحيح فقط وتوزيع متوازن للإجابات بين أ، ب، ج، د.
3. القسم الثاني: أسئلة الصواب والخطأ مع تصويب الخطأ (${tfCount} أسئلة في جدول منسق).
4. القسم الثالث: أسئلة مقالية قصيرة واستيعابية/تطبيقية (${shortCount} أسئلة واضحة مع مساحة/توجيه للإجابة).
5. القسم الرابع: مهمة تحليلية أو كتابية/تطبيقية عليا (${essayCount} ${essayCount === 1 ? 'سؤال' : 'أسئلة'}) مع جدول سلم تقدير لفظي مختصر (Rubric).
6. القسم الخامس: نموذج الإجابة النموذجية والتعليل الكامل لجميع الأقسام (${rationaleLabel}).${isFullBloom ? '\n7. مصفوفة نواتج التعلم وجدول المواصفات في جدول منسق.' : ''}${teacherOverrideFooterAr}`;
        }

        return `${ctx}
المطلوب حصرياً: توليد "${isFullBloom ? `امتحان بلوم الشامل (${qCount} سؤالاً اختيار من متعدد)` : `اختبار قصير شامل (${qCount} أسئلة اختيار من متعدد)`}" حول موضوع (${topicDisplayAr}) لمادة (${subj}) للصف (${grd})، بصيغة HTML منسق وجاهز، مُراجع علمياً ولغوياً بدقة خبير المادة ومُعاير تماماً للمرحلة العمرية لـ (${grd}).
قاعدة الالتزام بالموضوع والتدقيق قبل الإخراج:
- جميع الأسئلة (${qCount} سؤالاً) يجب أن تقيس موضوع (${topicDisplayAr}) ومادة (${subj}) حصراً (وتوجيهات المعلم والملفات المرفقة إن وُجدت)، وممنوع الانحراف إلى أي درس آخر لم يُطلب.${bloomSplit}
- قاعدة الخيار الصحيح الوحيد (إلزامية 100%): لكل سؤال خيار واحد صحيح فقط و3 خيارات خاطئة ومختلفة تماماً عن بعضها (يُحظر تكرار خيارين أو صلاحية أكثر من إجابة).
- وزّع موضع الإجابة الصحيحة داخل أعمدة الجدول (أ، ب، ج، د) بتوازن متنوع، وتأكد 100% أن الحرف المكتوب في نموذج الإجابة يطابق العمود الفعلي الذي وردت فيه الإجابة الصحيحة داخل الجدول.
- نوّع في صياغة الأسئلة والأمثلة دون تكرار حرفي.
قاعدة ذهبية إلزامية: ممنوع تماماً أي كلام حواري أو مقدمات أو رموز ماركداون (\`\`\` أو ### أو **). ابدأ فوراً بوسوم HTML التالية:

1. عنوان الاختبار في البداية:
<h1 style="color:#0369a1; text-align:center; font-size:22px; font-weight:800; margin-bottom:20px;">${isFullBloom ? 'امتحان بلوم الشامل' : 'اختبار قصير'}: ${topic} (${subj} - ${grd})</h1>

2. الشكل الأول: جدول الأسئلة (${qCount} سؤالاً اختيار من متعدد)
اعرض جميع الأسئلة (من 1 إلى ${qCount}) في جدول HTML أنيق من 6 أعمدة بالضبط (رقم السؤال | السؤال | أ | ب | ج | د):
<h3 style="color:#0f172a; margin-bottom:12px; font-weight:bold;">أولاً: جدول الأسئلة (اختيار من متعدد)</h3>
<table dir="rtl" border="1" style="width:100%; border-collapse:collapse; margin-bottom:28px; text-align:center; font-size:14px; border:1px solid #cbd5e1;">
  <thead>
    <tr style="background:#f8fafc; color:#0f172a; font-weight:bold;">
      <th style="border:1px solid #cbd5e1; padding:10px; width:70px;">رقم السؤال</th>
      <th style="border:1px solid #cbd5e1; padding:10px; text-align:right;">السؤال</th>
      <th style="border:1px solid #cbd5e1; padding:10px; width:120px;">أ</th>
      <th style="border:1px solid #cbd5e1; padding:10px; width:120px;">ب</th>
      <th style="border:1px solid #cbd5e1; padding:10px; width:120px;">ج</th>
      <th style="border:1px solid #cbd5e1; padding:10px; width:120px;">د</th>
    </tr>
  </thead>
  <tbody>
    <!-- ضع كل سؤال كامل الصيغة في صف منفصل مع خياراته الأربعة أ، ب، ج، د (من 1 إلى ${qCount}) -->
  </tbody>
</table>

3. الشكل الثاني: نموذج الإجابة والتعليل
اعرض قائمة نقطية بجميع الإجابات (من 1 إلى ${qCount}) مع ${rationaleLabel}:
<div style="margin-top:24px;">
  <h3 style="color:#0284c7; margin-bottom:12px; font-weight:bold;">ثانياً: نموذج الإجابة والتعليل</h3>
  <ul style="list-style-type:disc; padding-right:24px; line-height:2.2; font-size:14px; color:#1e293b;">
    <li><strong>1 - (ب) [نص الخيار الصحيح]:</strong> [${rationaleLabel}].</li>
    <!-- كرر لجميع الأسئلة حتى السؤال ${qCount} -->
  </ul>
</div>${isFullBloom ? '\n\n4. مصفوفة نواتج التعلم وجدول المواصفات في جدول منسق.' : ''}
تنبيه: لا تكتب كود QTI XML يدوياً في نهاية الرد (المنصة تولّد حزمة QTI ZIP تلقائياً من الجدول ونموذج الإجابة).${teacherOverrideFooterAr}`;
      }

      case 'performance-task': {
        const perf = settings.performanceTaskSettings || {};
        const pTopic = perf.projectTopic || settings.lessonTitle || 'مشروع وتحدي تعليمي معاصر';
        const pDuration = perf.duration || 'أسبوعان';
        const pTeam = perf.teamFormat === 'individual' ? 'فردي (عمل مستقل ومسؤولية ذاتية)' : 'مجموعات طلابية متكاملة (3-4 طلاب)';
        const pType = perf.deliverableType || 'نموذج أولي وحملة متكاملة';
        const gGoal = perf.graspsGoal || 'حل مشكلة واقعية محفزة وتقديم حلول مبتكرة قابلة للتطبيق ومبنية على التفكير العلمي';
        const gRole = perf.graspsRole || 'فريق استشاري وخبراء ومبتكرون يمثلون دوراً مهنياً أصيلاً محاكياً لسوق العمل';
        const gAudience = perf.graspsAudience || 'لجنة التحكيم المدرسية، أولياء الأمور، والمجتمع المحلي والخبراء المعنيون';
        const gSituation = perf.graspsSituation || 'مواجهة تحدٍ وأزمة واقعية معاصرة تتطلب دمج المفاهيم والبحث والتقصي وابتكار حلول عملية';
        const gProduct = perf.graspsProduct || 'منتج نهائي متكامل (نموذج عمل، حملة توعوية، تقرير استشاري أو محاكاة رقمية) مع ملف توثيق';
        const gStandards = perf.graspsStandards || 'معايير الإتقان الأكاديمي، جودة المنتج، مهارات العرض والإلقاء، والتفكير الناقد والعمل الجماعي';

        return `${ctx}
المطلوب: توليد "مهمة أدائية ومشروع تعلم قائم على المشاريع (PBL)" احترافي متكامل حول «${pTopic}» لأكاديمية سهلة الدولية ومدارس الفرقان، بصياغة أكاديمية رفيعة وإيجاز تربوي محكم.

قواعد الصياغة:
- ابدأ فوراً بكود HTML المنسق دون أي كتل ماركداون (\`\`\` أو ###).
- استخدم نظام الجداول والألوان الأكاديمية الرسمية (#1e3a8a، #0f172a، #0d9488، #f8fafc).
- اكتب كل بند بعمق تربوي مباشر مرتبط بموضوع المشروع (${pTopic}) وبمادة (${settings.subject || 'المادة'}) وبصف (${settings.grade || 'الصف'}).

الهيكل التربوي للمهمة الأدائية المعتمدة:
1. جدول بيانات المشروع والترويسة:
   - عنوان المشروع: ${pTopic}
   - الصف: ${settings.grade} | المادة: ${settings.subject}
   - مدة المشروع: ${pDuration} | نمط العمل: ${pTeam}
   - نوع المخرج: ${pType}
2. إطار GRASPS العالمي للمهام الأدائية في جدول احترافي:
   - G (الهدف - Goal): ${gGoal}
   - R (الدور - Role): ${gRole}
   - A (الجمهور المستهدف - Audience): ${gAudience}
   - S (السياق والسيناريو الواقعي - Situation): ${gSituation}
   - P (المنتج والأداء النهائي - Product/Performance): ${gProduct}
   - S (المعايير وسلم التقييم - Standards): ${gStandards}
3. مراحل وخارطة طريق التسليم (Project Milestones) في جدول زمني منسق (4 مراحل).
4. ${perf.teamFormat === 'individual' ? 'خطة العمل الفردي وميثاق المسؤولية الذاتية.' : 'أدوار الفريق وميثاق المسؤولية (قائد المشروع، باحث المحتوى، المصمم الإبداعي، مدقق الجودة والتقديم).'}
5. سلم التقييم التحليلي الشامل (Analytical Rubric 4-Levels) لتقييم 4 محاور بـ 4 مستويات (متفوق 4، متقدم 3، متمكن 2، نامٍ 1).
6. بطاقة التقييم الذاتي وتقييم الأقران (Self & Peer Assessment Form).${teacherOverrideFooterAr}`;
      }

      default:
        return ctx;
    }
  } else {
    // English context (now includes teacherPromptText & dynamic domain persona!)
    const ctx = `You are ${expertPersona} for Sahlah Academy and Al-Furqan International School.

LANGUAGE & COMPLIANCE MANDATE:
Generate the entire educational deliverable strictly in professional academic English, strictly aligned with the requested topic (${topicDisplayEn}), subject (${settings.subject || 'Not specified'}), and grade level (${settings.grade || 'Not specified'}). Use standard international terminology.

Request Information:
- Subject: ${settings.subject || 'Not specified'}
- Grade: ${settings.grade || 'Not specified'}
- Duration: ${settings.duration || 'Not specified'}
- Student Level: ${settings.studentLevel || 'Not specified'}
- Teacher Name: ${settings.teacherName || 'Not specified'}
- Lesson Title / Topic: ${settings.lessonTitle?.trim() || 'To be inferred accurately from teacher instructions or attached files'}${termLabel ? `\n- Academic Term: ${termLabel}` : ''}
${subjectGuidance}
${customStandardsText}
${sourceTextSection}
${teacherPromptText}`;

    switch (outputType) {
      case 'standardized-test':
        return buildStandardizedPrompt(settings, false, ctx);

      case 'lesson-plan': {
        const todayDate = settings.lessonDate || new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
        const weekText = settings.weekNumber || 'Week 1';
        const teacher = settings.teacherName || '—';
        const subj = settings.subject || '—';
        const grd = settings.grade || '—';
        const dur = settings.duration || '—';
        const title = settings.lessonTitle?.trim() || 'Inferred from attached material';

        return `${ctx}
TASK: Generate a complete "Official Weekly Lesson Plan" in English on ${topicDisplayEn} matching the accredited template of Sahlah Academy and Al-Furqan Schools across 3 organized pages. Ensure all step timings sum to (${dur}).

DESIGN & STRUCTURE RULES:
(Do NOT output markdown fences or preamble; start immediately with the Header Metadata Table):

1. Header Metadata Table (Page 1 - 2 rows x 4 cells, #1e293b dark header cells with white text, #f8fafc value cells):
<table style="width: 100%; border-collapse: collapse; margin-bottom: 22px; border: 1px solid #94a3b8;">
  <tr>
    <td style="background-color: #1e293b; color: #ffffff; font-weight: bold; padding: 9px 12px; width: 18%; border: 1px solid #94a3b8; text-align: center;">Week - Date</td>
    <td style="background-color: #f8fafc; color: #0f172a; padding: 9px 12px; width: 32%; border: 1px solid #94a3b8; text-align: left;">${weekText} - ${todayDate}</td>
    <td style="background-color: #1e293b; color: #ffffff; font-weight: bold; padding: 9px 12px; width: 18%; border: 1px solid #94a3b8; text-align: center;">Teacher Name</td>
    <td style="background-color: #f8fafc; color: #0f172a; padding: 9px 12px; width: 32%; border: 1px solid #94a3b8; text-align: left;">${teacher}</td>
  </tr>
  <tr>
    <td style="background-color: #1e293b; color: #ffffff; font-weight: bold; padding: 9px 12px; width: 18%; border: 1px solid #94a3b8; text-align: center;">Subject</td>
    <td style="background-color: #f8fafc; color: #0f172a; padding: 9px 12px; width: 32%; border: 1px solid #94a3b8; text-align: left;">${subj}</td>
    <td style="background-color: #1e293b; color: #ffffff; font-weight: bold; padding: 9px 12px; width: 18%; border: 1px solid #94a3b8; text-align: center;">Grade</td>
    <td style="background-color: #f8fafc; color: #0f172a; padding: 9px 12px; width: 32%; border: 1px solid #94a3b8; text-align: left;">${grd}</td>
  </tr>
</table>

2. Page 1 Essentials & Core Information Table (8 Rows, left column #13748e white bold ~22%):
1. Lesson Title (${title})
2. Date (${todayDate})
3. Lesson Duration (${dur})
4. Objectives (4 measurable SMART objectives directly targeting ${topicDisplayEn})
5. Standards (Curriculum standards and codes for ${subj} - ${grd})
6. Islamic & Ethical Values (Authentic moral connections)
7. Resources - Technology Integration (Textbooks, LMS tools, interactive platforms)
8. Life Skills (Critical thinking, communication, problem solving, collaboration)

<div class="page-break" style="page-break-after: always; break-after: page;"></div>
<h3 style="font-size: 1.15rem; font-weight: 800; color: #0f172a; margin: 18px 0 10px 0;">Lesson Steps:</h3>

3. Lesson Steps Table (4 Columns: Activity | Duration | Description | Assessment Strategies; header #1e293b white bold; Activity cells #13748e white bold):
1. Starter / Hook Activity
2. Direct Instruction (I Do — clear modeling with accurate domain examples)
3. Guided Practice (We Do — collaborative practice)
4. Independent Practice (You Do — mastery task)
5. Exit Ticket (Closing formative check)
6. Assessment (Homework / Quizzes / Formative Assessment)

<div class="page-break" style="page-break-after: always; break-after: page;"></div>

4. Differentiation & Teacher Notes Table (2 Rows, left column #13748e white bold):
- Row 1: Differentiation (Support for struggling learners, core tasks, gifted enrichment, learning styles).
- Row 2: Teacher's Personal Notes (Anticipated strengths, common misconceptions for ${topicDisplayEn}, pacing).

Output clean HTML tags only without markdown fences.${teacherOverrideFooterEn}`;
      }

      case 'worksheet': {
        const ws = settings.worksheetSettings || {};
        const pageCount = Math.min(4, Math.max(1, Number(ws.pageCount) || 2));
        const themeStyle = ws.themeStyle || 'classic';
        const standardsSel = ws.standardsSelection?.trim() || '';
        const isAutoPilot = ws.aiAutoPilot !== false;
        const themeMapEn: Record<string, string> = {
          modern: 'Modern vibrant layout with clean cards and visual callouts.',
          minimal: 'Minimal monochrome print-friendly black-and-white layout.',
          classic: 'Classic academic layout with structured tables and clean borders.',
        };
        return `${ctx}
Task: Generate an "Interactive Bloom-Aligned Worksheet" on ${topicDisplayEn} for (${settings.subject || 'Subject'} - ${settings.grade || 'Grade'}) in English formatted in clean HTML ready for printing.
- Page Count: ${pageCount} page(s)${pageCount > 1 ? ` with ${pageCount - 1} page break(s) using <div class="page-break">--- Page Break ---</div>` : ' (single compact printable page, no page breaks)'}.
- Visual Theme: ${themeMapEn[themeStyle] || themeMapEn.classic}
${standardsSel ? `- Target Standards: ${standardsSel}` : ''}
${isAutoPilot ? '- AI Bloom AutoPilot: Active — progress smoothly from Remembering/Understanding to Applying/Analyzing and Evaluating/Creating.' : ''}
Include: Student header block, 3 progressive Bloom sections tailored to (${settings.subject || 'Subject'}), and a compact Teacher Answer Key at the end.
Use clean HTML tags only without markdown fences.${teacherOverrideFooterEn}`;
      }

      case 'slides': {
        const ps = settings.presentationSettings || {};
        const slideCount = Math.min(20, Math.max(3, Number(ps.slideCount) || 8));
        const depthMapEn: Record<string, string> = {
          concise: 'Concise & visual (3 crisp bullet points per slide)',
          detailed: 'Balanced & detailed (3-5 rich points with a concrete example per slide)',
          comprehensive_script: 'Comprehensive with full presenter script in teacher notes',
        };
        const depthDirective = depthMapEn[ps.depthLevel || 'detailed'] || depthMapEn.detailed;
        const outlineTitles: string[] = Array.isArray(ps.outlineTitles) ? ps.outlineTitles.filter(Boolean) : [];
        const outlineDirective =
          outlineTitles.length > 0
            ? `\nTeacher-Approved Slide Outline (follow these titles in exact order from 1 to ${outlineTitles.length}):\n${outlineTitles.map((t, i) => `${i + 1}. ${t}`).join('\n')}`
            : '';

        return `${ctx}
Task: Generate a modern Gamma-style "Slide Deck" in English on ${topicDisplayEn} with exactly ${slideCount} slides.
- Depth Level: ${depthDirective}.
${ps.tone ? `- Tone: ${ps.tone}.` : ''}${outlineDirective}
Enclose EVERY slide using this exact HTML structure (preserve .slide, .slide-content, and .teacher-notes classes):
<div class="slide" data-slide-index="N" data-layout="hero|split|grid|timeline|quiz|summary" style="border:1px solid #e2e8f0;border-radius:14px;padding:20px;margin-bottom:20px;background:#fff;">
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #e2e8f0;padding-bottom:8px;margin-bottom:12px;">
    <h2 style="color:#0f172a;margin:0;font-size:1.3rem;">Slide Title</h2>
    <span style="background:#f0fdf4;color:#166534;padding:2px 10px;border-radius:10px;font-size:0.85em;font-weight:700;">Slide N of ${slideCount}</span>
  </div>
  <div class="slide-content">
    <ul><li>Clear, concise slide point...</li></ul>
  </div>
  <div class="teacher-notes" style="background:#f8fafc;border-left:4px solid #0284c7;padding:10px 14px;margin-top:12px;border-radius:8px;font-size:0.9em;">
    <strong>🎙️ Teacher Script:</strong> Practical speaking points. <strong>❓ Discussion Prompt:</strong> Interactive classroom question.
  </div>
</div>
Output pure HTML only without markdown fences.${teacherOverrideFooterEn}`;
      }

      case 'quiz':
      case 'qti-exam': {
        const isFullBloom = outputType === 'qti-exam';
        const subj = settings.subject || 'Subject';
        const grd = settings.grade || 'Grade';
        const topic = settings.lessonTitle?.trim() || 'Requested Topic';
        const isMixed = settings.questionFormat === 'mixed';
        const defaultCount = isFullBloom ? 20 : 10;
        const qCount = Math.min(50, Math.max(5, Number(settings.questionCount) || defaultCount));

        if (isMixed) {
          const mcqCount = Math.max(3, Math.round(qCount * 0.4));
          const tfCount = Math.max(2, Math.round(qCount * 0.25));
          const shortCount = Math.max(2, Math.round(qCount * 0.25));
          const essayCount = Math.max(1, qCount - mcqCount - tfCount - shortCount);

          return `${ctx}
Task: Generate a "${isFullBloom ? `Comprehensive Mixed Bloom Exam (${qCount} Questions)` : `Comprehensive Mixed Quiz (${qCount} Questions)`}" on ${topicDisplayEn} (${subj} - ${grd}) in English formatted as clean HTML.
Do NOT output conversational preamble or markdown fences.
1. Title: <h1 style="color:#0369a1; text-align:center; font-size:22px; font-weight:800; margin-bottom:20px;">${isFullBloom ? 'Comprehensive Mixed Bloom Exam' : 'Comprehensive Mixed Quiz'}: ${topic} (${subj} - ${grd})</h1>
2. Section 1: Multiple Choice (${mcqCount} items in a clean 6-column table: Q#, Question, A, B, C, D).
3. Section 2: True / False with justification (${tfCount} items).
4. Section 3: Short-Answer / Analytical Comprehension (${shortCount} items).
5. Section 4: Applied / Extended Written Task (${essayCount} item(s)) with a concise 4-level Rubric.
6. Section 5: Complete Answer Key & Pedagogical Rationale for all sections.${isFullBloom ? '\n7. Bloom Specification Matrix table.' : ''}${teacherOverrideFooterEn}`;
        }

        return `${ctx}
Task: Generate a "${isFullBloom ? `Comprehensive Bloom Exam (${qCount} MCQs)` : `Short Assessment Quiz (${qCount} MCQs)`}" strictly on ${topicDisplayEn} (${subj} - ${grd}) in English formatted as clean, professional HTML.
Ensure exactly one unambiguous correct option per item and distribute correct answers evenly across A, B, C, and D. Do NOT output conversational preamble or markdown syntax. Start directly with:

1. Title:
<h1 style="color:#0369a1; text-align:center; font-size:22px; font-weight:800; margin-bottom:20px;">${isFullBloom ? 'Comprehensive Bloom Assessment' : 'Short Assessment Quiz'}: ${topic} (${subj} - ${grd})</h1>

2. Format 1: Questions Table (Multiple Choice)
Provide all ${qCount} questions in a clean HTML table with 6 columns (Q#, Question, A, B, C, D):
<h3 style="color:#0f172a; margin-bottom:12px; font-weight:bold;">1. Questions Table (Multiple Choice)</h3>
<table border="1" style="width:100%; border-collapse:collapse; margin-bottom:28px; text-align:center; font-size:14px; border:1px solid #cbd5e1;">
  <thead>
    <tr style="background:#f8fafc; color:#0f172a; font-weight:bold;">
      <th style="border:1px solid #cbd5e1; padding:10px; width:60px;">Q#</th>
      <th style="border:1px solid #cbd5e1; padding:10px; text-align:left;">Question</th>
      <th style="border:1px solid #cbd5e1; padding:10px; width:120px;">A</th>
      <th style="border:1px solid #cbd5e1; padding:10px; width:120px;">B</th>
      <th style="border:1px solid #cbd5e1; padding:10px; width:120px;">C</th>
      <th style="border:1px solid #cbd5e1; padding:10px; width:120px;">D</th>
    </tr>
  </thead>
  <tbody>
    <!-- All ${qCount} rows for questions 1 through ${qCount} with choices in their respective cells -->
  </tbody>
</table>

3. Format 2: Answer Key & Pedagogical Rationale
<div style="margin-top:24px;">
  <h3 style="color:#0284c7; margin-bottom:12px; font-weight:bold;">2. Answer Key & Rationale</h3>
  <ul style="list-style-type:disc; padding-left:24px; line-height:2.2; font-size:14px; color:#1e293b;">
    <!-- 1 - (B) [Option text]: [Rationale] -->
  </ul>
</div>${isFullBloom ? '\n\n4. Bloom Specification Matrix table.' : ''}
Note: Do NOT output raw QTI XML — the QTI ZIP package is deterministically generated from the HTML table and answer key above.${teacherOverrideFooterEn}`;
      }

      case 'performance-task': {
        const perf = settings.performanceTaskSettings || {};
        const pTopic = perf.projectTopic || settings.lessonTitle || 'Real-World Project & Inquiry Challenge';
        const pDuration = perf.duration || '2 Weeks';
        const pTeam = perf.teamFormat === 'individual' ? 'Individual Task' : 'Collaborative Student Teams (3-4 students)';
        const pType = perf.deliverableType || 'Working Prototype, Campaign & Showcase';
        const gGoal = perf.graspsGoal || 'Solve an authentic community challenge and propose evidence-based solutions';
        const gRole = perf.graspsRole || 'Advisory Taskforce / Lead Industry Specialists';
        const gAudience = perf.graspsAudience || 'Evaluation Committee, Stakeholders and Community';
        const gSituation = perf.graspsSituation || 'Confronting an authentic real-world problem requiring inquiry, application and innovation';
        const gProduct = perf.graspsProduct || 'Comprehensive tangible deliverable, digital presentation, and reflective documentation';
        const gStandards = perf.graspsStandards || 'Academic mastery, product craftsmanship, presentation impact, and collaborative teamwork';

        return `${ctx}
TASK: Generate a complete, rigorous "Project-Based Learning (PBL) & Performance Task" on "${pTopic}" in English aligned with Sahlah Academy and Al-Furqan International School standards.

STRUCTURE & FORMATTING GUIDELINES:
- Output pure, semantic HTML directly without markdown code fences (\`\`\`html).
- Employ polished academic tables with official deep slate/navy (#1e293b, #0f172a, #0d9488) styling.

COMPREHENSIVE PBL STRUCTURE:
1. Project Information Table (Project Title: ${pTopic}, Grade: ${settings.grade}, Subject: ${settings.subject}, Duration: ${pDuration}, Format: ${pTeam}, Deliverable: ${pType}).
2. Authentic GRASPS Framework Table:
   - G (Goal): ${gGoal}
   - R (Role): ${gRole}
   - A (Audience): ${gAudience}
   - S (Situation): ${gSituation}
   - P (Product/Performance): ${gProduct}
   - S (Standards & Criteria): ${gStandards}
3. Project Milestones & Roadmap Table (4 clear phases).
4. ${perf.teamFormat === 'individual' ? 'Individual Accountability & Self-Management Plan.' : 'Team Roles & Cooperative Accountability Charter.'}
5. Analytical Rubric (4-Level Comprehensive Rubric: Advanced 4 pts, Proficient 3 pts, Basic 2 pts, Developing 1 pt).
6. Self and Peer Assessment Sheet.${teacherOverrideFooterEn}`;
      }

      default:
        return ctx;
    }
  }
}

// Handler for Generate
export async function executeGenerate(req: any, res: any) {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { action, settings = {}, outputType = 'lesson-plan', files = [] } = body || {};

    // ─────────────────────────────────────────────────────────────
    // Special Action: Interactive Video & Quiz Studio (Edpuzzle style)
    // ─────────────────────────────────────────────────────────────
    if (action === 'interactive_video_quiz') {
      const {
        videoTitle = 'Educational Video',
        videoUrl = '',
        duration = 300,
        startTrim = 0,
        endTrim = 300,
        questionCount = 5,
        dokLevel = 'DOK 2',
        grade = 'Grade 8',
        subject = 'General Science',
        lang = 'ar',
        customPrompt = '',
        videoContext = '',
        videoTranscript = '',
      } = body;

      const isArabic = lang === 'ar';
      const effectiveDuration = Math.max(30, Math.floor(endTrim - startTrim));
      const count = Math.min(15, Math.max(2, Number(questionCount) || 5));

      const systemPrompt = isArabic
        ? `أنت كبير الخبراء التربويين في تصميم الفيديوهات التفاعلية التعليمية (Interactive Video Studio على غرار Edpuzzle و Wayground).
مهمتك المحورية: توليد عدد (${count}) أسئلة تفاعلية ذكية ومحكمة تربوياً ومطابقة 100% للمحتوى الحقيقي المعروض والمشروح داخل هذا الفيديو التعليمي بالتحديد.

قواعد الارتباط بمحتوى الفيديو:
1. الارتباط المباشر بموضوع الفيديو: يجب أن ترتبط الأسئلة ارتباطاً جوهرياً وحصرياً بالمفاهيم العلمية والشروحات والتجارب والأمثلة التي يطرحها الفيديو (${videoTitle}) في مادة (${subject}). ممنوع توليد أسئلة عامة أو سطحية لا صلة لها بالموضوع الدقيق.
2. التوزيع الزمني الدقيق (Timestamp Synchronization): وزّع الأسئلة بتدرج زمني منطقي متسلسل على طول مدة الفيديو بين الثانية ${Math.floor(startTrim + 10)} والثانية ${Math.floor(endTrim - 5)}. يجب أن يطرح كل سؤال في لحظة شرح المفهوم المتعلق به أو بعدها مباشرة.
3. نوع الأسئلة: استخدم حصراً القيم التالية لحقل "type": "mcq" (اختيار من متعدد بـ 4 خيارات دون كتابة كلمة صحيح داخل نص الخيار)، أو "true_false" (صواب وخطأ بخيارين ["صحيح", "خطأ"])، أو "open" (سؤال تفكير ناقد مفتوح).
4. التغذية الراجعة الفورية: لكل سؤال، قدّم شرحاً تعليمياً موجزاً ودقيقاً يوضح سبب الإجابة الصحيحة ويثري فهم الطالب بناءً على شرح الفيديو.
5. عمق المعرفة DOK: ${dokLevel} للمرحلة (${grade}).
6. يجب أن يكون الرد بهيئة JSON صحيحة 100% بالحقول التالية حصراً (لا تكتب "(صحيح)" داخل نصوص الخيارات أبداً):
{
  "summary": "ملخص تربوي مركز لأهم المفاهيم التي يغطيها الفيديو وأهدافه",
  "questions": [
    {
      "id": "q1",
      "timestamp": 45,
      "timeFormatted": "00:45",
      "type": "mcq",
      "question": "نص السؤال المرتبط بالدقيقة 00:45 من الفيديو بدقة...",
      "options": ["الخيار الأول", "الخيار الثاني", "الخيار الثالث", "الخيار الرابع"],
      "correctAnswer": "الخيار الأول",
      "explanation": "تغذية راجعة تربوية فورية...",
      "dokLevel": "${dokLevel}"
    }
  ]
}`
        : `You are an expert pedagogical designer for interactive educational videos (like Edpuzzle and Wayground).
Your mission: Generate exactly (${count}) rigorous, timestamped interactive questions that strictly relate to the ACTUAL educational content of this specific video.

Content Grounding Rules:
1. Strict Relevance: Questions MUST directly assess the specific topic, concepts, experiments, definitions, and explanations presented in this video (${videoTitle}) for (${subject}) at (${grade}). Avoid vague or generic questions.
2. Synchronized Timestamps: Distribute timestamps chronologically and evenly between ${Math.floor(startTrim + 10)}s and ${Math.floor(endTrim - 5)}s. Each question must appear at the logical moment the topic is discussed.
3. Clear Options & Types: The "type" field MUST strictly be one of "mcq" (4 distinct options, never append "(correct)" to option text), "true_false" (options: ["True", "False"]), or "open" (critical thinking open-ended question). Include an insightful feedback explanation for every question.
4. Target DOK Level: ${dokLevel}.
5. Return strict valid JSON with format:
{
  "summary": "Educational summary of the video concepts",
  "questions": [
    {
      "id": "q1",
      "timestamp": 45,
      "timeFormatted": "00:45",
      "type": "mcq",
      "question": "...",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": "Option A",
      "explanation": "...",
      "dokLevel": "${dokLevel}"
    }
  ]
}`;

      let extraContentContext = '';
      if (videoContext && videoContext.trim()) {
        extraContentContext += isArabic
          ? `\nمعلومات وتفاصيل المحتوى المتاح عن الفيديو:\n${videoContext.trim()}\n`
          : `\nAvailable video details & context:\n${videoContext.trim()}\n`;
      }
      if (videoTranscript && videoTranscript.trim()) {
        extraContentContext += isArabic
          ? `\nالنص المفرغ أو المحاور الأساسية للشرح:\n${videoTranscript.trim().slice(0, 3000)}\n`
          : `\nVideo transcript or key discussion points:\n${videoTranscript.trim().slice(0, 3000)}\n`;
      }

      const userPrompt = isArabic
        ? `بيانات الفيديو التعليمي للتحليل وتوليد الأسئلة:
- عنوان الفيديو والموضوع: ${videoTitle}
- المادة والمرحلة: ${subject} - ${grade}
- الرابط أو المعرف: ${videoUrl}
- مدة العرض الفعالة: ${effectiveDuration} ثانية (النطاق: ${Math.floor(startTrim)} ثانية إلى ${Math.floor(endTrim)} ثانية)
- عدد الأسئلة المطلوبة: ${count}
- عمق المعرفة المطلوب: ${dokLevel}
${extraContentContext ? `${extraContentContext}` : ''}
${customPrompt ? `- توجيهات إضافية من المعلم: ${customPrompt}` : ''}

تنبيه إلزامي: احرص أن تكون كل الأسئلة متمحورة بدقة حول "${videoTitle}" والمفاهيم العلمية التخصصية المرتبطة بها في ${subject}. أخرج النتيجة بصيغة JSON فقط:`
        : `Educational Video Information for Quiz Generation:
- Video Title & Subject Topic: ${videoTitle}
- Subject & Grade: ${subject} - ${grade}
- Video URL / ID: ${videoUrl}
- Effective Video Duration: ${effectiveDuration}s (Trim range: ${Math.floor(startTrim)}s - ${Math.floor(endTrim)}s)
- Questions count: ${count}
- DOK Depth: ${dokLevel}
${extraContentContext ? `${extraContentContext}` : ''}
${customPrompt ? `- Teacher instructions: ${customPrompt}` : ''}

Mandatory: All questions must be strictly aligned with "${videoTitle}" and key concepts in ${subject}. Output valid JSON only:`;

      // 1. Primary Engine: Google Gemini Flash with native JSON mode & automatic fallback
      let lastVideoErr: any = null;
      try {
        const geminiRes = await callGemini(
          [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
          { fast: true, responseMimeType: 'application/json' }
        );
        const text = geminiRes.text || '{}';
        const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim();
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        const jsonToParse = jsonMatch ? jsonMatch[0] : cleaned;
        const parsed = JSON.parse(jsonToParse);
        if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
          throw new Error('AI returned empty questions array');
        }

        const stripHint = (val: any) =>
          String(val ?? '')
            .replace(/\s*\((?:صحيح|إجابة صحيحة|الإجابة الصحيحة|correct|correct answer)\)\s*/gi, '')
            .trim();

        const formatSec = (sec: number) => {
          const safe = Math.max(0, Math.floor(sec));
          const m = Math.floor(safe / 60);
          const s = safe % 60;
          return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        };

        const minTs = Math.floor(Number(startTrim) || 0);
        const maxTs = Math.max(minTs + 5, Math.floor(Number(endTrim) || Number(duration) || 300));
        const tfDefaults = isArabic ? ['صحيح', 'خطأ'] : ['True', 'False'];

        const normalizedQuestions = parsed.questions.map((q: any, idx: number) => {
          const rawType = String(q?.type || 'mcq').toLowerCase().trim();
          const type: 'mcq' | 'true_false' | 'open' =
            rawType === 'true_false' || rawType === 'true/false' || rawType === 'tf' || rawType === 'boolean'
              ? 'true_false'
              : rawType === 'mcq' || rawType === 'multiple_choice'
                ? 'mcq'
                : 'open';

          const rawTs = Number(q?.timestamp);
          const fallbackTs = Math.floor(minTs + ((idx + 1) * (maxTs - minTs)) / (parsed.questions.length + 1));
          const timestamp = Number.isFinite(rawTs) ? Math.min(maxTs, Math.max(minTs, Math.floor(rawTs))) : fallbackTs;

          let options: string[] = Array.isArray(q?.options)
            ? q.options.map((opt: any) => stripHint(opt)).filter(Boolean)
            : [];
          let correctAnswer = stripHint(q?.correctAnswer ?? '');

          if (type === 'true_false') {
            if (options.length !== 2) {
              options = [...tfDefaults];
            }
            const lowerAns = correctAnswer.toLowerCase();
            if (lowerAns === 'true' || lowerAns === 'صحيح' || lowerAns === 'صواب' || lowerAns === 'صح') {
              correctAnswer = options[0];
            } else if (lowerAns === 'false' || lowerAns === 'خطأ') {
              correctAnswer = options[1];
            } else if (!options.includes(correctAnswer)) {
              correctAnswer = options[0];
            }
          } else if (type === 'mcq' && options.length > 0 && !options.includes(correctAnswer)) {
            const matched = options.find((opt) => opt.toLowerCase() === correctAnswer.toLowerCase());
            correctAnswer = matched || options[0];
          }

          return {
            id: String(q?.id || `q${idx + 1}`),
            timestamp,
            timeFormatted: formatSec(timestamp),
            type,
            question: String(q?.question || '').trim(),
            options,
            correctAnswer,
            explanation: String(q?.explanation || '').trim(),
            dokLevel: String(q?.dokLevel || dokLevel),
          };
        });

        return res.status(200).json({
          success: true,
          engine: geminiRes.engine || 'gemini',
          model: geminiRes.model,
          summary: String(parsed.summary || '').trim(),
          questions: normalizedQuestions,
        });
      } catch (geminiErr: any) {
        lastVideoErr = geminiErr;
        console.warn('[Interactive Video] Primary generation failed:', geminiErr?.message || geminiErr);
      }

      const { status, message } = formatApiError(lastVideoErr);
      return res.status(status).json({
        error: message || (isArabic ? 'تعذر توليد الأسئلة التفاعلية للفيديو.' : 'Failed to generate video questions.'),
        details: lastVideoErr?.attemptErrors?.join(' | ') || lastVideoErr?.message,
      });
    }

    let prompt = buildBasePrompt(settings, outputType);
    const isAr = settings.contentLanguage === 'ar';
    let wasTruncated = false;

    // Cap giant sourceText if pasted directly
    if (typeof settings?.sourceText === 'string' && settings.sourceText.length > 28000) {
      wasTruncated = true;
    }

    // 1. Process files with text content (Word .docx, PowerPoint .pptx, PDF text, Text .txt, etc.)
    if (Array.isArray(files) && files.length > 0) {
      const textFiles = files.filter((f: any) => f.textContent && f.textContent.trim().length > 0);
      if (textFiles.length > 0) {
        prompt += isAr
          ? `\n\n📚 مستندات وملفات مصدرية مرفقة من المعلم (Word / PowerPoint / PDF / Text):
قاعدة إلزامية حول الملفات المرفقة: هذه الملفات هي المصدر الأساسي للدرس أو الاختبار. اعتمد عليها كلياً في استخراج المفاهيم والأمثلة والأسئلة والتطبيقات:\n`
          : `\n\n📚 ATTACHED SOURCE DOCUMENTS & MATERIALS (Word / PowerPoint / PDF / Text):
Strict rule: Use the attached content below as the primary reference for this generation:\n`;

        const MAX_PER_FILE_CHARS = 24000;
        const MAX_TOTAL_FILES_CHARS = 32000;
        let remainingBudget = MAX_TOTAL_FILES_CHARS;

        textFiles.forEach((file: any, idx: number) => {
          const fileTypeLabel = (file.type || 'DOCUMENT').toUpperCase();
          const rawContent = (file.textContent || '').trim();
          const allowedChars = Math.min(MAX_PER_FILE_CHARS, Math.max(0, remainingBudget));

          if (allowedChars <= 0) {
            wasTruncated = true;
            return;
          }

          let safeContent = rawContent;
          if (rawContent.length > allowedChars) {
            wasTruncated = true;
            safeContent =
              rawContent.slice(0, allowedChars) +
              '\n[... تم تحليل الجزء الأساسي من الملف لضمان سرعة التوليد ...]';
          }
          remainingBudget -= Math.min(rawContent.length, allowedChars);
          prompt += `\n--- ملف ${idx + 1} [${fileTypeLabel}]: ${file.name} ---\n${safeContent}\n`;
        });

        if (!settings.lessonTitle?.trim()) {
          prompt += isAr
            ? `\n⚠️ ملاحظة: لم يكتب المعلم عنواناً منفصلاً، لذا استنبط عنوان وموضوع المحتوى بدقة تامة من الملفات المرفقة أعلاه حصراً.`
            : `\n⚠️ Note: No separate title was entered; derive the exact topic strictly from the attached files above.`;
        }
      }
    }

    // 2. Process binary files (PDFs and Images) passed to Gemini inlineData
    const binaryMediaFiles = Array.isArray(files)
      ? files.filter(
          (f: any) =>
            f.base64 &&
            (f.type === 'image' ||
              f.type === 'pdf' ||
              f.mimeType?.startsWith('image/') ||
              f.mimeType === 'application/pdf')
        )
      : [];

    // Re-anchor teacher custom prompt at the very end when source files are attached so long files never override teacher directives
    if (
      settings.teacherPrompt?.trim() &&
      ((Array.isArray(files) && files.length > 0) || binaryMediaFiles.length > 0)
    ) {
      prompt += isAr
        ? `\n\n🎯 تذكير حاسم بتوجيه المعلم الخاص (يُنفَّذ بأولوية مطلقة على الملفات المرفقة): "${settings.teacherPrompt.trim()}"`
        : `\n\n🎯 FINAL HIGH-PRIORITY REMINDER — Teacher Custom Request (must be strictly fulfilled using the attached material): "${settings.teacherPrompt.trim()}"`;
    }

    // 3. Smart Context & Linguistic Quality Routing:
    // - Long prompts (> 12,000 chars) bypass Groq completely to prevent 413 & save latency.
    // - Arabic Language, Quran, Islamic Studies, and Arabic assessments route directly to Gemini
    //   because small Groq models hallucinate Classical Arabic grammar (e.g., الأسماء الخمسة، النحو، الإعراب، التجويد).
    // - Arabic Language assessments use LOW thinking on Gemini for strict grammatical self-verification.
    const isLargePrompt = prompt.length > GROQ_MAX_PROMPT_CHARS;
    const subjectDomain = detectSubjectDomain(settings.subject);
    const isAssessmentOutput = ['quiz', 'qti-exam', 'standardized-test', 'worksheet'].includes(outputType);
    const requiresGeminiArabicMastery =
      subjectDomain === 'arabic' ||
      subjectDomain === 'quran' ||
      subjectDomain === 'islamic' ||
      (isAr && isAssessmentOutput);
    const needsDeepArabicGrammarCheck = isAr && subjectDomain === 'arabic' && isAssessmentOutput;
    const geminiOpts: { fast: boolean; preferGemini: boolean; model?: string; thinkingLevel?: 'LOW' | 'MEDIUM' } = {
      fast: true,
      preferGemini: isLargePrompt || requiresGeminiArabicMastery,
      ...(needsDeepArabicGrammarCheck ? { thinkingLevel: 'LOW' } : {}),
    };

    let response;
    if (binaryMediaFiles.length > 0) {
      const parts: any[] = [];
      binaryMediaFiles.forEach((media: any) => {
        const cleanBase64 = media.base64?.replace(/^data:[^;]+;base64,/, '') || '';
        if (cleanBase64) {
          parts.push({
            inlineData: {
              mimeType: media.mimeType || (media.type === 'pdf' ? 'application/pdf' : 'image/png'),
              data: cleanBase64,
            },
          });
        }
      });
      parts.push({ text: prompt });
      response = await callGemini(parts, { ...geminiOpts, preferGemini: true });
    } else {
      response = await callGemini(prompt, geminiOpts);
    }

    const text = response.text || '';
    const rawHtmlContent = extractHtml(text);
    const shouldAlignMcqOnly =
      (outputType === 'quiz' || outputType === 'qti-exam') &&
      settings.questionFormat !== 'mixed';
    const htmlContent = shouldAlignMcqOnly
      ? alignMcqTableAndAnswerKey(rawHtmlContent, isAr)
      : rawHtmlContent;
    const institutionHeader = getInstitutionHeader(settings, outputType);

    const direction = isAr ? 'rtl' : 'ltr';
    const alignment = isAr ? 'right' : 'left';
    const extraClass = outputType === 'lesson-plan' ? ' sahlah-lesson-plan' : '';

    const fullHtml = `<div class="rte-content${extraClass}" dir="${direction}" lang="${settings.contentLanguage || 'ar'}" style="direction: ${direction}; text-align: ${alignment}; font-family: inherit;">${institutionHeader}${htmlContent}</div>`;

    const titlePrefix =
      outputType === 'worksheet'
        ? (isAr ? 'ورقة عمل تفاعلية' : 'Interactive Worksheet')
        : outputType === 'slides'
        ? (isAr ? 'عرض شرائح تعليمي' : 'Slide Deck')
        : outputType === 'quiz'
        ? (isAr ? 'اختبار قصير' : 'Short Quiz')
        : outputType === 'qti-exam'
        ? (isAr ? 'امتحان بلوم الشامل' : 'Comprehensive Bloom Exam')
        : outputType === 'standardized-test'
        ? (isAr ? 'اختبار معياري / تشخيصي' : 'Benchmark Assessment')
        : outputType === 'performance-task'
        ? (isAr ? 'مهمة أدائية ومشروع PBL' : 'Performance Task & PBL Project')
        : (isAr ? 'خطة درس معتمدة' : 'Approved Lesson Plan');

    const title = settings.lessonTitle
      ? `${titlePrefix} - ${settings.lessonTitle}`
      : `${titlePrefix} - ${settings.subject || ''} - ${settings.grade || ''}`;

    let qtiXml = '';
    const xmlMatch = text.match(/<div id="qti-xml-payload"[^>]*>([\s\S]*?)<\/div>/i);
    if (xmlMatch && xmlMatch[1]) {
      qtiXml = xmlMatch[1].replace(/^<!\[CDATA\[/i, '').replace(/\]\]>$/i, '').trim();
    }

    const notice = wasTruncated
      ? (isAr
          ? 'تم تحليل الجزء الأساسي من الملف لضمان سرعة التوليد'
          : 'Core content of the file was analyzed to ensure fast generation.')
      : undefined;

    return res.status(200).json({
      contentHtml: fullHtml,
      html: fullHtml,
      title,
      qtiXml,
      engine: response.engine,
      model: response.model,
      truncated: wasTruncated,
      ...(notice ? { notice } : {}),
    });
  } catch (error: any) {
    console.error('executeGenerate error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({
      error: message,
      details: error?.attemptErrors?.join(' | ') || error?.message,
    });
  }
}

// Handler for Question-to-QTI Converter
export async function executeConvertQti(req: any, res: any) {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { rawText = '', lmsTarget = 'sahlah_cypher', title = 'اختبار مستورد', subject = '', grade = '' } = body || {};

    if (!rawText.trim()) {
      return res.status(400).json({ error: 'يرجى لصق نص الأسئلة المراد تحويلها.' });
    }

    const hasArabic = /[\u0600-\u06FF]/.test(rawText);
    const lmsDirective = getLmsXmlSchemaDirective(lmsTarget, hasArabic);

    const prompt = `أنت مهندس اختبارات وأنظمة تعليمية خبير في معايير IMS QTI لمنصات LMS (أكاديمية سهلة Cypher، ومدارس الفرقان Canvas).
أمامك نص أسئلة كتبها أو نسخها المعلم${subject ? ` لمادة (${subject})` : ''}${grade ? ` — الصف (${grade})` : ''}:

"""
${rawText}
"""

المطلوب بدقة متناهية:
1. استخرج وحوّل جميع الأسئلة الموجودة في النص حرفياً وبنفس لغة النص الأصلية (عربية كانت أو إنجليزية أو معادلات رياضية) دون اختراع أسئلة غير موجودة ودون حذف أي سؤال:
   - نص السؤال كاملاً وواضحاً بصياغة سليمة (وبدون فرض تشكيل ثقيل على النصوص الإنجليزية أو الرموز الرياضية).
   - الخيارات الأربعة (أ، ب، ج، د أو A, B, C, D) بدقة كما وردت في النص (أو صواب/خطأ إذا كان السؤال صواباً وخطأ).
   - تحديد الإجابة الصحيحة الصريحة بدقة تامة (مع التحقق العلمي الصارم من صحتها).
   - درجة السؤال (الافتراضي: 1 درجة ما لم تُحدد درجة أخرى في النص).
   - تعليل علمي/تربوي موجز لسبب صحة الإجابة.

2. إخراج المخرجين معاً:
   - المخرج الأول: جدول HTML منسق وأنيق لمعاينة الأسئلة ومراجعتها (رقم السؤال | نص السؤال | الخيارات مع تمييز الإجابة الصحيحة باللون الأخضر | التعليل | الدرجة).
   - المخرج الثاني: كود QTI XML صالح تماماً ومطابق لمعايير المنصة المستهدفة (${lmsTarget}) ومغلف داخل:
   <div id="qti-xml-payload" style="display:none;"><![CDATA[
   <!-- كود XML الصالح هنا -->
   ]]></div>

${lmsDirective}

أخرج كود HTML فقط بدون أسوار markdown (\`\`\`html).`;

    const response = await callGemini(prompt, {
      fast: true,
      preferGemini: prompt.length > GROQ_MAX_PROMPT_CHARS,
    });
    const text = response.text || '';
    const cleanedHtml = extractHtml(text);

    // Extract XML payload
    let qtiXml = '';
    const xmlMatch = cleanedHtml.match(/<div id="qti-xml-payload"[^>]*>([\s\S]*?)<\/div>/i);
    if (xmlMatch && xmlMatch[1]) {
      qtiXml = xmlMatch[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/, '$1').trim();
    }

    return res.status(200).json({
      previewHtml: cleanedHtml,
      qtiXml: qtiXml || '<!-- تم تضمين الأسئلة في المعاينة أعلاه -->',
      title: title || `اختبار QTI - ${subject} ${grade}`.trim(),
    });
  } catch (error: any) {
    console.error('executeConvertQti error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}

// Advisor Prompt constants
const ADVISOR_PROMPT_AR = `أنت "المستشار التربوي الذكي" لأكاديمية سهلة الدولية ومدرسة الفرقان العالمية.
دورك تقديم استشارات دقيقة وعملية للمعلمين في:
- استراتيجيات التدريس الحديثة (التعلم النشط، الصف المقلوب، الاستقصاء، التمايز الحقيقي).
- إدارة الصف وضبط السلوك والدافعية وتصميم الأنشطة والمشاريع.
- صياغة الأسئلة وفق مستويات بلوم وعمق المعرفة DOK وبنوك الأسئلة.
- تعليم اللغة العربية للناطقين بغيرها (AFL) وكافة المواد الدراسية الأخرى.
كن داعماً، مهنياً، ومباشراً؛ أجب بدقة عما يسأله المعلم تحديداً، وقدّم أمثلة عملية قابلة للتطبيق الفوري بلغة عربية فصحى واضحة وسلسة.`;

const ADVISOR_PROMPT_EN = `You are the "Smart Pedagogical Advisor" for Sahlah Academy and Al-Furqan School.
Provide practical, accurate pedagogical guidance on active learning, differentiation, assessment design, classroom management, and curriculum enrichment.
Directly answer the teacher's exact question with concrete, classroom-ready examples.`;

export async function executeAdvisor(req: any, res: any) {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { history = [], newMessage, lang = 'ar' } = body || {};
    const isAr = lang === 'ar';
    const systemPrompt = isAr ? ADVISOR_PROMPT_AR : ADVISOR_PROMPT_EN;
    const userTag = isAr ? 'المعلم' : 'Teacher';
    const advisorTag = isAr ? 'المستشار' : 'Advisor';

    const promptParts: string[] = [systemPrompt];
    (history || []).forEach((msg: any) => {
      const roleTag = msg.role === 'user' ? userTag : advisorTag;
      promptParts.push(`${roleTag}: ${msg.content}`);
    });
    promptParts.push(`${userTag}: ${newMessage}\n${advisorTag}:`);

    const fullPrompt = promptParts.join('\n\n');
    const response = await callGemini(fullPrompt, { fast: true });

    return res.status(200).json({ text: response.text || '' });
  } catch (error: any) {
    console.error('executeAdvisor error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}

export async function executeRubric(req: any, res: any) {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const {
      subject,
      grade,
      assignmentTitle,
      maxScore,
      lang = 'ar',
      imageFile,
      customCriteriaText,
    } = body || {};
    const isAr = lang !== 'en';
    const total = Number(maxScore) || 20;

    let prompt = '';
    if (isAr) {
      prompt = `أنت كبير خبراء القياس والتقويم التربوي في أكاديمية سهلة الدولية ومدارس الفرقان العالمية.
مهمتك: صياغة "سلم تقدير لفظي تحليلي احترافي (Analytic Grading Rubric)" مخصص بدقة للمادة والتكليف التالي:
- المادة الدراسية: ${subject || 'مادة دراسية'}
- الصف الدراسي: ${grade || 'غير محدد'}
- موضوع التكليف أو السؤال: ${assignmentTitle || 'تكليف تعليمي'}
- الدرجة الكلية المستحقة: ${total} درجة.`;

      if (imageFile && imageFile.base64) {
        prompt += `\n\n📌 هام جداً: رفع المعلم صورة ورقة الأسئلة / التكليف المرفقة. اقرأ نص الأسئلة والمطالب الموجودة على الورقة بدقة تامة، وابنِ سلم التقدير ليعبّر حرفياً عن أسئلة وعناصر هذه الورقة.`;
      }

      if (customCriteriaText && customCriteriaText.trim()) {
        prompt += `\n\n📌 معطيات ومعايير المعلم الخاصة (تُنفَّذ بأولوية مطلقة):\n"""\n${customCriteriaText.trim()}\n"""\nصغ ونظّم هذه المعايير التي حددها المعلم داخل جدول سلم التقدير، مع ضبط أوزانها لتطابق ${total} درجة تماماً، وكتابة مؤشرات أداء واضحة لكل مستوى.`;
      }

      prompt += `\n\nالقواعد الإلزامية (100%):
1. صغ 4 إلى 5 معايير تقييم نوعية دقيقة تلائم طبيعة مادة (${subject || 'المادة'}) وموضوع التكليف (${assignmentTitle || 'التكليف'}) تحديداً.
2. حدد الدرجة القصوى لكل معيار بحيث يكون مجموعها مساوياً لـ ${total} درجة تماماً بلا زيادة ولا نقصان.
3. صغ 4 مستويات أداء لكل معيار:
   - متميز (100% من الدرجة): أداء إبداعي متقن خالٍ من الثغرات.
   - متقدم (جيد جداً / 75-80%): أداء سليم مع ملاحظات ثانوية لا تؤثر على الجوهر.
   - مقبول (نامٍ / 50-60%): أداء حقق الحد الأدنى مع وجود أخطاء واضحة.
   - بحاجة لدعم (أقل من 50%): قصور وضعف ظاهر يتطلب برنامجاً علاجياً.
4. اكتب كل معيار بمؤشرات إجرائية واقعية وملموسة قابلة للقياس، بلغة عربية فصحى واضحة ومباشرة.
5. صغ الجدول في هيكل HTML رسمي أنيق (#1e3a8a، #0f172a، #f8fafc) بدون أي كتل ماركداون (\`\`\` أو ###). ابدأ بـ <table... فوراً.`;
    } else {
      prompt = `You are a master educational measurement and assessment specialist for Sahlah Academy and Al-Furqan School.
Generate a comprehensive Analytic Grading Rubric strictly tailored to:
- Subject: ${subject || 'General'}
- Grade: ${grade || 'Unspecified'}
- Assignment: ${assignmentTitle || 'Written Task'}
- Total Marks: ${total} points.`;

      if (imageFile && imageFile.base64) {
        prompt += `\n\nNote: The user uploaded the question paper image. Inspect the image content and tailor the rubric directly to the questions shown on paper.`;
      }
      if (customCriteriaText && customCriteriaText.trim()) {
        prompt += `\n\nTeacher Custom Criteria (HIGHEST PRIORITY):\n"""\n${customCriteriaText.trim()}\n"""\nIncorporate these exact teacher criteria into the rubric table, calibrating weights to sum to ${total} points.`;
      }
      prompt += `\n\nRequirements:
1. 4-5 domain-specific criteria aligned strictly to ${subject || 'the subject'} and "${assignmentTitle || 'the task'}" with exact point allocation summing to ${total}.
2. 4 Performance levels (Exemplary, Proficient, Developing, Beginning) with clear behavioral descriptors.
3. Output clean, elegant HTML table directly without markdown fences.`;
    }

    let contents: any = prompt;
    if (imageFile && imageFile.base64) {
      const cleanBase64 = imageFile.base64.replace(/^data:image\/[a-z]+;base64,/, '');
      contents = [
        prompt,
        {
          inlineData: {
            mimeType: imageFile.mimeType || 'image/jpeg',
            data: cleanBase64,
          },
        },
      ];
    }

    const response = await callGemini(contents, { fast: true, preferGemini: Boolean(imageFile?.base64) });
    const rubric = extractHtml(response.text || '');
    return res.status(200).json({ rubric });
  } catch (error: any) {
    console.error('executeRubric error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}

export async function executeGrade(req: any, res: any) {
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const { imageFile, context } = body || {};
    const { subject, grade, assignmentTitle, rubricOrModelAnswer, maxScore = 20, lang = 'ar' } = context || {};
    const isAr = lang !== 'en';

    if (!imageFile || !imageFile.base64) {
      return res.status(400).json({ error: 'ملف الصورة غير موجود أو تالف.' });
    }

    const cleanBase64 = imageFile.base64.replace(/^data:image\/[a-z]+;base64,/, '');
    const domain = detectSubjectDomain(subject || '');
    const errorCategoryAr =
      domain === 'math'
        ? 'حسابية، خطوات حل، تطبيق قوانين، وحدات قياس'
        : domain === 'science'
        ? 'علمية، مفاهيمية، معادلات أو وحدات قياس، تفسير علمي'
        : domain === 'islamic'
        ? 'مفاهيمية، أحكام شرعية، دقة الاستشهاد والأدلة'
        : domain === 'arabic'
        ? 'نحوية، إملائية، أسلوبية، تعبيرية'
        : 'مفاهيمية، منهجية، دقة الإجابة، ولغوية';

    const prompt = isAr
      ? `أنت رئيس لجان التصحيح والقياس التربوي في أكاديمية سهلة الدولية ومدارس الفرقان، وخبير متخصص في مادة (${subject || 'المادة المحددة'}).
أمامك صورة حقيقية لإجابة طالب مكتوبة بخط اليد.
بيانات التكليف:
- المادة: ${subject || 'غير محددة'}
- الصف: ${grade || 'غير محدد'}
- عنوان التكليف: ${assignmentTitle || 'ورقة إجابة طالب'}
- الدرجة القصوى: ${maxScore} درجة.
${rubricOrModelAnswer ? `\n📌 سلم التقدير والمعايير المرجعية الملزمة للتصحيح:\n${rubricOrModelAnswer}\nقاعدة صارمة: التزم التزاماً حرفياً بمعايير ودرجات هذا السلم في رصد الدرجات.\n` : ''}

المطلوب إخراج "تقرير تقييم وتصحيح تربوي رسمي شامل" بكود HTML نظيف وأنيق (#1e3a8a، #0f172a، #10b981، #f8fafc) يتضمن:
1. صندوق النتيجة العامة: الدرجة المستحقة من ${maxScore}، النسبة المئوية، والتقدير اللفظي (متميز / متقدم / مقبول / بحاجة لدعم).
2. تفريغ نص إجابة الطالب المكتوبة بخط اليد: اكتب ما خطّه الطالب كما هو بأمانة داخل صندوق منسق.
3. جدول رصد درجات سلم التقدير (Rubric Score Breakdown):
   - جدول بأربعة أعمدة: (المعيار | الدرجة القصوى | درجة الطالب | التعليل والشواهد من الورقة).
4. جدول رصد وتصويب الأخطاء (${errorCategoryAr}):
   - أعمدة: (الخطأ كما كتبه الطالب | الصواب النموذجي | القاعدة العلمية والتعليل).
5. التغذية الراجعة النوعية:
   - ✨ أبرز نقاط القوة والتميز في إجابة الطالب.
   - 🎯 فرص التحسين وخطة التطوير العلاجية للطالب.

أخرج كود HTML فقط بدون أي كتل ماركداون (\`\`\` أو ###).`
      : `You are the lead educational grading expert for Sahlah Academy and Al-Furqan School, specializing in ${subject || 'the assigned subject'}.
Evaluate this student handwritten submission against the criteria:
- Subject: ${subject || 'Unspecified'}
- Grade: ${grade || 'Unspecified'}
- Assignment: ${assignmentTitle || 'Student Submission'}
- Max Score: ${maxScore}
${rubricOrModelAnswer ? `- Reference Rubric (strictly follow weights & criteria):\n${rubricOrModelAnswer}` : ''}
Generate a comprehensive, formal grading report in clean HTML including:
1. Overall Score Box (${maxScore} max, percentage, and achievement level).
2. Complete verbatim transcription of student's handwriting.
3. Rubric Breakdown Table (Criterion, Max Score, Earned Score, Justification with evidence from the paper).
4. Subject-Specific Error Analysis & Correction Table (Student Error, Correct Form, Concept/Rule).
5. Actionable Strengths and Next Steps.
Return clean HTML only without markdown fences.`;

    const response = await callGemini(
      [
        {
          inlineData: {
            mimeType: imageFile.mimeType || 'image/png',
            data: cleanBase64,
          },
        },
        { text: prompt },
      ],
      { fast: true, preferGemini: true }
    );

    const html = extractHtml(response.text || '');
    return res.status(200).json({ html });
  } catch (error: any) {
    console.error('executeGrade error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}

/**
 * Academic Smart Translation of generated educational HTML content.
 * Strict conditions:
 * - Translates academic text between Arabic and English.
 * - 100% preserves HTML tag structure (<table>, <ul>, <ol>, <p>, <span>, classes, attributes).
 * - No markdown wrapping fences.
 * - Handles correct dir (rtl for ar, ltr for en) on the root container.
 */
export async function executeTranslate(req: any, res: any) {
  try {
    const body = req.body || {};
    const { htmlContent, targetLang = 'en' } = body;

    if (!htmlContent || typeof htmlContent !== 'string' || !htmlContent.trim()) {
      return res.status(400).json({ error: 'محتوى HTML للترجمة مطلوب وغير موجود.' });
    }

    const isTargetAr = targetLang === 'ar';
    const { sanitized: sanitizedHtml, placeholders } = stripBase64ImagesForAi(htmlContent);

    const systemPrompt = isTargetAr
      ? `أنت مترجم أكاديمي وتربوي متخصص في ترجمة المناهج والمواد التعليمية والاختبارات والخطط الدراسية.
مهمتك: ترجمة محتوى كود الـ HTML التالي بدقة أكاديمية عالية إلى اللغة العربية المعاصرة مع ضبط المصطلحات التربوية والعلمية.

شروط صارمة:
1. الحفاظ التام على جميع وسوم الـ HTML بلا استثناء (<table>، <thead>، <tbody>، <tr>، <th>، <td>، <ul>، <ol>، <li>، <p>، <h1>-<h6>، style، class، id) وأي رموز مؤقتة مثل __AI_IMG_DATA_0__ كما هي حرفياً دون تعديل.
2. لا تغيّر أي مسارات أو خصائص تقنية (attributes).
3. اضبط اتجاه الحاوية الرئيسية إلى dir="rtl" والمحاذاة لليمين text-align: right حيثما كان مناسباً.
4. ترجم فقط النصوص الظاهرة للقارئ وعناوين الأسئلة والخيارات والجداول، دون حذف أي جزء من المحتوى.
5. ممنوع إضافة أي كتل ماركداون (\`\`\`html أو \`\`\`). أخرج كود HTML النقي فقط.`
      : `You are an expert academic and educational translator specializing in K-12 curricula, lesson plans, rubrics, presentations, worksheets, and assessment banks.
Your task: Translate the provided educational HTML content accurately into standard academic English.

STRICT REQUIREMENTS:
1. STRICTLY PRESERVE all HTML tag structures, elements, attributes, and any placeholder tokens like __AI_IMG_DATA_0__ verbatim without alteration.
2. Do NOT change technical attributes, IDs, or structural markup.
3. Update top container attributes to dir="ltr" and text-align: left where appropriate for English readability.
4. Translate ONLY the visible human-readable academic text, headings, prompts, options, table contents, and questions without omitting any section.
5. ABSOLUTELY NO markdown code blocks or fences (no \`\`\`html or \`\`\`). Return pure, valid HTML only starting from the very first character.`;

    const fullPrompt = `${systemPrompt}\n\nHere is the HTML code to translate to ${isTargetAr ? 'Arabic' : 'English'}:\n\n${sanitizedHtml}`;

    const response = await callGemini(fullPrompt, {
      fast: true,
      preferGemini: fullPrompt.length > GROQ_MAX_PROMPT_CHARS,
    });

    let translatedHtml = extractHtml(response.text || '');
    translatedHtml = translatedHtml
      .replace(/^```html\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    translatedHtml = restoreBase64Images(translatedHtml, placeholders);

    return res.status(200).json({
      success: true,
      translatedHtml,
      targetLang,
    });
  } catch (error: any) {
    console.error('executeTranslate error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}

/**
 * Voice-to-Lesson Handler:
 * Parses spoken teacher ideas (e.g. "أريد خطة لدرس عن الانقسام الميتوزي للصف التاسع...")
 * extracts curriculum metadata, and optionally generates the complete official lesson plan immediately.
 */
export async function executeVoiceToLesson(req: any, res: any) {
  const startTime = Date.now();
  try {
    const body = req.body || {};
    const {
      voiceTranscript,
      audioBase64,
      audioMimeType = 'audio/webm',
      transcribeOnly = false,
      autoGenerate = true,
      targetSubject,
      targetGrade,
      institution = 'sahlah',
      contentLanguage = 'ar',
    } = body;

    console.log(
      `[VoiceToLesson] Request received: autoGenerate=${autoGenerate}, transcribeOnly=${transcribeOnly}, hasAudio=${Boolean(audioBase64)}, transcriptLen=${voiceTranscript?.length || 0}`
    );

    let activeTranscript = (typeof voiceTranscript === 'string' ? voiceTranscript : '').trim();

    // 1. Primary Engine for Voice: Groq whisper-large-v3 for instantaneous Arabic transcription (< 1 sec)
    if (audioBase64 && !activeTranscript) {
      const groqKey = getGroqApiKey();
      if (groqKey) {
        const whisperStart = Date.now();
        try {
          console.log('[VoiceToLesson] Dispatching audio to Groq whisper-large-v3...');
          const groq = new Groq({ apiKey: groqKey });
          const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '');
          const audioBuffer = Buffer.from(cleanBase64, 'base64');
          const ext = audioMimeType.includes('wav')
            ? 'wav'
            : audioMimeType.includes('mp3')
            ? 'mp3'
            : audioMimeType.includes('m4a')
            ? 'm4a'
            : audioMimeType.includes('ogg')
            ? 'ogg'
            : 'webm';

          const audioFile = await toFile(audioBuffer, `recording.${ext}`, {
            type: audioMimeType || 'audio/webm',
          });

          const transcription = await groq.audio.transcriptions.create({
            file: audioFile,
            model: 'whisper-large-v3',
            language: contentLanguage === 'ar' ? 'ar' : undefined,
            response_format: 'json',
            temperature: 0.0,
          });

          activeTranscript = (transcription.text || '').trim();
          console.log(
            `[VoiceToLesson] Groq whisper-large-v3 completed in ${Date.now() - whisperStart}ms (${activeTranscript.length} chars): ${activeTranscript.slice(0, 60)}...`
          );
        } catch (whisperErr: any) {
          console.warn('[VoiceToLesson] Groq whisper-large-v3 error, falling back to Gemini audio:', whisperErr?.message);
        }
      }

      // Secondary Fallback for Audio: Gemini Multimodal Audio Transcription
      if (!activeTranscript) {
        try {
          console.log('[VoiceToLesson] Running Gemini audio transcription fallback...');
          const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '');
          const geminiTrans = await callGemini([
            {
              inlineData: {
                mimeType: audioMimeType || 'audio/webm',
                data: cleanBase64,
              },
            },
            {
              text:
                contentLanguage === 'ar'
                  ? 'فرغ هذا التسجيل الصوتي بدقة تامة إلى نص عربي فصيح بدون أي مقدمات أو تعليق.'
                  : 'Transcribe this audio recording accurately into text without any preamble or commentary.',
            },
          ]);
          activeTranscript = (geminiTrans.text || '').trim();
          console.log(`[VoiceToLesson] Gemini audio fallback completed: ${activeTranscript.slice(0, 60)}...`);
        } catch (geminiAudioErr: any) {
          console.warn('[VoiceToLesson] Gemini audio fallback failed:', geminiAudioErr?.message);
        }
      }
    }

    // If client only requested transcription without generating lesson plan
    if (transcribeOnly) {
      if (!activeTranscript) {
        return res.status(400).json({ error: 'تعذر تفريغ التسجيل الصوتي، يرجى المحاولة مرة أخرى أو التحقق من وضوح الصوت.' });
      }
      return res.status(200).json({ success: true, transcript: activeTranscript });
    }

    if (!activeTranscript) {
      return res.status(400).json({ error: 'النص الصوتي المفرغ غير موجود أو فارغ. يرجى تسجيل الصوت أو كتابة الأفكار.' });
    }

    const isAr = contentLanguage === 'ar';

    // 2. Fast Structured NLP Parsing (Unbiased extraction from voice transcript)
    let parsed: any = {
      subject: targetSubject || '',
      grade: targetGrade || '',
      lessonTitle: activeTranscript.slice(0, 60).trim(),
      duration: isAr ? '45 دقيقة' : '45 min',
      keyActivities: activeTranscript,
    };

    const parseStart = Date.now();
    try {
      const parserPrompt = `You are a precise educational metadata extractor.
Analyze this teacher's spoken request carefully:
"""
${activeTranscript}
"""
Extract the EXACT subject, grade level, lesson title, duration, and requested activities mentioned or clearly implied by the transcript.
Do NOT guess "Science" or "Grade 9" unless the transcript actually refers to them; leave "subject" or "grade" as "" if not mentioned.
Return STRICT JSON ONLY (no markdown):
{
  "subject": "<exact subject inferred from transcript in ${isAr ? 'Arabic' : 'English'}, or empty string>",
  "grade": "<exact grade mentioned in transcript in ${isAr ? 'Arabic' : 'English'}, or empty string>",
  "lessonTitle": "<concise exact lesson title from transcript>",
  "duration": "<duration if mentioned, otherwise '${isAr ? '45 دقيقة' : '45 min'}'>",
  "keyActivities": "<all specific activities, strategies, or constraints requested by the teacher>"
}`;

      const parseResponse = await callGemini(parserPrompt, {
        fast: true,
        responseMimeType: 'application/json',
      });
      const cleanJson = (parseResponse.text || '')
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();
      const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
      const extracted = JSON.parse(jsonMatch ? jsonMatch[0] : cleanJson);
      parsed = {
        subject: extracted.subject?.trim() || parsed.subject,
        grade: extracted.grade?.trim() || parsed.grade,
        lessonTitle: extracted.lessonTitle?.trim() || parsed.lessonTitle,
        duration: extracted.duration?.trim() || parsed.duration,
        keyActivities: extracted.keyActivities?.trim() || parsed.keyActivities,
      };
      console.log(`[VoiceToLesson] Metadata parsed in ${Date.now() - parseStart}ms:`, parsed.lessonTitle);
    } catch (parseErr: any) {
      console.warn(`[VoiceToLesson] Parse fallback triggered after ${Date.now() - parseStart}ms:`, parseErr?.message);
    }

    // Override with explicit inputs only if parsed was empty, or prioritize explicit dropdown selection if provided
    if (!parsed.subject && targetSubject) parsed.subject = targetSubject;
    if (!parsed.grade && targetGrade) parsed.grade = targetGrade;
    if (!parsed.subject) parsed.subject = isAr ? 'عام' : 'General';
    if (!parsed.grade) parsed.grade = isAr ? 'المرحلة الدراسية المناسبة للموضوع' : 'Appropriate Grade Level';

    // If autoGenerate is false, return the extracted parameters immediately
    if (!autoGenerate) {
      return res.status(200).json({ success: true, transcript: activeTranscript, parsed });
    }

    // 3. Generate the complete official lesson plan immediately using Fast Engine (Groq Primary -> Gemini Fallback)
    const genStart = Date.now();
    const settings = {
      subject: parsed.subject,
      grade: parsed.grade,
      duration: parsed.duration || (isAr ? '45 دقيقة' : '45 min'),
      studentLevel: isAr ? 'متوسط' : 'Intermediate',
      teacherName: isAr ? 'المعلم الفاضل' : 'Master Teacher',
      lessonTitle: parsed.lessonTitle || activeTranscript.slice(0, 60).trim(),
      contentLanguage,
      institution,
      teacherPrompt: isAr
        ? `توجيهات صوتية مباشرة من المعلم (التزم بها حرفياً):\n- الأنشطة المطلوبة: ${parsed.keyActivities || activeTranscript}\n- النص الصوتي الكامل للمعلم: "${activeTranscript}"`
        : `Direct voice instructions from the teacher (follow strictly):\n- Requested activities: ${parsed.keyActivities || activeTranscript}\n- Full voice transcript: "${activeTranscript}"`,
    };

    const prompt = buildBasePrompt(settings, 'lesson-plan');

    console.log(`[VoiceToLesson] Starting lesson plan generation via Fast Dual-Engine...`);
    const genResponse = await callGemini(prompt, {
      fast: true,
      preferGemini: prompt.length > GROQ_MAX_PROMPT_CHARS,
    });
    console.log(`[VoiceToLesson] Lesson plan generated in ${Date.now() - genStart}ms via [${genResponse.engine || 'dual-engine'}]`);

    const htmlContent = extractHtml(genResponse.text || '');
    const institutionHeader = getInstitutionHeader(settings, 'lesson-plan');
    const direction = isAr ? 'rtl' : 'ltr';
    const alignment = isAr ? 'right' : 'left';

    const fullHtml = `<div class="rte-content sahlah-lesson-plan" dir="${direction}" lang="${contentLanguage}" style="direction: ${direction}; text-align: ${alignment}; font-family: inherit;">${institutionHeader}${htmlContent}</div>`;
    const title = `${isAr ? 'خطة درس صوتية معتمدة' : 'Voice-Generated Lesson Plan'} - ${parsed.lessonTitle || settings.lessonTitle}`;

    console.log(`[VoiceToLesson] Total request completed in ${Date.now() - startTime}ms`);
    return res.status(200).json({
      success: true,
      transcript: activeTranscript,
      parsed,
      contentHtml: fullHtml,
      title,
    });
  } catch (error: any) {
    console.error('executeVoiceToLesson error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}

/**
 * Differentiated Learning & SEN Adaptor Handler:
 * Adapts existing educational HTML content for SEN / Easy-Read, Gifted / Talented,
 * or Visual Graphic Organizers while preserving strict HTML structure.
 */
export async function executeDifferentiate(req: any, res: any) {
  try {
    const body = req.body || {};
    const {
      htmlContent,
      mode = 'easy-read', // 'easy-read' | 'gifted' | 'visual-organizer'
      targetLang = 'ar',
    } = body;

    if (!htmlContent || typeof htmlContent !== 'string' || !htmlContent.trim()) {
      return res.status(400).json({ error: 'محتوى HTML المطلوب تكييفه غير موجود.' });
    }

    const isAr = targetLang === 'ar';
    const { sanitized: sanitizedHtml, placeholders } = stripBase64ImagesForAi(htmlContent);

    const modeInstructions: Record<string, string> = {
      'easy-read': isAr
        ? `المسار: تبسيط القراءة ودعم صعوبات التعلم (Easy-Read & Dyslexia / SEN Support):
1. أعد صياغة الفقرات الطويلة إلى جمل واضحة ومباشرة ومتسلسلة نقطياً.
2. ضع كل مفهوم صعب مع تعريف مبسط داخل بطاقة صغيرة (Vocabulary Box) بخلفية هادئة #f0fdf4.
3. زوّد كل سؤال أو نشاط بتلميح مساعد (Scaffolding Hint) يبدأ بـ: 💡 تلميح مساعد للحل.
4. في الأسئلة، بسّط الخيارات لتكون 3 خيارات واضحة دون تشتيت، وأبرز الكلمات المفتاحية بالخط العريض.
5. حافظ على نفس موضوع الدرس وأهدافه الأساسية دون تغيير المحتوى العلمي، مع خفض العبء المعرفي وصعوبات القراءة.`
        : `MODE: Easy-Read & SEN/Dyslexia Support:
1. Simplify complex syntactic structures into concise, bulleted steps.
2. Scaffold difficult concepts with a supportive "Word Bank / Concept Box" with calm background #f0fdf4.
3. Provide helpful thinking hints (💡 Scaffolding Hint) alongside assessment tasks.
4. Reduce cognitive clutter in questions (highlight key operative words in bold).
5. Retain the exact original topic and core instructional rigor while eliminating decoding barriers.`,

      gifted: isAr
        ? `المسار: الإثراء والتحدي للموهوبين والمتفوقين (Gifted & Talented Enrichment):
1. ارفع سقف التحدي المعرفي إلى مستويات بلوم العليا (التحليل، التقييم، والابتكار - DOK 3 & DOK 4) حول نفس موضوع المحتوى الأصلي.
2. حوّل الأسئلة النمطية إلى مهام استقصاء مفتوحة النهاية (Open-ended Inquiry Challenges).
3. اربط المفاهيم بسياقات علمية أو واقعية معاصرة ومعضلات تطبيقية.
4. أضف قسماً مميزاً بعنوان: 🌟 "تحدي المبتكرين / تعمق إثرائي" يتطلب بناء فرضيات وابتكار حلول غير مألوفة.`
        : `MODE: Gifted & Talented Enrichment:
1. Elevate cognitive depth to higher-order Bloom levels (Analysis, Evaluation, Creation - DOK 3 & 4) strictly on the same original topic.
2. Replace routine recall with open-ended inquiry, authentic dilemma analysis, and synthesis.
3. Add a dedicated section: 🌟 "Advanced Innovator Challenge" requiring student hypothesis formulation and creative design.`,

      'visual-organizer': isAr
        ? `المسار: المنظمات البصرية والمخططات الذهنية (Visual Graphic Organizers):
1. حوّل النصوص السردية في المحتوى الأصلي إلى جداول بصرية مقارنة (Comparison Tables) بأعمدة واضحة وتدرجات لونية.
2. صمّم مصفوفة تفكير بصرية كاملة مرتبطة بنفس الدرس (مثل: مخطط KWL: ماذا أعرف؟ ماذا أريد أن أعرف؟ ماذا تعلمت؟).
3. صمّم مخطط تدفق إجرائي (Flowchart Sequence) أو جدول مقارنة (Venn Diagram Matrix) للمفاهيم المتقاطعة.
4. استخدم الصناديق والأيقونات البصرية لتيسير الفهم البصري السريع.`
        : `MODE: Visual Graphic Organizers & Concept Scaffolds:
1. Transform narrative passages from the original content into structured visual comparison tables and matrices.
2. Embed active graphic organizers strictly tied to this lesson (e.g. KWL Matrix: Know / Want to Know / Learned, Venn Comparison, Step Flowchart).
3. Use high-contrast table styling, clean iconography, and fillable visual blanks.`,
    };

    const chosenInstruction = modeInstructions[mode] || modeInstructions['easy-read'];

    const systemPrompt = `You are a master educational inclusion and curriculum adaptation specialist.
TASK: Adapt the provided educational HTML content according to the requested differentiation pathway while staying 100% faithful to the original topic and subject.

${chosenInstruction}

STRICT HTML RULES:
1. STRICTLY PRESERVE essential HTML table structures, headings, clean semantics, and any placeholder tokens like __AI_IMG_DATA_0__ verbatim.
2. Return PURE, VALID HTML without markdown fences (\`\`\`html or \`\`\`).
3. Set appropriate dir="${isAr ? 'rtl' : 'ltr'}" and language (${isAr ? 'Arabic' : 'English'}).
4. Ensure the output is ready to render directly inside a rich text editor.`;

    const fullPrompt = `${systemPrompt}\n\nHere is the HTML content to adapt:\n\n${sanitizedHtml}`;
    const response = await callGemini(fullPrompt, {
      fast: true,
      preferGemini: fullPrompt.length > GROQ_MAX_PROMPT_CHARS,
    });

    let adaptedHtml = extractHtml(response.text || '');
    adaptedHtml = adaptedHtml
      .replace(/^```html\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    adaptedHtml = restoreBase64Images(adaptedHtml, placeholders);

    return res.status(200).json({
      success: true,
      adaptedHtml,
      mode,
    });
  } catch (error: any) {
    console.error('executeDifferentiate error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}

/**
 * Add Higher-Order Bloom / DOK Question:
 * Injects a DOK 3 / DOK 4 critical question with scoring rubric into current content.
 */
export async function executeAddDokQuestion(req: any, res: any) {
  try {
    const body = req.body || {};
    const { currentHtml = '', dokLevel = 3, bloomType = 'analysis', lang = 'ar' } = body;

    const isAr = lang === 'ar';
    const levelLabel =
      dokLevel === 4
        ? (isAr ? 'DOK 4: تفكير موسع وابتكار وتصميم حلول' : 'DOK 4: Extended Thinking & Innovation')
        : (isAr ? 'DOK 3: تفكير استراتيجي وتبرير ونقد تحليلي' : 'DOK 3: Strategic & Critical Thinking');

    const bloomLabel =
      bloomType === 'creation'
        ? (isAr ? 'الابتكار والتصميم (Create)' : 'Create / Design')
        : bloomType === 'evaluation'
        ? (isAr ? 'التقويم والنقد وإصدار الأحكام (Evaluate)' : 'Evaluate / Critique')
        : (isAr ? 'التحليل والاستنتاج (Analyze)' : 'Analyze / Infer');

    // CRITICAL: Extract plain readable lesson text instead of raw HTML (which starts with huge base64 logos!)
    const lessonPlainText = extractPlainLessonText(currentHtml).slice(0, 2800);

    const prompt = isAr
      ? `أنت خبير في القياس والتقويم التربوي وفق تصنيف بلوم المنقح ومستويات عمق المعرفة (Webb's DOK).
بناءً على نص الدرس / الاختبار الحقيقي التالي حصراً، صمّم سؤال تفكير عليا واحداً متميزاً بمستوى (${levelLabel}) ومهارة بلوم (${bloomLabel}):

"""
${lessonPlainText || 'محتوى تعليمي عام'}
"""

الشروط الإلزامية:
1. يجب أن يكون السؤال مرتبطاً بنسبة 100% بالموضوع والمفاهيم الواردة في النص أعلاه فقط (ممنوع تماماً الانحراف إلى موضوع آخر).
2. أخرج كود HTML نقي فقط (بدون أي أسوار ماركداون \`\`\`html).
3. نسّق السؤال داخل صندوق بارز أنيق (border: 2px solid ${dokLevel === 4 ? '#7c3aed' : '#0284c7'}; background: ${dokLevel === 4 ? '#faf5ff' : '#f0f9ff'}; border-radius: 10px; padding: 16px; margin: 16px 0;) مع dir="rtl".
4. يجب أن يتضمن الصندوق:
   - شارة المستوى: [${levelLabel} — ${bloomLabel}]
   - نص السؤال (سيناريو واقعي أو مسألة تحليلية تتطلب التبرير والاستدلال من صلب الدرس)
   - الإجابة النموذجية المختصرة والواضحة
   - محاور توزيع الدرجات (Rubric من 4 درجات).
5. اكتب بلغة عربية فصحى واضحة وسلسة تناسب مادة النص ومرحلته.`
      : `You are an educational assessment expert specializing in Bloom's Revised Taxonomy and Webb's Depth of Knowledge (DOK).
Strictly based on the actual lesson/assessment text below, generate ONE high-rigor question at [${levelLabel}] targeting Bloom's [${bloomLabel}]:

"""
${lessonPlainText || 'General educational content'}
"""

Requirements:
1. The question MUST be 100% grounded in the exact subject, concepts, and grade level present in the text above. Do NOT invent an unrelated topic.
2. Pure HTML snippet only (no \`\`\` markdown fences).
3. Style in a clean callout box (border: 2px solid ${dokLevel === 4 ? '#7c3aed' : '#0284c7'}; background: ${dokLevel === 4 ? '#faf5ff' : '#f0f9ff'}; border-radius: 10px; padding: 16px; margin: 16px 0;) with dir="ltr".
4. Include:
   - Level Badge: [${levelLabel} — ${bloomLabel}]
   - Question Stem (scenario-driven, requires justification and evidence grounded in the lesson)
   - Exemplary Model Answer
   - Scoring Rubric Criteria (4 points breakdown).
5. Write in clear academic English.`;

    const response = await callGemini(prompt, { fast: true });
    let questionHtml = extractHtml(response.text || '');
    questionHtml = questionHtml
      .replace(/^```html\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    return res.status(200).json({
      success: true,
      questionHtml,
      dokLevel,
    });
  } catch (error: any) {
    console.error('executeAddDokQuestion error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}

/**
 * Execute PDF OCR / Arabic Page Extraction:
 * Extracts rich, formatted Arabic text with diacritics, tables, and paragraphs from a PDF page canvas snapshot.
 */
export async function executePdfOcr(req: any, res: any) {
  try {
    const body = req.body || {};
    const { imageBase64, pageNumber, targetAction = 'extract_arabic' } = body;

    if (!imageBase64) {
      return res.status(400).json({ error: 'صورة الصفحة غير متوفرة' });
    }

    const cleanBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/, '');

    const prompt = `أنت خبير تربوي وتقني متخصص في رقمنة وفك تشفير المستندات المدرسية والكتب وكشوف الدرجات والتقارير ثنائية اللغة (العربية والإنجليزية).
أمامك صورة عالية الدقة لصفحة من مستند تعليمي أو كشف درجات أو كتاب مدرسي (صفحة رقم ${pageNumber || 1}).

المطلوب بدقة متناهية:
1. الجداول وكشوف الدرجات والتقييمات (Assessments & Grade Cards):
   - إذا كانت الصفحة تحتوي على جدول درجات أو تقييمات، ابنِ جدول HTML كامل وأنيق:
     <table border="1" style="width:100%; border-collapse:collapse; margin:14px 0;">
       <thead><tr style="background:#f1f5f9; font-weight:bold;">...</tr></thead>
       <tbody>...</tbody>
     </table>
   - رتّب الأعمدة بدقة طبقاً للمستند الأصلي (مثل: التقييم | وقت الاستحقاق | تم التصحيح | الدرجة | النسبة المئوية % | التقدير).
   - حافظ على كافة الصفوف والدرجات والتواريخ (مثل: Attendance T1، المشروع الأول، الاختبار الأول، الواجبات، النتيجة النهائية).

2. فك التشفير وعكس الحروف المشوهة (Disjointed/Reversed Arabic):
   - بعض برامج تصدير ملفات الـ PDF المدرسية تطبع الحروف العربية مقلوبة أو مقطعة ومتباعدة (مثل "ب ل ا ط ل ا" أو ":بلاطلا" أو "مسامييقتلا" أو "ع ر ض ل د ر ج ت ح س ب ا ل ف ئ").
   - حوّلها فوراً وبلا استثناء إلى لغة عربية فصحى سليمة 100% متصلة ومفهومة (مثل: "اسم الطالب"، "التقييمات"، "الدرجة"، "عرض الدرجات حسب الفئة").

3. النصوص المزدوجة (عربي + إنجليزي):
   - حافظ على الكلمات والأكواد الإنجليزية بدقة (مثل: Hassan, Ola، Grade 4 Arabic Native (US)، W6 T1، Attendance T1، Quizzes، إلخ) مع محاذاة النص والجدول بطريقة متناسقة للقراءة من اليمين لليسار (dir="rtl").

4. استخدم وسوم HTML قياسية جاهزة لمحرر Word (استخدم <h2>, <h3>, <p>, <table>, <thead>, <tbody>, <tr>, <th>, <td>, <strong>).
5. ممنوع وضع أي مقدمات أو اعتذارات أو كتل ماركداون (\`\`\`html). ابدأ بكود الـ HTML النظيف فوراً.`;

    const contents: any[] = [
      prompt,
      {
        inlineData: {
          mimeType: 'image/jpeg',
          data: cleanBase64,
        },
      },
    ];

    const response = await callGemini(contents, { fast: true });
    let html = extractHtml(response.text || '');
    html = html
      .replace(/^```html\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    return res.status(200).json({
      success: true,
      html,
      rawText: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
      pageNumber,
    });
  } catch (error: any) {
    console.error('executePdfOcr error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}

/**
 * In-Slide Presentation Copilot Handler:
 * Transforms individual slide points (simplify, critical question, real-world example)
 * or generates differentiated slide variants (remedial scaffolding vs gifted enrichment).
 */
export async function executePresentationCopilot(req: any, res: any) {
  try {
    const { action, pointText, slide, variant, subject = '', grade = '', lang = 'ar' } = req.body || {};
    const isAr = lang !== 'en';
    const safeSubject = subject || (isAr ? 'عام' : 'General');

    if (action === 'differentiated_slide') {
      const isRemedial = variant === 'remedial';
      const prompt = isAr
        ? isRemedial
          ? `أنت خبير تربوي متخصص في تفريد التعليم وعلاج صعوبات التعلم.
المهمة: توليد شريحة بوربوينت علاجية/داعمة (Remedial Scaffolding Slide) تبسط المفهوم الوارد في الشريحة التالية للمتعثرين وصغار السن.
المادة: ${safeSubject} | الصف: ${grade}
الشريحة الأصلية:
العنوان: ${slide?.title || ''}
النقاط: ${(slide?.points || []).join(' - ')}

الشروط:
1. صياغة 2 إلى 3 نقاط بصرية مباشرة شديدة الوضوح والتسلسل مرتبطة تماماً بنفس الشريحة.
2. استخدام تمثيل مبسط أو تشبيه حسي قريب من ذهن الطالب.
3. سيناريو شرح للمعلم يتضمن خطوة تمهيدية داعمة.
4. إرجاع النتيجة بصيغة JSON حصراً بهذا الهيكل فقط بدون ماركداون:
{
  "title": "عنوان الشريحة العلاجية المبسطة",
  "category": "دعم وتعزيز المفاهيم",
  "layout": "split",
  "points": ["نقطة 1", "نقطة 2", "نقطة 3"],
  "teacherScript": "سيناريو توجيه المعلم للمتعثرين...",
  "discussionPrompt": "سؤال تأكيدي للتحقق من الفهم..."
}`
          : `أنت خبير تربوي متخصص في رعاية الموهوبين والتعليم المتمايز.
المهمة: توليد شريحة بوربوينت إثرائية متقدمة (Gifted & Talented Enrichment Slide) تعمق المفهوم بمستويات تفكير عليا (DOK 3 / DOK 4) للطلاب المتفوقين.
المادة: ${safeSubject} | الصف: ${grade}
الشريحة الأصلية:
العنوان: ${slide?.title || ''}
النقاط: ${(slide?.points || []).join(' - ')}

الشروط:
1. صياغة 2 إلى 3 نقاط تمثل تحدياً استقصائياً أو تطبيقاً تحليلياً مفتوح النهاية مرتبطاً بنفس الشريحة.
2. الربط بالسياق المعاصر أو التطبيقات الواقعية.
3. سيناريو شرح للمعلم لإدارة النقاش الفكري.
4. إرجاع النتيجة بصيغة JSON حصراً بهذا الهيكل فقط بدون ماركداون:
{
  "title": "عنوان الشريحة الإثرائية المتقدمة",
  "category": "إثراء وتحدي للموهوبين 🌟",
  "layout": "split",
  "points": ["تحدي استقصائي 1", "تطبيق تحليلي 2"],
  "teacherScript": "سيناريو المعلم لإدارة العصف الذهني...",
  "discussionPrompt": "سؤال تفكير ناقد مفتوح النهاية..."
}`
        : isRemedial
          ? `You are a differentiated instruction and learning-support specialist.
Task: Create a Remedial Scaffolding Slide that simplifies the exact concept from the slide below for struggling learners.
Subject: ${safeSubject} | Grade: ${grade}
Original Slide:
Title: ${slide?.title || ''}
Points: ${(slide?.points || []).join(' - ')}

Requirements:
1. Write 2–3 crystal-clear, step-by-step bullet points strictly tied to the slide concept.
2. Use a concrete analogy or relatable everyday example.
3. Provide a supportive teacher script and a quick check-for-understanding question.
4. Return STRICT JSON ONLY (no markdown):
{
  "title": "Simplified Scaffolding Slide Title",
  "category": "Remedial Support",
  "layout": "split",
  "points": ["Point 1", "Point 2", "Point 3"],
  "teacherScript": "Step-by-step teacher explanation...",
  "discussionPrompt": "Quick check-for-understanding question..."
}`
          : `You are a Gifted & Talented enrichment specialist.
Task: Create an Enrichment Slide elevating the exact concept below to DOK 3 / DOK 4 higher-order thinking.
Subject: ${safeSubject} | Grade: ${grade}
Original Slide:
Title: ${slide?.title || ''}
Points: ${(slide?.points || []).join(' - ')}

Requirements:
1. Write 2–3 points presenting an inquiry challenge, real-world dilemma, or creative synthesis tied strictly to the slide topic.
2. Provide a teacher facilitation script and an open-ended critical thinking prompt.
3. Return STRICT JSON ONLY (no markdown):
{
  "title": "Advanced Enrichment Slide Title",
  "category": "Gifted Enrichment 🌟",
  "layout": "split",
  "points": ["Inquiry Challenge 1", "Analytical Application 2"],
  "teacherScript": "Teacher facilitation script...",
  "discussionPrompt": "Open-ended critical thinking question..."
}`;

      const aiResponse = await callGemini(prompt, { fast: true, responseMimeType: 'application/json' });
      const cleanJson = (aiResponse.text || '')
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();
      let generatedSlideData: any;
      try {
        generatedSlideData = JSON.parse(cleanJson);
      } catch {
        const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
        if (jsonMatch) generatedSlideData = JSON.parse(jsonMatch[0]);
      }

      return res.status(200).json({
        success: true,
        slide: generatedSlideData || (isAr
          ? {
              title: isRemedial ? `تبسيط: ${slide?.title || ''}` : `إثراء وتحدي: ${slide?.title || ''}`,
              category: isRemedial ? 'دعم علاجي' : 'إثراء للموهوبين',
              layout: 'split',
              points: isRemedial ? ['فهم المفهوم خطوة بخطوة', 'مثال بصري مباشر'] : ['تحليل التأثير والأسباب', 'ابتكار حلول بديلة'],
              teacherScript: isRemedial ? 'وجّه الطلاب لتأمل المثال الحسي.' : 'اطرح التحدي ودع الطلاب يناقشون في مجموعات.',
            }
          : {
              title: isRemedial ? `Simplified: ${slide?.title || ''}` : `Enrichment: ${slide?.title || ''}`,
              category: isRemedial ? 'Remedial Support' : 'Gifted Enrichment',
              layout: 'split',
              points: isRemedial ? ['Understand the concept step by step', 'Relatable visual example'] : ['Analyze causes and impacts', 'Design an innovative alternative'],
              teacherScript: isRemedial ? 'Guide students through the concrete example.' : 'Pose the challenge and facilitate group inquiry.',
            }),
      });
    }

    // Point-level transformation (bilingual)
    let prompt = '';
    if (action === 'simplify') {
      prompt = isAr
        ? `أنت خبير تربوي. أعد صياغة النقطة التالية لتبسيطها تماماً للمتعثرين أو صغار السن، بلغة عربية واضحة ومباشرة وموجزة (جملة واحدة قوية)، دون أي مقدمات:
السياق: درس ${safeSubject} - ${slide?.title || ''}
النقطة الأصلية: "${pointText}"
أرجع النص المعاد صياغته فقط في سطر واحد بدون علامات تنصيص.`
        : `You are an educational specialist. Rewrite the following slide point into one ultra-clear, simple sentence suitable for struggling or younger learners, with no preamble:
Context: ${safeSubject} - ${slide?.title || ''}
Original point: "${pointText}"
Return only the simplified sentence on one line without quotation marks.`;
    } else if (action === 'critical_question') {
      prompt = isAr
        ? `أنت معلم خبير في استراتيجيات التفكير الناقد. حوّل النقطة التعليمية التالية إلى "سؤال تفكير ناقد واستقصاء صفي" (Higher Order Inquiry Question) يثير النقاش والعصف الذهني:
السياق: درس ${safeSubject} - ${slide?.title || ''}
النقطة الأصلية: "${pointText}"
أرجع صيغة السؤال فقط في سطر واحد بدون مقدمات ولا علامات تنصيص.`
        : `You are an expert in critical thinking pedagogy. Transform the following slide point into one higher-order inquiry question that sparks classroom discussion:
Context: ${safeSubject} - ${slide?.title || ''}
Original point: "${pointText}"
Return only the question on one line without preamble or quotation marks.`;
    } else if (action === 'real_world_example') {
      prompt = isAr
        ? `أنت معلم خبير. اربط النقطة التعليمية التالية بمثال تطبيقي واقعي معاصر من الحياة اليومية أو التكنولوجيا يلمسه الطالب:
السياق: درس ${safeSubject} - ${slide?.title || ''}
النقطة الأصلية: "${pointText}"
أرجع النقطة مدمجة مع المثال الواقعي المختصر في سطر واحد دون مقدمات.`
        : `You are an expert teacher. Connect the following slide point to a concise, relatable real-world example from everyday life or modern technology:
Context: ${safeSubject} - ${slide?.title || ''}
Original point: "${pointText}"
Return the point paired with the brief real-world example on one line without preamble.`;
    } else {
      return res.status(400).json({ error: isAr ? 'إجراء غير مدعوم' : 'Unsupported action' });
    }

    const aiResponse = await callGemini(prompt, { fast: true });
    const transformedText = (aiResponse.text || '').replace(/^["'«»]|["'«»]$/g, '').trim();

    return res.status(200).json({
      success: true,
      transformedText: transformedText || pointText,
    });
  } catch (error: any) {
    console.error('executePresentationCopilot error:', error);
    const { status, message } = formatApiError(error);
    return res.status(status).json({ error: message, details: error?.message });
  }
}


