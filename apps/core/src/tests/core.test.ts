import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { QuotaStore } from "@propaganda/model-router";
import { selectTalkingSegment } from "@propaganda/brand-kit";
import { CoreDatabase } from "../db/client.js";
import { TemplateRegistry } from "../engine/template-registry.js";
import { buildSubShotsForScene, compileMountedTemplate } from "../engine/slot-stitcher.js";
import { sanitizeSlug } from "../engine/stage0-creator.js";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

test("QuotaStore distinguishes RPM 65s cooldown vs RPD daily exhaustion", () => {
  const store = new QuotaStore(":memory:", 65);
  const now = Date.now();

  assert.equal(store.isAvailable("nvidia", "z-ai/glm-5.3-flash", { rpm: 35, rpd: null }, now).available, true);

  store.recordRateLimit("nvidia", "z-ai/glm-5.3-flash", "rpm", "429 too many requests", 65_000, now);
  const duringCooldown = store.isAvailable("nvidia", "z-ai/glm-5.3-flash", { rpm: 35, rpd: null }, now + 10_000);
  assert.equal(duringCooldown.available, false);
  assert.match(duringCooldown.reason ?? "", /^rpm_cooldown_/);

  const afterCooldown = store.isAvailable("nvidia", "z-ai/glm-5.3-flash", { rpm: 35, rpd: null }, now + 66_000);
  assert.equal(afterCooldown.available, true);

  store.recordRateLimit("openrouter", "particle-ai/particle-1:free", "rpd", "daily quota exceeded", 65_000, now);
  const rpdBlocked = store.isAvailable("openrouter", "particle-ai/particle-1:free", { rpm: 20, rpd: 50 }, now + 120_000);
  assert.equal(rpdBlocked.available, false);
  assert.equal(rpdBlocked.reason, "rpd_exhausted_today");

  store.close();
});

test("CoreDatabase enforces UNIQUE asset_ledger, atomic worker claims, and crash-recovery hash", () => {
  const db = new CoreDatabase(":memory:");

  const first = db.recordAssetUsage({
    chapterId: "ep01:CH01",
    sceneId: "CH01_SC01",
    assetKey: "stock:wall_street.mp4",
    assetType: "stock_video",
  });
  assert.equal(first.inserted, true);

  const dup = db.recordAssetUsage({
    chapterId: "ep01:CH01",
    sceneId: "CH01_SC02",
    assetKey: "stock:wall_street.mp4",
    assetType: "stock_video",
  });
  assert.equal(dup.inserted, false);

  db.upsertScenePacket({
    id: "ep01:CH01:CH01_SC01",
    chapterId: "ep01:CH01",
    orderIndex: 0,
    startMs: 0,
    endMs: 3000,
    specPath: "/tmp/sc01.json",
    inputHash: "abc123",
  });
  db.updatePacketState("ep01:CH01:CH01_SC01", { status: "assets_ready" });

  const claimed = db.claimNextPacketForBuild("ep01:CH01");
  assert.equal(claimed?.id, "ep01:CH01:CH01_SC01");
  assert.equal(claimed?.status, "building");
  assert.equal(db.claimNextPacketForBuild("ep01:CH01"), null);

  // Mark built, then re-upsert with same hash -> must remain 'built' (Crash Recovery)
  db.updatePacketState("ep01:CH01:CH01_SC01", { status: "built" });
  db.upsertScenePacket({
    id: "ep01:CH01:CH01_SC01",
    chapterId: "ep01:CH01",
    orderIndex: 0,
    startMs: 0,
    endMs: 3000,
    specPath: "/tmp/sc01.json",
    inputHash: "abc123",
  });
  const list = db.listChapterPackets("ep01:CH01");
  assert.equal(list[0].status, "built");

  db.close();
});

test("TemplateRegistry indexes all 43 HyperFrames templates", () => {
  const repoRoot = resolve(process.cwd(), "../..");
  const reg = new TemplateRegistry(resolve(repoRoot, "templates"));
  assert.ok(reg.listAll().length >= 43, `Expected >=43 templates, got ${reg.listAll().length}`);
  assert.ok(reg.get("steep-tilt-glide"));
  assert.ok(reg.get("bezier-source-converge-merge"));
  assert.ok(reg.get("map-pin-flight-path"));
  assert.ok(reg.get("person-bio-dossier"));
  assert.ok(reg.get("newspaper-headline-cutout"));
  assert.ok(reg.get("before-after-split"));
});

test("selectTalkingSegment advances offset without repetition and alternates HFLIP", () => {
  const s1 = selectTalkingSegment(6.0, 0);
  assert.equal(s1.startOffsetSec, 0);
  assert.equal(s1.mirrored, false);
  const s2 = selectTalkingSegment(6.0, s1.nextLedgerOffsetSec);
  assert.equal(s2.startOffsetSec, 6);
  const sWrap = selectTalkingSegment(5.0, 31.0);
  assert.equal(sWrap.mirrored, true);
});

