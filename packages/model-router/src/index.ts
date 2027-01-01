import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import {
  ModelTiersConfigSchema,
  type ModelTierEntry,
  type ModelTierName,
  type ModelTiersConfig,
} from "@propaganda/schemas";
import { QuotaStore, type QuotaRow } from "./quota-store.js";
import {
  callGeminiDirect,
  callOpenAiCompat,
  ProviderHttpError,
  type ChatMessage,
} from "./providers/omniroute.js";

export { QuotaStore, type QuotaRow, type ChatMessage };

export type ProviderId =
  | "gemini"
  | "gemini_direct"
  | "groq"
  | "openrouter"
  | "nvidia"
  | "huggingface"
  | "ollama";

export function parseDotEnvFile(envPath: string): Record<string, string> {
  const abs = resolve(envPath);
  if (!existsSync(abs)) return {};
  const map: Record<string, string> = {};
  const lines = readFileSync(abs, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const k = line.slice(0, eq).trim();
    let v = line.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (v) map[k] = v;
  }
  return map;
}

const PROVIDER_ENV_VARS: Record<string, { list: string; single: string }> = {
  gemini_direct: { list: "GEMINI_API_KEYS", single: "GEMINI_API_KEY" },
  gemini: { list: "GEMINI_API_KEYS", single: "GEMINI_API_KEY" },
  groq: { list: "GROQ_API_KEYS", single: "GROQ_API_KEY" },
  openrouter: { list: "OPENROUTER_API_KEYS", single: "OPENROUTER_API_KEY" },
  nvidia: { list: "NVIDIA_API_KEYS", single: "NVIDIA_API_KEY" },
  huggingface: { list: "HUGGINGFACE_API_KEYS", single: "HUGGINGFACE_API_KEY" },
  ollama: { list: "OLLAMA_API_KEYS", single: "OLLAMA_API_KEY" },
};

export function extractJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown fences if model wrapped JSON
    const fence = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
    if (fence?.[1]) {
      return JSON.parse(fence[1].trim());
    }
    const firstBrace = trimmed.indexOf("{");
    const lastBrace = trimmed.lastIndexOf("}");
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
    }
    throw new Error(`Model output is not valid JSON: ${trimmed.slice(0, 200)}`);
  }
}

export function getModelFamily(modelId: string): string {
  const lower = modelId.toLowerCase();
  if (lower.includes("gemini")) return "gemini";
  if (lower.includes("deepseek")) return "deepseek";
  if (lower.includes("glm")) return "glm";
  if (lower.includes("kimi")) return "kimi";
  if (lower.includes("nemotron")) return "nemotron";
  if (lower.includes("gpt-oss") || lower.includes("openai")) return "openai_oss";
  if (lower.includes("particle")) return "particle";
  if (lower.includes("qwen")) return "qwen";
  return lower.split("/")[0] || "unknown";
}

export interface ModelRouterV2Options {
  configPath?: string;
  envPath?: string;
  quotaDbPath?: string;
  omnirouteBaseUrl?: string;
  omnirouteApiKey?: string;
}

export interface CallStructuredOptions<T> {
  tier: ModelTierName;
  taskName: string;
  messages: ChatMessage[];
  schema: z.ZodType<T>;
  temperature?: number;
  maxTokens?: number;
  excludeFamilies?: string[];
  requireVision?: boolean;
  maxAttempts?: number;
  spreadIndex?: number;
}

export interface StructuredResult<T> {
  data: T;
  provider: string;
  model: string;
  family: string;
  routeUsed: "omniroute" | "direct";
  latencyMs: number;
}

export class ModelRouter {
  public readonly config: ModelTiersConfig;
  public readonly quotas: QuotaStore;
  private readonly envMap: Record<string, string>;
  private readonly keyPools = new Map<string, string[]>();
  private readonly keyCursors = new Map<string, number>();
  private readonly omnirouteBaseUrl: string | null;
  private readonly omnirouteApiKey: string | undefined;

