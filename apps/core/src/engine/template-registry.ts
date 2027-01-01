import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

export type TemplateDataContract =
  | "stat_impact"
  | "chart_series"
  | "document_lines"
  | "network_nodes"
  | "timeline_events"
  | "kinetic_quote"
  | "terminal_ui"
  | "general";

export interface RegisteredTemplate {
  id: string;
  name: string;
  category: string;
  engine: string;
  description: string;
  tags: string[];
  dataContract: TemplateDataContract;
  naturalDurationSec: number;
  activeWindowSec: number;
  dirPath: string;
  templateHtmlPath: string;
  schema: Record<string, unknown>;
  defaultConfig: Record<string, unknown>;
}

function inferDataContract(id: string, category: string, cfg: Record<string, unknown>): TemplateDataContract {
  const keys = Object.keys(cfg).map((k) => k.toLowerCase());
  if (keys.includes("points") || id.includes("chart")) return "chart_series";
  if (keys.includes("lines") || keys.includes("rightrows") || category === "document_book") return "document_lines";
  if (keys.includes("events") || id.includes("timeline")) return "timeline_events";
  if (keys.includes("sources") || keys.includes("nodes") || category === "whiteboard_diagram") return "network_nodes";
  if (category === "software_ui_simulation" || keys.includes("commands")) return "terminal_ui";
  if (keys.some((k) => k.includes("metric") || k.includes("stat") || k.includes("target"))) return "stat_impact";
  if (category === "kinetic_typography") return "kinetic_quote";
  return "general";
}

export class TemplateRegistry {
  private readonly templates = new Map<string, RegisteredTemplate>();

  constructor(templatesRoot: string) {
    const abs = resolve(templatesRoot);
    if (!existsSync(abs)) return;

    for (const entry of readdirSync(abs)) {
      const dir = join(abs, entry);
      if (!statSync(dir).isDirectory()) continue;
      const manifestPath = join(dir, "manifest.json");
      const htmlPath = join(dir, "template.html");
      const schemaPath = join(dir, "schema.json");
      const defaultPath = join(dir, "default.config.json");
      if (!existsSync(manifestPath) || !existsSync(htmlPath)) continue;

      const manifest = JSON.parse(readFileSync(manifestPath, "utf8")) as Record<string, unknown>;
      const schema = existsSync(schemaPath)
        ? (JSON.parse(readFileSync(schemaPath, "utf8")) as Record<string, unknown>)
        : {};
      const defaultConfig = existsSync(defaultPath)
        ? (JSON.parse(readFileSync(defaultPath, "utf8")) as Record<string, unknown>)
        : {};

      const id = String(manifest.id ?? entry);
      const category = String(manifest.category ?? "general");
      const naturalDurationSec = Number(defaultConfig.durationSec ?? 4.5);
      const activeWindowSec = Number(Math.max(1.5, naturalDurationSec * 0.85).toFixed(2));
      this.templates.set(id, {
        id,
        name: String(manifest.name ?? id),
        category,
        engine: String(manifest.engine ?? "hyperframes"),
        description: String(manifest.description ?? ""),
        tags: Array.isArray(manifest.tags) ? manifest.tags.map(String) : [],
        dataContract: inferDataContract(id, category, defaultConfig),
        naturalDurationSec,
        activeWindowSec,
        dirPath: dir,
        templateHtmlPath: htmlPath,
        schema,
        defaultConfig,
      });
    }
  }

  public get(id: string): RegisteredTemplate | undefined {
    return this.templates.get(id);
  }

  public listAll(): RegisteredTemplate[] {
    return [...this.templates.values()];
  }

  public listCompactForIds(ids: string[]): Array<{
    id: string;
    category: string;
    description: string;
    configKeys: string[];
  }> {
    return ids
      .map((id) => this.templates.get(id))
      .filter((t): t is RegisteredTemplate => t !== undefined)
      .map((t) => ({
        id: t.id,
        category: t.category,
        description: t.description.slice(0, 180),
        configKeys: Object.keys(t.defaultConfig),
      }));
  }

  public mergeWithDefaults(templateId: string, partialConfig: Record<string, unknown>): Record<string, unknown> {
    const tpl = this.templates.get(templateId);
    if (!tpl) {
      throw new Error(`Unknown templateId '${templateId}'`);
    }
    return { ...tpl.defaultConfig, ...partialConfig };
  }

