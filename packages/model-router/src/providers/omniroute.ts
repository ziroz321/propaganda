export interface ChatMessagePart {
  type: "text" | "image_url";
  text?: string;
  image_url?: { url: string };
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ChatMessagePart[];
}

export interface OpenAiCompatRequest {
  baseUrl: string;
  apiKey?: string;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  plugins?: string[];
  extraBody?: Record<string, unknown>;
  extraHeaders?: Record<string, string>;
  timeoutMs?: number;
}

export interface OpenAiCompatResponse {
  text: string;
  rawStatus: number;
  latencyMs: number;
}

export class ProviderHttpError extends Error {
  public readonly status: number;
  public readonly rateLimitKind?: "rpm" | "rpd";

  constructor(status: number, message: string, rateLimitKind?: "rpm" | "rpd") {
    super(message);
    this.name = "ProviderHttpError";
    this.status = status;
    this.rateLimitKind = rateLimitKind;
  }
}

export function classifyRateLimit(status: number, bodyText: string): "rpm" | "rpd" | undefined {
  if (status !== 429 && status !== 402 && status !== 503) return undefined;
  const lower = bodyText.toLowerCase();
  if (
    status === 402 ||
    lower.includes("per day") ||
    lower.includes("daily") ||
    lower.includes("rpd") ||
    lower.includes("quota exceeded") ||
    lower.includes("exhausted") ||
    lower.includes("insufficient credits") ||
    lower.includes("free-models-per-day")
  ) {
    return "rpd";
  }
  return "rpm";
}

export async function callOpenAiCompat(req: OpenAiCompatRequest): Promise<OpenAiCompatResponse> {
  const started = Date.now();
  const url = `${req.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(req.extraHeaders ?? {}),
  };
  if (req.apiKey) {
    headers.Authorization = `Bearer ${req.apiKey}`;
  }

  const body: Record<string, unknown> = {
    model: req.model,
    messages: req.messages,
    temperature: req.temperature ?? 0.25,
    max_tokens: req.maxTokens ?? 4096,
    ...(req.extraBody ?? {}),
  };

  if (req.jsonMode) {
    body.response_format = { type: "json_object" };
  }
  if (req.plugins && req.plugins.length > 0) {
    body.plugins = req.plugins.map((id) => ({ id }));
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 60_000);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const rlKind = classifyRateLimit(res.status, errText);
      throw new ProviderHttpError(
        res.status,
        `HTTP ${res.status} from ${url} (${req.model}): ${errText.slice(0, 300)}`,
        rlKind
      );
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | Array<{ text?: string }> } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content;
    const text =
      typeof rawContent === "string"
        ? rawContent
        : Array.isArray(rawContent)
          ? rawContent.map((p) => p.text ?? "").join("")
          : "";

    if (!text.trim()) {
      throw new Error(`Empty response from ${req.model} via ${url}`);
    }

    return { text, rawStatus: res.status, latencyMs };
  } finally {
    clearTimeout(timer);
  }
}

export async function callGeminiDirect(req: {
  baseUrl: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  timeoutMs?: number;
}): Promise<OpenAiCompatResponse> {
  const started = Date.now();
  const url = `${req.baseUrl.replace(/\/+$/, "")}/models/${req.model}:generateContent?key=${encodeURIComponent(req.apiKey)}`;
  const systemText = req.messages
    .filter((m) => m.role === "system")
    .map((m) => (typeof m.content === "string" ? m.content : ""))
    .join("\n")
    .trim();

  const contents = req.messages
    .filter((m) => m.role !== "system")
    .map((m) => {
      const parts: Array<Record<string, unknown>> = [];
      if (typeof m.content === "string") {
        parts.push({ text: m.content });
      } else {
        for (const p of m.content) {
          if (p.type === "text" && p.text) {
            parts.push({ text: p.text });
          } else if (p.type === "image_url" && p.image_url?.url.startsWith("data:")) {
            const match = /^data:([^;]+);base64,(.+)$/.exec(p.image_url.url);
            if (match) {
              parts.push({ inline_data: { mime_type: match[1], data: match[2] } });
            }
          }
        }
      }
      return { role: m.role === "assistant" ? "model" : "user", parts };
    });

  const payload: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: req.temperature ?? 0.25,
      maxOutputTokens: req.maxTokens ?? 4096,
      ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
    },
  };
  if (systemText) {
    payload.systemInstruction = { parts: [{ text: systemText }] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), req.timeoutMs ?? 60_000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const latencyMs = Date.now() - started;

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const rlKind = classifyRateLimit(res.status, errText);
      throw new ProviderHttpError(
        res.status,
        `Gemini HTTP ${res.status} (${req.model}): ${errText.slice(0, 300)}`,
        rlKind
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = (data.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();

    if (!text) {
      throw new Error(`Empty Gemini response from ${req.model}`);
    }
    return { text, rawStatus: res.status, latencyMs };
  } finally {
    clearTimeout(timer);
  }
}