  constructor(opts: ModelRouterV2Options = {}) {
    const repoRoot = resolve(process.cwd());
    const configPath = opts.configPath ?? resolve(repoRoot, "config/model_tiers.json");
    const envPath = opts.envPath ?? resolve(repoRoot, ".env");

    const fileEnv = parseDotEnvFile(envPath);
    this.envMap = { ...fileEnv, ...(process.env as Record<string, string>) };

    const rawConfig = JSON.parse(readFileSync(configPath, "utf8"));
    this.config = ModelTiersConfigSchema.parse(rawConfig);

    const cooldownSec = this.config.gateway.governanceDefaults.rpmCooldownSeconds;
    const quotaDbPath = opts.quotaDbPath ?? resolve(repoRoot, "data/model_quotas.db");
    this.quotas = new QuotaStore(quotaDbPath, cooldownSec);

    const configuredOmni =
      opts.omnirouteBaseUrl ??
      this.envMap.OMNIROUTE_BASE_URL ??
      this.config.gateway.omnirouteBaseUrl;
    this.omnirouteBaseUrl =
      configuredOmni && !configuredOmni.includes("PORT") ? configuredOmni : null;
    this.omnirouteApiKey = opts.omnirouteApiKey ?? this.envMap.OMNIROUTE_API_KEY;

    this.loadKeyPools();
  }

  private loadKeyPools(): void {
    for (const [provider, vars] of Object.entries(PROVIDER_ENV_VARS)) {
      const raw = this.envMap[vars.list] || this.envMap[vars.single] || "";
      const keys = raw
        .split(",")
        .map((k) => k.trim())
        .filter(Boolean);
      if (keys.length > 0) {
        this.keyPools.set(provider, keys);
        this.keyCursors.set(provider, 0);
      }
    }
  }

  private nextKey(provider: string): string | undefined {
    const pool = this.keyPools.get(provider);
    if (!pool || pool.length === 0) return undefined;
    const idx = this.keyCursors.get(provider) ?? 0;
    this.keyCursors.set(provider, (idx + 1) % pool.length);
    return pool[idx];
  }

  public getTierCandidates(
    tier: ModelTierName,
    opts?: { excludeFamilies?: string[]; requireVision?: boolean }
  ): ModelTierEntry[] {
    const pool = this.config.tiers[tier];
    const excluded = new Set((opts?.excludeFamilies ?? []).map((f) => f.toLowerCase()));
    const nvidiaCap = this.config.gateway.governanceDefaults.nvidiaSafeClientRpmCap;

    return [...pool.models]
      .filter((m) => m.alive !== false)
      .filter((m) => !opts?.requireVision || m.vision === true)
      .filter((m) => !excluded.has(getModelFamily(m.model)))
      .filter((m) => {
        const effectiveRpm =
          m.provider === "nvidia" && m.rpm ? Math.min(m.rpm, nvidiaCap) : m.rpm;
        const avail = this.quotas.isAvailable(m.provider, m.model, {
          rpm: effectiveRpm,
          rpd: m.rpd,
        });
        return avail.available;
      })
      .sort((a, b) => a.priority - b.priority);
  }

