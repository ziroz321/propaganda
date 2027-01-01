import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createRequire } from "node:module";

interface SqliteStatement {
  run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Array<Record<string, unknown>>;
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  close(): void;
}

const require = createRequire(import.meta.url);

function openNodeSqlite(dbPath: string): SqliteDatabase {
  const mod = require("node:sqlite") as {
    DatabaseSync: new (path: string) => SqliteDatabase;
  };
  return new mod.DatabaseSync(dbPath);
}

export interface QuotaRow {
  provider: string;
  model: string;
  rpmWindowStartMs: number;
  rpmWindowCount: number;
  rpmCooldownUntilMs: number;
  rpdDateUtc: string;
  rpdCount: number;
  rpdExhaustedDateUtc: string | null;
  consecutiveErrors: number;
  avgLatencyMs: number;
  totalSuccess: number;
  totalFailures: number;
  lastError: string | null;
  updatedAt: string;
}

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export class QuotaStore {
  private readonly db: SqliteDatabase;
  private readonly defaultCooldownMs: number;

  constructor(dbPath: string, defaultCooldownSeconds = 65) {
    if (dbPath !== ":memory:") {
      mkdirSync(dirname(dbPath), { recursive: true });
    }
    this.db = openNodeSqlite(dbPath);
    this.defaultCooldownMs = defaultCooldownSeconds * 1000;
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA busy_timeout = 5000;");
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS model_quotas (
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        rpm_window_start_ms INTEGER NOT NULL DEFAULT 0,
        rpm_window_count INTEGER NOT NULL DEFAULT 0,
        rpm_cooldown_until_ms INTEGER NOT NULL DEFAULT 0,
        rpd_date_utc TEXT NOT NULL DEFAULT '',
        rpd_count INTEGER NOT NULL DEFAULT 0,
        rpd_exhausted_date_utc TEXT,
        consecutive_errors INTEGER NOT NULL DEFAULT 0,
        avg_latency_ms REAL NOT NULL DEFAULT 0,
        total_success INTEGER NOT NULL DEFAULT 0,
        total_failures INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        updated_at TEXT NOT NULL,
        PRIMARY KEY (provider, model)
      );
    `);
  }

  private ensureRow(provider: string, model: string): QuotaRow {
    const now = Date.now();
    const today = todayUtc();
    const existing = this.db
      .prepare("SELECT * FROM model_quotas WHERE provider = ? AND model = ?")
      .get(provider, model);

    if (!existing) {
      this.db
        .prepare(
          `INSERT INTO model_quotas
            (provider, model, rpm_window_start_ms, rpm_window_count, rpm_cooldown_until_ms, rpd_date_utc, rpd_count, updated_at)
           VALUES (?, ?, ?, 0, 0, ?, 0, ?)`
        )
        .run(provider, model, now, today, new Date(now).toISOString());
      return {
        provider,
        model,
        rpmWindowStartMs: now,
        rpmWindowCount: 0,
        rpmCooldownUntilMs: 0,
        rpdDateUtc: today,
        rpdCount: 0,
        rpdExhaustedDateUtc: null,
        consecutiveErrors: 0,
        avgLatencyMs: 0,
        totalSuccess: 0,
        totalFailures: 0,
        lastError: null,
        updatedAt: new Date(now).toISOString(),
      };
    }

    return {
      provider: String(existing.provider),
      model: String(existing.model),
      rpmWindowStartMs: Number(existing.rpm_window_start_ms),
      rpmWindowCount: Number(existing.rpm_window_count),
      rpmCooldownUntilMs: Number(existing.rpm_cooldown_until_ms),
      rpdDateUtc: String(existing.rpd_date_utc),
      rpdCount: Number(existing.rpd_count),
      rpdExhaustedDateUtc: existing.rpd_exhausted_date_utc ? String(existing.rpd_exhausted_date_utc) : null,
      consecutiveErrors: Number(existing.consecutive_errors),
      avgLatencyMs: Number(existing.avg_latency_ms),
      totalSuccess: Number(existing.total_success),
      totalFailures: Number(existing.total_failures),
      lastError: existing.last_error ? String(existing.last_error) : null,
      updatedAt: String(existing.updated_at),
    };
  }

  public isAvailable(
    provider: string,
    model: string,
    limits: { rpm?: number | null; rpd?: number | null },
    nowMs = Date.now()
  ): { available: boolean; reason?: string } {
    const row = this.ensureRow(provider, model);
    const today = todayUtc();

    if (row.rpdExhaustedDateUtc === today) {
      return { available: false, reason: "rpd_exhausted_today" };
    }

    if (row.rpmCooldownUntilMs > nowMs) {
      return {
        available: false,
        reason: `rpm_cooldown_${Math.ceil((row.rpmCooldownUntilMs - nowMs) / 1000)}s`,
      };
    }

    const rpdCountToday = row.rpdDateUtc === today ? row.rpdCount : 0;
    if (limits.rpd && rpdCountToday >= limits.rpd) {
      return { available: false, reason: `rpd_cap_${rpdCountToday}/${limits.rpd}` };
    }

    const withinMinute = nowMs - row.rpmWindowStartMs < 60_000;
    const rpmCountNow = withinMinute ? row.rpmWindowCount : 0;
    if (limits.rpm && rpmCountNow >= limits.rpm) {
      return { available: false, reason: `rpm_cap_${rpmCountNow}/${limits.rpm}` };
    }

    return { available: true };
  }

  public recordSuccess(provider: string, model: string, latencyMs: number, nowMs = Date.now()): void {
    const row = this.ensureRow(provider, model);
    const today = todayUtc();
    const withinMinute = nowMs - row.rpmWindowStartMs < 60_000;
    const nextRpmStart = withinMinute ? row.rpmWindowStartMs : nowMs;
    const nextRpmCount = withinMinute ? row.rpmWindowCount + 1 : 1;
    const nextRpdCount = row.rpdDateUtc === today ? row.rpdCount + 1 : 1;
    const nextTotalSuccess = row.totalSuccess + 1;
    const nextAvgLatency =
      row.totalSuccess === 0 ? latencyMs : row.avgLatencyMs * 0.8 + latencyMs * 0.2;

    this.db
      .prepare(
        `UPDATE model_quotas
         SET rpm_window_start_ms = ?,
             rpm_window_count = ?,
             rpd_date_utc = ?,
             rpd_count = ?,
             consecutive_errors = 0,
             avg_latency_ms = ?,
             total_success = ?,
             last_error = NULL,
             updated_at = ?
         WHERE provider = ? AND model = ?`
      )
      .run(
        nextRpmStart,
        nextRpmCount,
        today,
        nextRpdCount,
        nextAvgLatency,
        nextTotalSuccess,
        new Date(nowMs).toISOString(),
        provider,
        model
      );
  }

  public recordRateLimit(
    provider: string,
    model: string,
    kind: "rpm" | "rpd",
    errorMessage: string,
    cooldownMs = this.defaultCooldownMs,
    nowMs = Date.now()
  ): void {
    const row = this.ensureRow(provider, model);
    const today = todayUtc();

    if (kind === "rpd") {
      this.db
        .prepare(
          `UPDATE model_quotas
           SET rpd_exhausted_date_utc = ?,
               consecutive_errors = ?,
               total_failures = ?,
               last_error = ?,
               updated_at = ?
           WHERE provider = ? AND model = ?`
        )
        .run(
          today,
          row.consecutiveErrors + 1,
          row.totalFailures + 1,
          errorMessage.slice(0, 500),
          new Date(nowMs).toISOString(),
          provider,
          model
        );
      return;
    }

    this.db
      .prepare(
        `UPDATE model_quotas
         SET rpm_cooldown_until_ms = ?,
             consecutive_errors = ?,
             total_failures = ?,
             last_error = ?,
             updated_at = ?
         WHERE provider = ? AND model = ?`
      )
      .run(
        nowMs + cooldownMs,
        row.consecutiveErrors + 1,
        row.totalFailures + 1,
        errorMessage.slice(0, 500),
        new Date(nowMs).toISOString(),
        provider,
        model
      );
  }

  public recordFailure(provider: string, model: string, errorMessage: string, nowMs = Date.now()): void {
    const row = this.ensureRow(provider, model);
    const backoffMs = Math.min(300_000, 10_000 * Math.pow(2, Math.min(4, row.consecutiveErrors)));
    this.db
      .prepare(
        `UPDATE model_quotas
         SET rpm_cooldown_until_ms = ?,
             consecutive_errors = ?,
             total_failures = ?,
             last_error = ?,
             updated_at = ?
         WHERE provider = ? AND model = ?`
      )
      .run(
        nowMs + backoffMs,
        row.consecutiveErrors + 1,
        row.totalFailures + 1,
        errorMessage.slice(0, 500),
        new Date(nowMs).toISOString(),
        provider,
        model
      );
  }

  public listAll(): QuotaRow[] {
    const rows = this.db
      .prepare("SELECT * FROM model_quotas ORDER BY provider, model")
      .all();
    return rows.map((r) => ({
      provider: String(r.provider),
      model: String(r.model),
      rpmWindowStartMs: Number(r.rpm_window_start_ms),
      rpmWindowCount: Number(r.rpm_window_count),
      rpmCooldownUntilMs: Number(r.rpm_cooldown_until_ms),
      rpdDateUtc: String(r.rpd_date_utc),
      rpdCount: Number(r.rpd_count),
      rpdExhaustedDateUtc: r.rpd_exhausted_date_utc ? String(r.rpd_exhausted_date_utc) : null,
      consecutiveErrors: Number(r.consecutive_errors),
      avgLatencyMs: Number(r.avg_latency_ms),
      totalSuccess: Number(r.total_success),
      totalFailures: Number(r.total_failures),
      lastError: r.last_error ? String(r.last_error) : null,
      updatedAt: String(r.updated_at),
    }));
  }

  public close(): void {
    this.db.close();
  }
}
