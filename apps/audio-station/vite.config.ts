import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { extname, resolve } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const REPO_ROOT = resolve(__dirname, "..", "..");
const SFX_DIR = resolve(REPO_ROOT, "packages", "brand-kit", "assets", "sfx");
const CATALOG_PATH = resolve(SFX_DIR, "sfx_catalog.json");
const TASTE_LOG_PATH = resolve(REPO_ROOT, "docs", "sound-taste-log.json");
const PY_EXE = resolve(REPO_ROOT, "workers", "python-media", ".venv", "Scripts", "python.exe");
const MIX_SCRIPT = resolve(REPO_ROOT, "workers", "python-media", "cli", "mix_sfx_master.py");
const FETCH_OV_SCRIPT = resolve(REPO_ROOT, "workers", "python-media", "cli", "fetch_openverse_sfx.py");

interface SegmentDef {
  id: string;
  label: string;
  durationSec: number;
  videoPath: string;
  narrationPath: string;
  eventsPath: string;
  masterWavPath: string;
  sfxStemPath: string;
  auditPath: string;
  finalMp4Path: string;
}

const SEGMENTS: SegmentDef[] = [
  {
    id: "blind_120_165",
    label: "Train R1 · 02:00–02:45 (45s)",
    durationSec: 45.0,
    videoPath: resolve(REPO_ROOT, "projects/train_r1/track2_editing/renders/blind_120_165_360p_video.mp4"),
    narrationPath: resolve(REPO_ROOT, "projects/train_r1/track2_editing/audio/clip_120_165.wav"),
    eventsPath: resolve(REPO_ROOT, "projects/train_r1/track2_editing/audio/sfx_events_120_165.json"),
    masterWavPath: resolve(REPO_ROOT, "projects/train_r1/track2_editing/audio/master_120_165.wav"),
    sfxStemPath: resolve(REPO_ROOT, "projects/train_r1/track2_editing/audio/sfx_stem_120_165.wav"),
    auditPath: resolve(REPO_ROOT, "projects/train_r1/track2_editing/audio/sfx_audit_120_165.json"),
    finalMp4Path: resolve(REPO_ROOT, "projects/train_r1/track2_editing/renders/blind_120_165_360p_preview.mp4"),
  },
  {
    id: "test_3d_hybrid_rules",
    label: "3D / 2.5D Rules Proof (24s)",
    durationSec: 24.0,
    videoPath: resolve(REPO_ROOT, "projects/test_3d_hybrid_rules/renders/showcase_360p_video.mp4"),
    narrationPath: resolve(REPO_ROOT, "projects/test_3d_hybrid_rules/audio/base_24s.wav"),
    eventsPath: resolve(REPO_ROOT, "projects/test_3d_hybrid_rules/audio/sfx_events.json"),
    masterWavPath: resolve(REPO_ROOT, "projects/test_3d_hybrid_rules/audio/master_sfx_24s.wav"),
    sfxStemPath: resolve(REPO_ROOT, "projects/test_3d_hybrid_rules/audio/sfx_stem_24s.wav"),
    auditPath: resolve(REPO_ROOT, "projects/test_3d_hybrid_rules/audio/sfx_audit_report.json"),
    finalMp4Path: resolve(REPO_ROOT, "projects/test_3d_hybrid_rules/renders/test_3d_hybrid_rules_360p_preview.mp4"),
  },
];

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function readJsonBody(req: IncomingMessage): Promise<any> {
  return new Promise((resolveBody, reject) => {
    let buf = "";
    req.on("data", (chunk) => (buf += chunk.toString()));
    req.on("end", () => {
      try {
        resolveBody(buf ? JSON.parse(buf) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", reject);
  });
}

function streamFile(req: IncomingMessage, res: ServerResponse, filePath: string) {
  if (!existsSync(filePath)) {
    res.statusCode = 404;
    res.end("Not found");
    return;
  }
  const stat = statSync(filePath);
  const ext = extname(filePath).toLowerCase();
  const mime =
    ext === ".mp4" ? "video/mp4" : ext === ".wav" ? "audio/wav" : ext === ".mp3" ? "audio/mpeg" : "application/octet-stream";

  const range = req.headers.range;
  if (range) {
    const [startStr, endStr] = range.replace(/bytes=/, "").split("-");
    const start = parseInt(startStr, 10);
    const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
    res.statusCode = 206;
    res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Length", String(end - start + 1));
    res.setHeader("Content-Type", mime);
    createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.statusCode = 200;
    res.setHeader("Content-Length", String(stat.size));
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Content-Type", mime);
    createReadStream(filePath).pipe(res);
  }
}

function appendTasteLogs(entries: any[]) {
  if (!entries || entries.length === 0) return;
  let existing: any[] = [];
  if (existsSync(TASTE_LOG_PATH)) {
    try {
      const parsed = JSON.parse(readFileSync(TASTE_LOG_PATH, "utf8"));
      if (Array.isArray(parsed.entries)) existing = parsed.entries;
    } catch {
      existing = [];
    }
  }
  const merged = [...existing, ...entries];
  mkdirSync(resolve(REPO_ROOT, "docs"), { recursive: true });
  writeFileSync(
    TASTE_LOG_PATH,
    JSON.stringify({ updatedAt: new Date().toISOString(), count: merged.length, entries: merged }, null, 2) + "\n",
    "utf8",
  );
}

function audioStationApi(): Plugin {
  return {
    name: "propaganda-audio-station-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlObj = new URL(req.url || "/", "http://127.0.0.1");
        const pathname = urlObj.pathname;

        try {
          if (pathname === "/api/segments" && req.method === "GET") {
            const available = SEGMENTS.filter((s) => existsSync(s.eventsPath)).map((s) => ({
              id: s.id,
              label: s.label,
              durationSec: s.durationSec,
            }));
            return sendJson(res, 200, { segments: available });
          }

          if (pathname === "/api/catalog" && req.method === "GET") {
            const catalog = JSON.parse(readFileSync(CATALOG_PATH, "utf8"));
            return sendJson(res, 200, catalog);
          }

          if (pathname.startsWith("/api/sfx/") && req.method === "GET") {
            const rel = decodeURIComponent(pathname.slice("/api/sfx/".length));
            const target = resolve(SFX_DIR, rel);
            if (!target.startsWith(SFX_DIR)) {
              res.statusCode = 403;
              return res.end("Forbidden");
            }
            return streamFile(req, res, target);
          }

          const segMatch = pathname.match(/^\/api\/segment\/([^/]+)(?:\/(video|narration|save|remix))?$/);
          if (segMatch) {
            const seg = SEGMENTS.find((s) => s.id === segMatch[1]);
            if (!seg) return sendJson(res, 404, { error: "Segment not found" });
            const action = segMatch[2];

            if (!action && req.method === "GET") {
              const events = existsSync(seg.eventsPath) ? JSON.parse(readFileSync(seg.eventsPath, "utf8")) : [];
              const audit = existsSync(seg.auditPath) ? JSON.parse(readFileSync(seg.auditPath, "utf8")) : null;
              return sendJson(res, 200, {
                id: seg.id,
                label: seg.label,
                durationSec: seg.durationSec,
                videoUrl: `/api/segment/${seg.id}/video`,
                narrationUrl: `/api/segment/${seg.id}/narration`,
                events,
                audit,
              });
            }

            if (action === "video" && req.method === "GET") {
              const vid = existsSync(seg.videoPath) ? seg.videoPath : seg.finalMp4Path;
              return streamFile(req, res, vid);
            }

            if (action === "narration" && req.method === "GET") {
              return streamFile(req, res, seg.narrationPath);
            }

            if ((action === "save" || action === "remix") && req.method === "POST") {
              const body = await readJsonBody(req);
              const events = Array.isArray(body.events) ? body.events : [];
              writeFileSync(seg.eventsPath, JSON.stringify(events, null, 2) + "\n", "utf8");
              if (Array.isArray(body.tasteLogs) && body.tasteLogs.length > 0) {
                appendTasteLogs(body.tasteLogs);
              }
              if (action === "save") {
                return sendJson(res, 200, { ok: true, savedCount: events.length });
              }

              // Re-Mix via mix_sfx_master.py + FFmpeg remux
              const mix = spawnSync(
                PY_EXE,
                [
                  MIX_SCRIPT,
                  "--narration",
                  seg.narrationPath,
                  "--events-json",
                  seg.eventsPath,
                  "--sfx-stem-out",
                  seg.sfxStemPath,
                  "--audit-out",
                  seg.auditPath,
                  "--out",
                  seg.masterWavPath,
                ],
                { encoding: "utf8" },
              );
              if (mix.status !== 0) {
                return sendJson(res, 500, { error: "Mix failed", detail: mix.stderr || mix.stdout });
              }
              const vidIn = existsSync(seg.videoPath) ? seg.videoPath : seg.finalMp4Path;
              const mux = spawnSync(
                "ffmpeg",
                [
                  "-y",
                  "-loglevel",
                  "error",
                  "-i",
                  vidIn,
                  "-i",
                  seg.masterWavPath,
                  "-c:v",
                  "copy",
                  "-c:a",
                  "aac",
                  "-b:a",
                  "192k",
                  "-shortest",
                  "-movflags",
                  "+faststart",
                  seg.finalMp4Path,
                ],
                { encoding: "utf8" },
              );
              if (mux.status !== 0) {
                return sendJson(res, 500, { error: "FFmpeg mux failed", detail: mux.stderr });
              }
              const audit = existsSync(seg.auditPath) ? JSON.parse(readFileSync(seg.auditPath, "utf8")) : null;
              return sendJson(res, 200, { ok: true, audit, outputMp4: seg.finalMp4Path });
            }
          }

          if (pathname === "/api/openverse/proxy" && req.method === "GET") {
            const targetUrl = urlObj.searchParams.get("url") || "";
            if (!targetUrl.startsWith("https://")) {
              res.statusCode = 400;
              return res.end("Invalid URL");
            }
            const upstream = await fetch(targetUrl, {
              headers: { "User-Agent": "PROPAGANDA-Audio-Station/1.0" },
            });
            res.statusCode = upstream.status;
            res.setHeader("Content-Type", upstream.headers.get("content-type") || "audio/mpeg");
            const buf = Buffer.from(await upstream.arrayBuffer());
            res.setHeader("Content-Length", String(buf.length));
            return res.end(buf);
          }

          if (pathname === "/api/openverse/search" && req.method === "GET") {
            const q = (urlObj.searchParams.get("q") || "").trim();
            if (!q) return sendJson(res, 200, { results: [] });
            const run = spawnSync(PY_EXE, [FETCH_OV_SCRIPT, "--query", q, "--max-duration", "8.0", "--search-only"], {
              encoding: "utf8",
            });
            if (run.status !== 0) {
              return sendJson(res, 502, { error: "Openverse search failed", detail: run.stderr });
            }
            return sendJson(res, 200, JSON.parse(run.stdout || '{"results":[]}'));
          }

          if (pathname === "/api/openverse/import" && req.method === "POST") {
            const body = await readJsonBody(req);
            const q = String(body.query || "").trim();
            const category = String(body.category || "ui_motion");
            if (!q) return sendJson(res, 400, { error: "Missing query" });
            const run = spawnSync(
              PY_EXE,
              [FETCH_OV_SCRIPT, "--query", q, "--category", category, "--max-duration", "8.0", "--limit", "1"],
              { encoding: "utf8" },
            );
            if (run.status !== 0) {
              return sendJson(res, 500, { error: "Openverse import failed", detail: run.stderr || run.stdout });
            }
            const catalog = JSON.parse(readFileSync(CATALOG_PATH, "utf8"));
            return sendJson(res, 200, { ok: true, catalog });
          }

          next();
        } catch (err) {
          sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), audioStationApi()],
  server: {
    host: "127.0.0.1",
    port: 5174,
  },
});