  private async invokeSingleModel(
    entry: ModelTierEntry,
    messages: ChatMessage[],
    opts: { temperature?: number; maxTokens?: number; jsonMode?: boolean; taskName: string }
  ): Promise<{ text: string; latencyMs: number; routeUsed: "omniroute" | "direct" }> {
    const useOmni =
      this.omnirouteBaseUrl !== null && entry.routeVia !== "direct_sdk_recommended";

    if (useOmni && this.omnirouteBaseUrl) {
      const omniProvider = entry.provider === "gemini_direct" ? "gemini" : entry.provider;
      const omniModel = `${omniProvider}/${entry.model}`;
      const res = await callOpenAiCompat({
        baseUrl: this.omnirouteBaseUrl,
        apiKey: this.omnirouteApiKey,
        model: omniModel,
        messages,
        temperature: opts.temperature,
        maxTokens: opts.maxTokens,
        jsonMode: opts.jsonMode && entry.jsonMode !== "verify_on_ping",
        plugins: entry.plugins,
        extraBody: entry.defaultParams,
        extraHeaders: { "X-Propaganda-Task": opts.taskName },
        timeoutMs: 30_000,
      });
      return { text: res.text, latencyMs: res.latencyMs, routeUsed: "omniroute" };
    }

    if (!this.config.gateway.fallbackToDirectEnvKeys) {
      throw new Error(`OmniRoute unavailable and direct key fallback disabled for ${entry.model}`);
    }

    const apiKey = this.nextKey(entry.provider);
    if (!apiKey) {
      throw new Error(`No API key found in .env for provider '${entry.provider}'`);
    }

    const baseUrl = this.config.gateway.directEndpoints[entry.provider];
    if (!baseUrl) {
      throw new Error(`No direct endpoint configured for provider '${entry.provider}'`);
    }

    if (entry.provider === "gemini_direct") {
      const res = await callGeminiDirect({
        baseUrl,
        apiKey,
        model: entry.model,
        messages,
        temperature: opts.temperature,
        maxTokens: opts.maxTokens,
        jsonMode: opts.jsonMode,
      });
      return { text: res.text, latencyMs: res.latencyMs, routeUsed: "direct" };
    }

    const res = await callOpenAiCompat({
      baseUrl,
      apiKey,
      model: entry.model,
      messages,
      temperature: opts.temperature,
      maxTokens: opts.maxTokens,
      jsonMode: opts.jsonMode && entry.jsonMode !== "verify_on_ping",
      plugins: entry.plugins,
      extraBody: entry.defaultParams,
      extraHeaders:
        entry.provider === "openrouter"
          ? { "HTTP-Referer": "https://propaganda.local", "X-Title": "PROPAGANDA Core" }
          : undefined,
    });
    return { text: res.text, latencyMs: res.latencyMs, routeUsed: "direct" };
  }

  public async callStructured<T>(opts: CallStructuredOptions<T>): Promise<StructuredResult<T>> {
    const candidates = this.getTierCandidates(opts.tier, {
      excludeFamilies: opts.excludeFamilies,
      requireVision: opts.requireVision,
    });

    if (candidates.length === 0) {
      throw new Error(`No available models in tier '${opts.tier}' (all rate-limited or excluded).`);
    }

    // Spread parallel workers across healthy models to prevent thundering herd on priority-1
    const offset = opts.spreadIndex ? opts.spreadIndex % candidates.length : 0;
    const ordered = [...candidates.slice(offset), ...candidates.slice(0, offset)];

    // Automatically append compact JSON Schema contract to system prompt so every model emits exact keys
    const jsonSchemaHint = JSON.stringify(z.toJSONSchema(opts.schema));
    const augmentedMessages: ChatMessage[] = [
      {
        role: "system",
        content: `CRITICAL OUTPUT CONTRACT: Reply with ONE raw JSON object matching this exact JSON Schema (no markdown, no extra wrapper, exact enum values): ${jsonSchemaHint}`,
      },
      ...opts.messages,
    ];

    const errors: string[] = [];
    const maxAttempts = Math.min(opts.maxAttempts ?? ordered.length, ordered.length);

    for (let i = 0; i < maxAttempts; i++) {
      const entry = ordered[i];
      try {
        const res = await this.invokeSingleModel(entry, augmentedMessages, {
          temperature: opts.temperature,
          maxTokens: opts.maxTokens,
          jsonMode: true,
          taskName: opts.taskName,
        });
        const parsedJson = extractJsonFromText(res.text);
        const validated = opts.schema.parse(parsedJson);
        this.quotas.recordSuccess(entry.provider, entry.model, res.latencyMs);
        return {
          data: validated,
          provider: entry.provider,
          model: entry.model,
          family: getModelFamily(entry.model),
          routeUsed: res.routeUsed,
          latencyMs: res.latencyMs,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`[${entry.provider}/${entry.model}] ${msg}`);
        if (err instanceof ProviderHttpError && err.rateLimitKind) {
          this.quotas.recordRateLimit(entry.provider, entry.model, err.rateLimitKind, msg);
        } else {
          this.quotas.recordFailure(entry.provider, entry.model, msg);
        }
      }
    }

    throw new Error(`Tier '${opts.tier}' failed across ${maxAttempts} model(s):\n${errors.join("\n")}`);
  }

