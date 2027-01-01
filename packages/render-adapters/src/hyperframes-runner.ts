import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..", "..", "..");

export interface RenderCompositionOptions {
  projectDir: string;
  outputPath: string;
  composition?: string | null;
  fps?: number;
  quality?: "draft" | "standard" | "high";
  workers?: number;
  includeOutsideFiles?: boolean;
  browserGpu?: "auto" | "force" | "software";
  quiet?: boolean;
}

export interface RenderCompositionResult {
  exitCode: number;
  outputPath: string;
  stdout: string;
  stderr: string;
}

/**
 * Render an HTML composition deterministically using the local HyperFrames CLI.
 * Enforces --sdr, HYPERFRAMES_RENDER_LOCK=off, and local system Chrome detection.
 */
export function renderComposition({
  projectDir,
  outputPath,
  composition = null,
  fps = 24,
  quality = "draft",
  workers = 1,
  includeOutsideFiles = true,
  browserGpu = "auto",
  quiet = false,
}: RenderCompositionOptions): Promise<RenderCompositionResult> {
  const candidateClis = [
    resolve(REPO_ROOT, "packages", "render-adapters", "node_modules", "hyperframes", "bin", "hyperframes.mjs"),
    resolve(REPO_ROOT, "node_modules", "hyperframes", "bin", "hyperframes.mjs"),
  ];
  const hfCli = candidateClis.find((p) => existsSync(p));
  if (!hfCli) {
    throw new Error(`Local HyperFrames CLI not found in: ${candidateClis.join(", ")}`);
  }

  const absProjectDir = resolve(projectDir);
  const absOutput = resolve(outputPath);
  mkdirSync(dirname(absOutput), { recursive: true });

  const args = [
    hfCli,
    "render",
    absProjectDir,
    "--output",
    absOutput,
    "--fps",
    String(fps),
    "--quality",
    String(quality),
    "--workers",
    String(workers),
    "--sdr",
  ];

  if (composition) {
    args.push("--composition", composition);
  }
  if (includeOutsideFiles) {
    args.push("--include-outside-files");
  }
  if (browserGpu === "force") {
    args.push("--browser-gpu");
  } else if (browserGpu === "software") {
    args.push("--no-browser-gpu");
  }
  if (quiet) {
    args.push("--quiet");
  }

  const systemChrome = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  const childEnv: NodeJS.ProcessEnv = {
    ...process.env,
    HYPERFRAMES_RENDER_LOCK: "off",
  };
  if (!childEnv.HYPERFRAMES_BROWSER_PATH && existsSync(systemChrome)) {
    childEnv.HYPERFRAMES_BROWSER_PATH = systemChrome;
  }

  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, args, {
      cwd: REPO_ROOT,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      env: childEnv,
    });

    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });

    child.on("close", (exitCode) => {
      resolvePromise({
        exitCode: exitCode ?? 1,
        outputPath: absOutput,
        stdout,
        stderr,
      });
    });
  });
}
