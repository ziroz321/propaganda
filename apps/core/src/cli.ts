import { resolve } from "node:path";
import { PropagandaWorkflowEngine } from "./engine/dag-runner.js";

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const out: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (tok.startsWith("--")) {
      const key = tok.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        out[key] = true;
      } else {
        out[key] = next;
        i++;
      }
    }
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const projectSlug = String(args.project ?? "ep_001_one_man_crisis");
  const chapterId = String(args.chapter ?? "CH01");
  const mode = args.mode === "interactive" ? "interactive" : "auto-pilot";
  const useLiveLlm = Boolean(args.live);
  const repoRoot = args.root ? resolve(String(args.root)) : resolve(process.cwd(), "../..");

  const engine = new PropagandaWorkflowEngine({ repoRoot });
  engine.on("event", (e) => {
    console.log(`[CORE] ${e.type}`, JSON.stringify(e));
  });

  try {
    const res = await engine.runChapterPipeline({
      projectSlug,
      chapterId,
      mode,
      useLiveLlm,
    });
    console.log(JSON.stringify({ ok: true, ...res }, null, 2));
  } finally {
    engine.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