test("Real Template Mounter compiles template.html with injected __PROPAGANDA_CONFIG__", () => {
  const repoRoot = resolve(process.cwd(), "../..");
  const reg = new TemplateRegistry(resolve(repoRoot, "templates"));
  const outFile = join(tmpdir(), `test_mounted_${Date.now()}.html`);
  try {
    const res = compileMountedTemplate({
      templateRegistry: reg,
      templateId: "steep-tilt-glide",
      config: { metricValue: "$20B", sectionHeading: "Archegos Margin Call" },
      durationSec: 4.5,
      outFilePath: outFile,
    });
    assert.equal(res.compositionId, "steep-tilt-glide");
    assert.equal(res.naturalDurationSec, 4);
    const html = readFileSync(outFile, "utf8");
    assert.ok(html.includes('window.__PROPAGANDA_CONFIG__ ='), "Missing config injection");
    assert.ok(html.includes('"$20B"'), "Missing custom metricValue");
    assert.ok(html.includes('"durationSec":4'), "Template must keep naturalDurationSec (no stretching)");
  } finally {
    rmSync(outFile, { force: true });
  }
});

test("buildSubShotsForScene splits a scene into real multi-shot cuts on shot_cut triggers", () => {
  const shots = buildSubShotsForScene(
    {
      schemaVersion: "propaganda.scene-spec.v1",
      sceneId: "CH01_TEST",
      chapterId: "CH01",
      orderIndex: 0,
      isHook: true,
      startSec: 0,
      endSec: 7.5,
      durationSec: 7.5,
      narrationText: "Test narration",
      clauses: [{ clauseIndex: 0, text: "Test narration", startSec: 0, endSec: 7.5, wordCount: 2 }],
      entities: [],
      rawTriggers: [],
      activeTriggers: [
        { triggerId: "T1", timeSec: 2.1, localTimeSec: 2.1, word: "$20B", source: "numeric_fact", weight: 0.95, kind: "shot_cut" },
        { triggerId: "T2", timeSec: 3.4, localTimeSec: 3.4, word: "Archegos", source: "entity_mention", weight: 0.8, kind: "in_scene_motion" },
        { triggerId: "T3", timeSec: 5.0, localTimeSec: 5.0, word: "vanished", source: "contrast_pivot", weight: 0.85, kind: "shot_cut" },
      ],
      pauseAfterMs: 0,
    },
    {
      schemaVersion: "propaganda.scene-module.v1",
      sceneId: "CH01_TEST",
      mode: "template",
      templateId: "steep-tilt-glide",
      cameraPreset: "wide_push",
      openingVisual: "v",
      closingVisual: "v",
      appliedTriggerIds: ["T1", "T2", "T3"],
    },
    false
  );
  assert.equal(shots.length, 3);
  assert.equal(shots[0].mode, "template");
  assert.equal(shots[1].mode, "broll");
  assert.equal(shots[1].framing, "punch_in");
  assert.equal(shots[2].mode, "template");
});

test("2-Track Early-Exit drops Body template back to V1 A-Roll before static tail", () => {
  const repoRoot = resolve(process.cwd(), "../..");
  const reg = new TemplateRegistry(resolve(repoRoot, "templates"));
  const shots = buildSubShotsForScene(
    {
      schemaVersion: "propaganda.scene-spec.v1",
      sceneId: "CH01_BODY",
      chapterId: "CH01",
      orderIndex: 5,
      isHook: false,
      startSec: 40,
      endSec: 49,
      durationSec: 9.0,
      narrationText: "Body narration",
      clauses: [{ clauseIndex: 0, text: "Body narration", startSec: 40, endSec: 49, wordCount: 2 }],
      entities: [],
      rawTriggers: [],
      activeTriggers: [],
      pauseAfterMs: 0,
    },
    {
      schemaVersion: "propaganda.scene-module.v1",
      sceneId: "CH01_BODY",
      mode: "template",
      templateId: "steep-tilt-glide",
      cameraPreset: "wide_push",
      openingVisual: "v",
      closingVisual: "v",
      appliedTriggerIds: [],
    },
    false,
    reg
  );
  assert.equal(shots.length, 2);
  assert.equal(shots[0].mode, "template");
  assert.ok(shots[0].endLocalSec <= 3.5, `Expected early exit <=3.5s, got ${shots[0].endLocalSec}`);
  assert.equal(shots[1].mode, "aroll");
});

test("Stage 0 sanitizeSlug produces clean filesystem-safe episode slugs", () => {
  assert.equal(sanitizeSlug("EP 002: Enron's $74B Collapse!"), "ep_002_enron_s_74b_collapse");
});
