import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { TemplateManifestSchema, type TemplateManifest } from "@propaganda/schemas";

export interface LoadedTemplate {
  id: string;
  dir: string;
  manifest: TemplateManifest;
  schema: Record<string, unknown>;
  defaultConfig: Record<string, unknown>;
  entryPath: string;
  contactSheetPath: string;
}

export function listTemplates(templatesRoot: string): LoadedTemplate[] {
  const absRoot = resolve(templatesRoot);
  if (!existsSync(absRoot)) return [];

  const dirs = readdirSync(absRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const results: LoadedTemplate[] = [];
  for (const dirName of dirs) {
    const dir = join(absRoot, dirName);
    const manifestPath = join(dir, "manifest.json");
    if (!existsSync(manifestPath)) continue;

    const rawManifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    const manifest = TemplateManifestSchema.parse(rawManifest);

    const schemaPath = join(dir, manifest.schemaFile);
    const defaultConfigPath = join(dir, manifest.defaultConfigFile);
    const entryPath = join(dir, manifest.entryFile);
    const contactSheetPath = join(dir, manifest.contactSheetPath);

    if (!existsSync(schemaPath)) {
      throw new Error(`Template ${manifest.id}: missing ${manifest.schemaFile}`);
    }
    if (!existsSync(defaultConfigPath)) {
      throw new Error(`Template ${manifest.id}: missing ${manifest.defaultConfigFile}`);
    }
    if (!existsSync(entryPath)) {
      throw new Error(`Template ${manifest.id}: missing ${manifest.entryFile}`);
    }

    const schema = JSON.parse(readFileSync(schemaPath, "utf8"));
    const defaultConfig = JSON.parse(readFileSync(defaultConfigPath, "utf8"));

    results.push({
      id: manifest.id,
      dir,
      manifest,
      schema,
      defaultConfig,
      entryPath,
      contactSheetPath,
    });
  }
  return results;
}

export function computeRenderHash(input: Record<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify(input)).digest("hex").slice(0, 16);
}

/**
 * Generates a 3x2 visual contact sheet (6 evenly distributed frames: start -> peak -> exit)
 * using HyperFrames deterministic snapshot + FFmpeg tile filter.
 */
export function generateTemplateContactSheet(
  tpl: LoadedTemplate,
  repoRoot: string,
  configOverride?: Record<string, unknown>,
): string {
  const cfg = { ...tpl.defaultConfig, ...(configOverride ?? {}) };
  const durationSec = Number(cfg.durationSec ?? 6);
  const tmpDir = join(tpl.dir, ".tmp-contact-frames");
  mkdirSync(tmpDir, { recursive: true });
  mkdirSync(dirname(tpl.contactSheetPath), { recursive: true });

  // Expose @brand-kit/ assets over HTTP inside tmpDir via directory junction (zero-copy)
  const brandAssetsRoot = resolve(repoRoot, "packages", "brand-kit", "assets");
  const brandLink = join(tmpDir, "brand-assets");
  if (!existsSync(brandLink)) {
    symlinkSync(brandAssetsRoot, brandLink, "junction");
  }
  const resolvedCfgJson = JSON.stringify(cfg).replaceAll("@brand-kit/", "./brand-assets/");

  // Build an ephemeral render dir with injected config
  const htmlRaw = readFileSync(tpl.entryPath, "utf8");
  const injected = htmlRaw
    .replace("/*__PROPAGANDA_CONFIG__*/", `window.__PROPAGANDA_CONFIG__ = ${resolvedCfgJson};`)
    .replace(/data-duration="[^"]*"/, `data-duration="${durationSec}"`);
  writeFileSync(join(tmpDir, "index.html"), injected, "utf8");

  // 6 key frames across the template lifecycle (entry, early, mid, peak, late, exit)
  const ratios = [0.06, 0.22, 0.42, 0.62, 0.80, 0.94];
  const atTimes = ratios
    .map((r) => Math.max(0.05, Math.min(durationSec - 0.05, +(durationSec * r).toFixed(2))))
    .join(",");

  const framesOutDir = join(tmpDir, "frames");
  mkdirSync(framesOutDir, { recursive: true });

  const candidateClis = [
    resolve(repoRoot, "packages", "render-adapters", "node_modules", "hyperframes", "bin", "hyperframes.mjs"),
    resolve(repoRoot, "node_modules", "hyperframes", "bin", "hyperframes.mjs"),
  ];
  const hfCli = candidateClis.find((p) => existsSync(p));
  if (!hfCli) {
    throw new Error(`HyperFrames CLI not found in: ${candidateClis.join(", ")}`);
  }
  const systemChrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HYPERFRAMES_RENDER_LOCK: "off",
    ...(existsSync(systemChrome) && !process.env.HYPERFRAMES_BROWSER_PATH
      ? { HYPERFRAMES_BROWSER_PATH: systemChrome }
      : {}),
  };

  const res = spawnSync(
    process.execPath,
    [hfCli, "snapshot", tmpDir, "--at", atTimes, "--no-end", "--output", framesOutDir],
    { cwd: repoRoot, env, encoding: "utf8" },
  );
  if (res.status !== 0) {
    throw new Error(
      `HyperFrames snapshot failed for ${tpl.id}:\n${res.stdout}\n${res.stderr}`,
    );
  }

  // Collect captured PNGs (exclude any auto contact-sheet jpg) in chronological order
  const capturedPngs = readdirSync(framesOutDir)
    .filter((f) => f.endsWith(".png"))
    .sort((a, b) => {
      const na = parseFloat(a.replace(/[^0-9.]/g, "")) || 0;
      const nb = parseFloat(b.replace(/[^0-9.]/g, "")) || 0;
      return na - nb;
    });

  if (capturedPngs.length < 6) {
    throw new Error(`Expected 6 frames for ${tpl.id}, got ${capturedPngs.length} in ${framesOutDir}`);
  }

  // Build concat inputs for FFmpeg tile=3x2 (1920x720 total, 640x360 per tile)
  const ffInputs: string[] = [];
  for (let i = 0; i < 6; i++) {
    ffInputs.push("-i", join(framesOutDir, capturedPngs[i]));
  }
  const ffArgs = [
    "-y",
    "-v",
    "error",
    ...ffInputs,
    "-filter_complex",
    "[0:v][1:v][2:v][3:v][4:v][5:v]xstack=inputs=6:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0,scale=1920:720:flags=lanczos[out]",
    "-map",
    "[out]",
    "-frames:v",
    "1",
    tpl.contactSheetPath,
  ];
  const ff = spawnSync("ffmpeg", ffArgs, { encoding: "utf8" });
  rmSync(tmpDir, { recursive: true, force: true });
  if (ff.status !== 0) {
    throw new Error(`FFmpeg contact sheet stitch failed for ${tpl.id}: ${ff.stderr}`);
  }

  return tpl.contactSheetPath;
}