  public async generateCritiqueRefine<T, C extends { score: number; passed: boolean; fixInstructions: string[] }>(params: {
    taskName: string;
    workerTier: ModelTierName;
    criticTier: ModelTierName;
    escalationTier?: ModelTierName;
    buildMessages: ChatMessage[];
    outputSchema: z.ZodType<T>;
    critiqueSchema: z.ZodType<C>;
    makeCritiqueMessages: (candidate: T) => ChatMessage[];
    makeRefineMessages: (candidate: T, critique: C) => ChatMessage[];
    minScore?: number;
    spreadIndex?: number;
  }): Promise<{
    output: StructuredResult<T>;
    critique: StructuredResult<C>;
    refined: boolean;
    escalated: boolean;
  }> {
    const minScore = params.minScore ?? 80;
    const draft = await this.callStructured({
      tier: params.workerTier,
      taskName: `${params.taskName}:draft`,
      messages: params.buildMessages,
      schema: params.outputSchema,
      spreadIndex: params.spreadIndex,
    });

    // Cross-family critique: exclude draft's model family whenever possible
    let critique: StructuredResult<C>;
    try {
      critique = await this.callStructured({
        tier: params.criticTier,
        taskName: `${params.taskName}:critique`,
        messages: params.makeCritiqueMessages(draft.data),
        schema: params.critiqueSchema,
        excludeFamilies: [draft.family],
      });
    } catch {
      critique = await this.callStructured({
        tier: params.criticTier,
        taskName: `${params.taskName}:critique-fallback`,
        messages: params.makeCritiqueMessages(draft.data),
        schema: params.critiqueSchema,
      });
    }

    if (critique.data.passed && critique.data.score >= minScore) {
      return { output: draft, critique, refined: false, escalated: false };
    }

    const escalate =
      params.escalationTier !== undefined &&
      critique.data.score < minScore - 15;
    const refineTier = escalate && params.escalationTier ? params.escalationTier : params.workerTier;

    let refined: StructuredResult<T>;
    try {
      refined = await this.callStructured({
        tier: refineTier,
        taskName: `${params.taskName}:refine`,
        messages: params.makeRefineMessages(draft.data, critique.data),
        schema: params.outputSchema,
      });
    } catch {
      if (refineTier !== params.workerTier) {
        refined = await this.callStructured({
          tier: params.workerTier,
          taskName: `${params.taskName}:refine-fallback`,
          messages: params.makeRefineMessages(draft.data, critique.data),
          schema: params.outputSchema,
          spreadIndex: params.spreadIndex,
        });
      } else {
        refined = draft;
      }
    }

    return { output: refined, critique, refined: true, escalated: escalate };
  }

  public async bestOfN<T>(params: {
    taskName: string;
    tier: ModelTierName;
    n?: number;
    messages: ChatMessage[];
    schema: z.ZodType<T>;
    scoreCandidate: (candidate: T) => number;
  }): Promise<StructuredResult<T>> {
    const count = params.n ?? this.config.tiers[params.tier].bestOfN ?? 3;
    const settled = await Promise.allSettled(
      Array.from({ length: count }, (_, idx) =>
        this.callStructured({
          tier: params.tier,
          taskName: `${params.taskName}:candidate_${idx + 1}`,
          messages: params.messages,
          schema: params.schema,
          temperature: 0.25 + idx * 0.15,
        })
      )
    );

    const winners = settled
      .filter((r): r is PromiseFulfilledResult<StructuredResult<T>> => r.status === "fulfilled")
      .map((r) => ({ res: r.value, score: params.scoreCandidate(r.value.data) }))
      .sort((a, b) => b.score - a.score);

    if (winners.length === 0) {
      throw new Error(`bestOfN failed: all ${count} candidates errored for ${params.taskName}`);
    }
    return winners[0].res;
  }

  public close(): void {
    this.quotas.close();
  }
}
