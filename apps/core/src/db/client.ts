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

function openSqlite(dbPath: string): SqliteDatabase {
  const mod = require("node:sqlite") as {
    DatabaseSync: new (path: string) => SqliteDatabase;
  };
  return new mod.DatabaseSync(dbPath);
}

export type PacketStatus =
  | "pending"
  | "routed"
  | "assets_ready"
  | "building"
  | "built"
  | "failed";

export interface ScenePacketRow {
  id: string;
  chapterId: string;
  orderIndex: number;
  startMs: number;
  endMs: number;
  sceneType: string | null;
  templateId: string | null;
  buildMode: string | null;
  status: PacketStatus;
  workerModel: string | null;
  critiqueScore: number | null;
  specPath: string;
  modulePath: string | null;
  inputHash: string;
  updatedAt: string;
}

export class CoreDatabase {
  private readonly db: SqliteDatabase;

  constructor(dbPath: string) {
    if (dbPath !== ":memory:") {
      mkdirSync(dirname(dbPath), { recursive: true });
    }
    this.db = openSqlite(dbPath);
    this.db.exec("PRAGMA journal_mode = WAL;");
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.db.exec("PRAGMA busy_timeout = 5000;");
    this.migrate();
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        slug TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'active',
        stage TEXT NOT NULL DEFAULT 'init',
        root_path TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chapters (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        chapter_key TEXT NOT NULL,
        audio_path TEXT,
        timeline_path TEXT NOT NULL,
        packets_dir TEXT NOT NULL,
        duration_ms INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending',
        aroll_cursor_sec REAL NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL,
        UNIQUE(project_id, chapter_key)
      );

      CREATE TABLE IF NOT EXISTS scene_packets (
        id TEXT PRIMARY KEY,
        chapter_id TEXT NOT NULL,
        order_index INTEGER NOT NULL,
        start_ms INTEGER NOT NULL,
        end_ms INTEGER NOT NULL,
        scene_type TEXT,
        template_id TEXT,
        build_mode TEXT,
        status TEXT NOT NULL DEFAULT 'pending',
        worker_model TEXT,
        critique_score REAL,
        spec_path TEXT NOT NULL,
        module_path TEXT,
        input_hash TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        chapter_id TEXT NOT NULL,
        scene_id TEXT,
        stage TEXT NOT NULL,
        status TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 1,
        input_hash TEXT NOT NULL,
        error_log TEXT,
        started_at TEXT NOT NULL,
        finished_at TEXT
      );

      CREATE TABLE IF NOT EXISTS asset_ledger (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chapter_id TEXT NOT NULL,
        scene_id TEXT NOT NULL,
        asset_key TEXT NOT NULL,
        asset_type TEXT NOT NULL,
        query_text TEXT,
        template_id TEXT,
        aroll_offset_sec REAL,
        sha256 TEXT,
        recorded_at TEXT NOT NULL,
        UNIQUE(chapter_id, asset_key)
      );

      CREATE TABLE IF NOT EXISTS approvals (
        id TEXT PRIMARY KEY,
        chapter_id TEXT NOT NULL,
        checkpoint TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        notes TEXT,
        decided_at TEXT
      );
    `);
  }

  public upsertProject(params: { id: string; slug: string; rootPath: string; stage?: string }): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO projects (id, slug, status, stage, root_path, updated_at)
         VALUES (?, ?, 'active', ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           stage = excluded.stage,
           root_path = excluded.root_path,
           updated_at = excluded.updated_at`
      )
      .run(params.id, params.slug, params.stage ?? "init", params.rootPath, now);
  }

  public upsertChapter(params: {
    id: string;
    projectId: string;
    chapterKey: string;
    audioPath?: string;
    timelinePath: string;
    packetsDir: string;
    durationMs: number;
    status?: string;
  }): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO chapters (id, project_id, chapter_key, audio_path, timeline_path, packets_dir, duration_ms, status, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           duration_ms = excluded.duration_ms,
           status = excluded.status,
           updated_at = excluded.updated_at`
      )
      .run(
        params.id,
        params.projectId,
        params.chapterKey,
        params.audioPath ?? null,
        params.timelinePath,
        params.packetsDir,
        params.durationMs,
        params.status ?? "ingested",
        now
      );
  }

  public upsertScenePacket(pkt: {
    id: string;
    chapterId: string;
    orderIndex: number;
    startMs: number;
    endMs: number;
    specPath: string;
    inputHash: string;
  }): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO scene_packets (id, chapter_id, order_index, start_ms, end_ms, status, spec_path, input_hash, updated_at)
         VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           order_index = excluded.order_index,
           start_ms = excluded.start_ms,
           end_ms = excluded.end_ms,
           spec_path = excluded.spec_path,
           status = CASE WHEN scene_packets.input_hash = excluded.input_hash THEN scene_packets.status ELSE 'pending' END,
           input_hash = excluded.input_hash,
           updated_at = excluded.updated_at`
      )
      .run(pkt.id, pkt.chapterId, pkt.orderIndex, pkt.startMs, pkt.endMs, pkt.specPath, pkt.inputHash, now);
  }

  public updatePacketState(
    packetId: string,
    patch: {
      status?: PacketStatus;
      sceneType?: string;
      templateId?: string | null;
      buildMode?: string;
      workerModel?: string;
      critiqueScore?: number;
      modulePath?: string;
    }
  ): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE scene_packets
         SET status = COALESCE(?, status),
             scene_type = COALESCE(?, scene_type),
             template_id = COALESCE(?, template_id),
             build_mode = COALESCE(?, build_mode),
             worker_model = COALESCE(?, worker_model),
             critique_score = COALESCE(?, critique_score),
             module_path = COALESCE(?, module_path),
             updated_at = ?
         WHERE id = ?`
      )
      .run(
        patch.status ?? null,
        patch.sceneType ?? null,
        patch.templateId ?? null,
        patch.buildMode ?? null,
        patch.workerModel ?? null,
        patch.critiqueScore ?? null,
        patch.modulePath ?? null,
        now,
        packetId
      );
  }

  /** Atomically claims 1 assets_ready packet for a parallel Stage 4 worker. */
  public claimNextPacketForBuild(chapterId: string): ScenePacketRow | null {
    const now = new Date().toISOString();
    const row = this.db
      .prepare(
        `UPDATE scene_packets
         SET status = 'building', updated_at = ?
         WHERE id = (
           SELECT id FROM scene_packets
           WHERE chapter_id = ? AND status = 'assets_ready'
           ORDER BY order_index ASC
           LIMIT 1
         )
         RETURNING *`
      )
      .get(now, chapterId);
    return row ? this.mapPacket(row) : null;
  }

  public listChapterPackets(chapterId: string): ScenePacketRow[] {
    const rows = this.db
      .prepare("SELECT * FROM scene_packets WHERE chapter_id = ? ORDER BY order_index ASC")
      .all(chapterId);
    return rows.map((r) => this.mapPacket(r));
  }

  public recordAssetUsage(entry: {
    chapterId: string;
    sceneId: string;
    assetKey: string;
    assetType: string;
    queryText?: string;
    templateId?: string;
    arollOffsetSec?: number;
    sha256?: string;
  }): { inserted: boolean; conflictReason?: string } {
    const now = new Date().toISOString();
    try {
      this.db
        .prepare(
          `INSERT INTO asset_ledger
            (chapter_id, scene_id, asset_key, asset_type, query_text, template_id, aroll_offset_sec, sha256, recorded_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          entry.chapterId,
          entry.sceneId,
          entry.assetKey,
          entry.assetType,
          entry.queryText ?? null,
          entry.templateId ?? null,
          entry.arollOffsetSec ?? null,
          entry.sha256 ?? null,
          now
        );
      return { inserted: true };
    } catch (err) {
      return {
        inserted: false,
        conflictReason: err instanceof Error ? err.message : "duplicate_asset_key",
      };
    }
  }

  public listChapterAssets(chapterId: string): Array<Record<string, unknown>> {
    return this.db
      .prepare("SELECT * FROM asset_ledger WHERE chapter_id = ? ORDER BY id ASC")
      .all(chapterId);
  }

  public getAndAdvanceARollCursor(chapterId: string, durationSec: number): number {
    const row = this.db
      .prepare("SELECT aroll_cursor_sec FROM chapters WHERE id = ?")
      .get(chapterId);
    const current = Number(row?.aroll_cursor_sec ?? 0);
    const next = Number((current + Math.max(0.5, durationSec)).toFixed(3));
    this.db
      .prepare("UPDATE chapters SET aroll_cursor_sec = ?, updated_at = ? WHERE id = ?")
      .run(next, new Date().toISOString(), chapterId);
    return current;
  }

  public recordJob(job: {
    id: string;
    projectId: string;
    chapterId: string;
    sceneId?: string;
    stage: string;
    status: string;
    inputHash: string;
    errorLog?: string;
  }): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO jobs (id, project_id, chapter_id, scene_id, stage, status, input_hash, error_log, started_at, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           status = excluded.status,
           attempts = jobs.attempts + 1,
           error_log = excluded.error_log,
           finished_at = excluded.finished_at`
      )
      .run(
        job.id,
        job.projectId,
        job.chapterId,
        job.sceneId ?? null,
        job.stage,
        job.status,
        job.inputHash,
        job.errorLog ?? null,
        now,
        job.status === "done" || job.status === "failed" ? now : null
      );
  }

  public listProjects(): Array<Record<string, unknown>> {
    return this.db.prepare("SELECT * FROM projects ORDER BY updated_at DESC").all();
  }

  public setApproval(id: string, chapterId: string, checkpoint: string, status: string, notes?: string): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO approvals (id, chapter_id, checkpoint, status, notes, decided_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET status = excluded.status, notes = excluded.notes, decided_at = excluded.decided_at`
      )
      .run(id, chapterId, checkpoint, status, notes ?? null, now);
  }

  private mapPacket(r: Record<string, unknown>): ScenePacketRow {
    return {
      id: String(r.id),
      chapterId: String(r.chapter_id),
      orderIndex: Number(r.order_index),
      startMs: Number(r.start_ms),
      endMs: Number(r.end_ms),
      sceneType: r.scene_type ? String(r.scene_type) : null,
      templateId: r.template_id ? String(r.template_id) : null,
      buildMode: r.build_mode ? String(r.build_mode) : null,
      status: String(r.status) as PacketStatus,
      workerModel: r.worker_model ? String(r.worker_model) : null,
      critiqueScore: r.critique_score !== null && r.critique_score !== undefined ? Number(r.critique_score) : null,
      specPath: String(r.spec_path),
      modulePath: r.module_path ? String(r.module_path) : null,
      inputHash: String(r.input_hash),
      updatedAt: String(r.updated_at),
    };
  }

  public close(): void {
    this.db.close();
  }
}