  /** Picks the template whose data contract & natural duration best match the scene's actual narration. */
  public findBestForDuration(
    candidateIds: string[],
    targetDurSec: number,
    excludeId?: string | null,
    preferredContracts?: TemplateDataContract[]
  ): RegisteredTemplate | undefined {
    const pool = candidateIds
      .map((id) => this.templates.get(id))
      .filter((t): t is RegisteredTemplate => t !== undefined && t.id !== excludeId);
    if (pool.length === 0) return undefined;

    const contractMatched =
      preferredContracts && preferredContracts.length > 0
        ? pool.filter((t) => preferredContracts.includes(t.dataContract))
        : pool;
    const activePool = contractMatched.length > 0 ? contractMatched : pool;

    return [...activePool].sort(
      (a, b) =>
        Math.abs(a.naturalDurationSec - targetDurSec) -
        Math.abs(b.naturalDurationSec - targetDurSec)
    )[0];
  }

  /**
   * Automatically populates a template's defaultConfig fields using REAL facts, entities,
   * and clauses from the scene's narration — eliminating placeholder strings like 'sovereign-ledger'.
   */
  public populateConfigFromNarration(
    templateId: string,
    spec: {
      narrationText: string;
      clauses?: Array<{ text: string }>;
      entities?: Array<{ text: string; label: string }>;
    }
  ): Record<string, unknown> {
    const tpl = this.templates.get(templateId);
    if (!tpl) return {};
    const out: Record<string, unknown> = structuredClone(tpl.defaultConfig);
    const clauses = (spec.clauses ?? []).map((c) => c.text.trim()).filter(Boolean);
    const firstClause = clauses[0] ?? spec.narrationText.slice(0, 80);
    const entities = spec.entities ?? [];
    const moneyEnt = entities.find((e) => e.label === "MONEY" || e.label === "PERCENT");
    const orgEnt = entities.find((e) => e.label === "ORG" || e.label === "PERSON");
    const dateEnt = entities.find((e) => e.label === "DATE" || e.label === "GPE");

    const shortHeadline = firstClause.split(/\s+/).slice(0, 7).join(" ").replace(/[.,;:]+$/, "");
    const eyebrow = (orgEnt?.text || dateEnt?.text || "INVESTIGATION").toUpperCase();

    for (const [k, val] of Object.entries(out)) {
      const kl = k.toLowerCase();
      if (k === "durationSec" || kl.includes("color") || kl.includes("path") || kl.includes("bg")) continue;
      if (typeof val === "string") {
        if (kl.includes("metric") || kl.includes("value") || kl.includes("number") || kl.includes("stat")) {
          if (moneyEnt) out[k] = moneyEnt.text;
        } else if (kl.includes("eyebrow") || kl.includes("badge") || kl.includes("source") || kl.includes("label") || kl.includes("brandshort")) {
          out[k] = eyebrow.slice(0, 28);
        } else if (kl.includes("brandtitle") || kl.includes("heading") || kl.includes("title")) {
          out[k] = shortHeadline.slice(0, 48);
        } else if (kl.includes("subtitle") || kl.includes("quote") || kl.includes("caption") || kl.includes("text")) {
          out[k] = firstClause.slice(0, 96);
        }
      } else if (Array.isArray(val) && val.length > 0) {
        if (typeof val[0] === "string") {
          const items = [
            ...entities.map((e) => `${e.label}: ${e.text}`),
            ...clauses.map((c) => c.slice(0, 56)),
          ].slice(0, Math.max(3, val.length));
          if (items.length > 0) out[k] = items;
        } else if (typeof val[0] === "object" && val[0] !== null && "text" in (val[0] as Record<string, unknown>)) {
          out[k] = (clauses.length > 0 ? clauses : [firstClause]).slice(0, 4).map((txt, idx) => ({
            ...(val[idx % val.length] as Record<string, unknown>),
            text: txt.slice(0, 72),
            highlight: idx === 0 || Boolean(moneyEnt && txt.includes(moneyEnt.text)),
          }));
        }
      }
    }
    out.durationSec = tpl.naturalDurationSec;
    return out;
  }
}
