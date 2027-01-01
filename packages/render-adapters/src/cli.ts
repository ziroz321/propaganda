import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { generateTemplateContactSheet, listTemplates } from "./template-registry.js";
import { startTemplatePreviewServer } from "./preview-server.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(__dirname, "..", "..", "..");
const TEMPLATES_ROOT = resolve(REPO_ROOT, "templates");

const cmd = process.argv[2] ?? "validate";
const targetId = process.argv[3];

if (cmd === "preview") {
  const port = Number(process.argv[3] ?? 4175) || 4175;
  startTemplatePreviewServer(REPO_ROOT, port);
} else {
  const templates = listTemplates(TEMPLATES_ROOT).filter(
    (t) => !targetId || t.id === targetId,
  );

  if (cmd === "validate") {
    console.log(`Validated ${templates.length} templates successfully:`);
    for (const t of templates) {
      console.log(`  - ${t.id} (v${t.manifest.version}) [${t.manifest.engine} / ${t.manifest.category}]`);
    }
  } else if (cmd === "contact-sheets") {
    for (const t of templates) {
      console.log(`Generating 3x2 contact sheet for ${t.id}...`);
      const out = generateTemplateContactSheet(t, REPO_ROOT);
      console.log(`  -> ${out}`);
    }
  } else {
    console.error(`Unknown command: ${cmd}`);
    process.exit(1);
  }
}
