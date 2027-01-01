"""
Generate all 7 self-contained, bespoke HyperFrames chapter compositions
(`scenes/ch01/index.html` .. `scenes/ch07/index.html`) for PROPAGANDA Episode 01:
"How One Man Can Trigger a Global Financial Crisis" (~20m 55s).

Every chapter uses:
  - Exact audio-locked word timestamps from `timeline/chapter_beats.json`
  - Local hardlinked assets (0 extra disk space, 0 HyperFrames 404s)
  - All 7 PROPAGANDA visual engines: Veo Lite i2v climax footage, Flow 2.5D layers,
    Flow layered SVGs, Three.js 3D scenes, Zero-Repeat A-Roll gesture chaining,
    Pixabay documentary stock, bespoke financial charts, and redacted SEC filings.
"""
import html
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

PROJ = Path(r"C:\Users\moh15\propaganda\projects\ep_001_one_man_crisis")
SHARED = PROJ / "scenes" / "_shared"
SHOT_SHEET = json.loads((PROJ / "timeline" / "shot-sheet.json").read_text(encoding="utf-8-sig"))
OPAQUE_BANNED_POSES = {"STAND_01", "SIT_01", "SIT_02"}


def link_or_copy(src: Path, dst: Path) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists():
        return
    try:
        os.link(src, dst)
    except OSError:
        shutil.copy2(src, dst)


def normalize_i2v_clip(raw_mp4: Path, clean_mp4: Path) -> bool:
    if not raw_mp4.exists() or raw_mp4.stat().st_size < 100000:
        return False
    if clean_mp4.exists() and clean_mp4.stat().st_size > 100000:
        return True
    clean_mp4.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-i", str(raw_mp4),
            "-vf", "scale=960:540:force_original_aspect_ratio=increase,crop=960:540,fps=24",
            "-an", "-c:v", "libx264", "-g", "24", "-keyint_min", "24", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            str(clean_mp4),
        ],
        check=True,
    )
    return True


def read_svg_inline(svg_dir: Path, stage_media_dir: Path) -> str:
    svg_files = list(svg_dir.glob("*.svg"))
    if not svg_files:
        return ""
    svg_path = svg_files[0]
    text = svg_path.read_text(encoding="utf-8-sig")
    # Stage any companion raster images referenced by href="..."
    for m in re.finditer(r'href="([^"]+)"', text):
        ref = m.group(1)
        if not ref.startswith("http") and not ref.startswith("data:"):
            src_img = svg_dir / ref
            if src_img.exists():
                link_or_copy(src_img, stage_media_dir / ref)
                text = text.replace(f'href="{ref}"', f'href="./media/{ref}"')
    # Ensure SVG fills 1920x1080 cleanly
    text = re.sub(r'<svg\b([^>]*)>', lambda m: '<svg class="flow-svg-el" style="width:1920px;height:1080px;display:block;" ' + re.sub(r'\b(width|height)="[^"]*"', '', m.group(1)).strip() + '>', text, count=1)
    return text


def chapter_card_html(ch_num: int, ch_title: str) -> str:
    return (
        f'<div class="chapter-card" style="z-index:35;">'
        f'<div class="chapter-num">CHAPTER 0{ch_num}</div>'
        f'<div class="chapter-name">{html.escape(ch_title)}</div>'
        f'<div class="chapter-rule"></div>'
        f'</div>'
    )


def build_scene_spec(cid: str, shot_idx: int, sh: dict, ch_title: str, media_dir: Path) -> tuple[str, dict]:
    """Return (html_markup, js_config_entry) for each micro-shot in shot-sheet.json (4-Zone Layout Contract)."""
    slot_id = f"slot_{shot_idx:03d}"
    idx = int(sh["parentSceneIdx"])
    sub_i = int(sh.get("subIndex", 0))
    hl_text = html.escape(sh.get("headline") or "")
    start_s = sh["startSec"]
    dur_s = sh["durationSec"]
    end_s = sh["endSec"]
    cam_preset = sh.get("cameraPreset", "wide_push")
    trans_in = sh.get("transitionIn", "hard_cut")
    is_ch_open = (shot_idx == 0 and cid != "CH01")
    ch_num = int(cid.replace("CH", ""))
    card_html = chapter_card_html(ch_num, ch_title) if is_ch_open else ""
    sc = sh  # Alias for shared metadata

    def wrap_cfg(cfg: dict) -> dict:
        cfg["cameraPreset"] = cam_preset
        cfg["transitionIn"] = trans_in
        cfg["subIndex"] = sub_i
        cfg["order"] = shot_idx + 1
        return cfg

    def stage_stock(slug: str) -> str:
        src = PROJ / "assets" / "stock" / f"{slug}.mp4"
        if src.exists():
            link_or_copy(src, media_dir / f"{slug}.mp4")
            return f"./media/{slug}.mp4"
        return ""

    def stage_hero(fname: str) -> str:
        src = PROJ / "assets" / "flow" / "heroes" / fname
        link_or_copy(src, media_dir / fname)
        return f"./media/{fname}"

    def stage_i2v(i2v_name: str, fallback_hero: str) -> tuple[str, bool]:
        raw = PROJ / "assets" / "flow" / "i2v" / i2v_name
        clean = PROJ / "assets" / "flow" / "i2v_clean" / i2v_name
        if normalize_i2v_clip(raw, clean):
            link_or_copy(clean, media_dir / i2v_name)
            return f"./media/{i2v_name}", True
        return stage_hero(fallback_hero), False

    def make_aroll(bg_hero: str, eyebrow: str = "") -> tuple[str, dict]:
        bg_src = stage_hero(bg_hero)
        pose = sc.get("aRollPoseId") or ""
        if pose in OPAQUE_BANNED_POSES:
            pose = "STAND_03"
        gestures = sc.get("gestureChain") or []
        use_standing = pose.startswith("STAND_") and dur_s <= 12.5
        host_html_parts = []
        if use_standing:
            stand_file = f"{pose}.png"
            src_png = SHARED / "aroll" / stand_file
            if not src_png.exists():
                src_png = SHARED / "aroll" / "STAND_03.png"
            link_or_copy(src_png, media_dir / src_png.name)
            host_html_parts.append(f'<img class="aroll-gesture" src="./media/{src_png.name}" alt="" />')
        else:
            if not gestures:
                gestures = ["SIT_04.webm", "SIT_06.webm", "SIT_08.webm"]
            seg_d = dur_s / len(gestures)
            for gi, gname in enumerate(gestures):
                src_webm = SHARED / "aroll" / gname
                link_or_copy(src_webm, media_dir / gname)
                g_start = round(start_s + gi * seg_d, 3)
                g_dur = round(seg_d + 0.08, 3)
                host_html_parts.append(
                    f'<video class="clip aroll-gesture" src="./media/{gname}" muted playsinline loop '
                    f'data-start="{g_start}" data-duration="{g_dur}" style="opacity:{1 if gi==0 else 0};"></video>'
                )
        # Clean blank CRT screen! Headline sits safely in bottom-left away from TV head!
        hl_html = ""
        if sc["headline"]:
            hl_html = (
                f'<div class="headline-block" style="left:84px;bottom:76px;max-width:680px;">'
                f'<div class="hl-eyebrow">{html.escape(eyebrow or "INVESTIGATION")}</div>'
                f'<div class="hl-title" style="font-size:48px;">{hl_text}</div>'
                f'<div class="hl-bar"></div></div>'
            )
        markup = (
            f'<div id="{slot_id}" class="scene-slot">'
            f'<div class="aroll-stage">'
            f'<img class="aroll-bg-plate" src="{bg_src}" alt="" />'
            f'<div class="aroll-rim-glow"></div>'
            f'<div class="aroll-host-wrap">{"".join(host_html_parts)}</div>'
            f'</div>{hl_html}</div>'
        )
        return markup, wrap_cfg({"slotId": slot_id, "kind": "a_roll", "startSec": start_s, "endSec": end_s, "durationSec": dur_s})

    def make_video_hero(src_url: str, is_vid: bool, eyebrow: str, accent: str = "", center: bool = False, stat: dict | None = None) -> tuple[str, dict]:
        if is_vid:
            media_tag = f'<video class="clip media-bg" src="{src_url}" muted playsinline loop data-start="{start_s}" data-duration="{round(dur_s + 0.1, 3)}"></video>'
        else:
            media_tag = f'<img class="media-bg" src="{src_url}" alt="" />'
        pos_cls = "center" if center else ""
        stat_html = f'<div class="hl-big-stat anim-stat {accent}">{stat["prefix"]}{int(stat["target"]*0.62)}{stat["suffix"]}</div>' if stat else ""
        title_size = "font-size:52px;margin-top:14px;" if stat else ""
        hl_block = ""
        if hl_text or stat:
            hl_block = (
                f'<div class="headline-block {pos_cls}">'
                f'<div class="hl-eyebrow {accent}">{html.escape(eyebrow)}</div>'
                f'{stat_html}'
                f'<div class="hl-title" style="{title_size}">{hl_text}</div>'
                f'<div class="hl-bar"></div></div>'
            )
        markup = (
            f'<div id="{slot_id}" class="scene-slot">'
            f'{media_tag}<div class="media-scrim"></div>'
            f'<canvas class="dust-canvas" width="480" height="270" style="position:absolute;inset:0;width:1920px;height:1080px;pointer-events:none;z-index:12;"></canvas>'
            f'{hl_block}'
            f'{card_html}</div>'
        )
        cfg = wrap_cfg({"slotId": slot_id, "kind": "video_hero", "startSec": start_s, "endSec": end_s, "durationSec": dur_s})
        if stat:
            cfg.update({"statTarget": stat["target"], "statPrefix": stat["prefix"], "statSuffix": stat["suffix"], "statDecimals": stat.get("decimals", 0)})
        return markup, cfg

    def make_hero_25d(layer_slug: str, eyebrow: str, callouts: list[dict]) -> tuple[str, dict]:
        ldir = PROJ / "assets" / "flow" / "layers" / layer_slug
        manifest = json.loads((ldir / "layers_manifest.json").read_text(encoding="utf-8-sig"))
        layers_html = []
        for lyr in manifest["layers"]:
            src = ldir / lyr["file"]
            dst_name = f"{layer_slug}_{lyr['file']}"
            link_or_copy(src, media_dir / dst_name)
            layers_html.append(f'<div class="layer-25d" data-layer="{lyr["file"]}"><img src="./media/{dst_name}" alt="" /></div>')
        # Zone D: clamp 2.5D callouts inside safe inner box so 1.38x zoom NEVER clips text!
        callouts_html = []
        for ci, c in enumerate(callouts):
            c_cls = "crimson" if c.get("accent") == "crimson" else ("cyan" if c.get("accent") == "cyan" else "")
            safe_x = max(340, min(1240, int(c["x"])))
            safe_y = max(240, min(740, int(c["y"])))
            callouts_html.append(
                f'<div data-callout="{ci}" style="position:absolute;left:{safe_x}px;top:{safe_y}px;opacity:0;z-index:26;transform:translateZ(90px);">'
                f'<div class="hl-eyebrow {c_cls}" style="font-size:16px;margin-bottom:6px;">{html.escape(c["eyebrow"])}</div>'
                f'<div class="hl-title" style="font-size:40px;">{html.escape(c["title"])}</div>'
                f'<div class="hl-bar" style="width:70px;margin-top:10px;"></div></div>'
            )
        hl_block = f'<div class="headline-block top-left"><div class="hl-eyebrow">{html.escape(eyebrow)}</div><div class="hl-title" style="font-size:52px;">{hl_text}</div><div class="hl-bar"></div></div>' if hl_text else ""
        markup = (
            f'<div id="{slot_id}" class="scene-slot">'
            f'<div class="stage-25d"><div class="world-25d">{"".join(layers_html)}{"".join(callouts_html)}</div></div>'
            f'{hl_block}'
            f'{card_html}</div>'
        )
        return markup, wrap_cfg({
            "slotId": slot_id, "kind": "hero_25d",
            "startSec": start_s, "endSec": end_s, "durationSec": dur_s,
            "layers": manifest["layers"], "callouts": callouts,
        })

    def make_flow_svg(svg_slug: str, eyebrow: str, pins: list[dict]) -> tuple[str, dict]:
        sdir = PROJ / "assets" / "flow" / "svg" / svg_slug
        svg_inline = read_svg_inline(sdir, media_dir)
        pins_html = []
        for p in pins:
            c_cls = p.get("accent", "")
            safe_x = max(260, min(1420, int(p["x"])))
            safe_y = max(130, min(920, int(p["y"])))
            pins_html.append(
                f'<div class="svg-pin-label" style="position:absolute;left:{safe_x}px;top:{safe_y}px;transform:translate(-50%,-50%);opacity:0;text-align:center;z-index:22;">'
                f'<div class="hl-eyebrow {c_cls}" style="font-size:15px;margin-bottom:4px;">{html.escape(p["sub"])}</div>'
                f'<div class="hl-title" style="font-size:26px;">{html.escape(p["label"])}</div></div>'
            )
        # Zone C (bottom-left): NEVER collides with top SVG nodes like PRIME BROKER!
        hl_block = f'<div class="headline-block" style="left:84px;bottom:54px;max-width:660px;"><div class="hl-eyebrow">{html.escape(eyebrow)}</div><div class="hl-title" style="font-size:44px;">{hl_text}</div><div class="hl-bar"></div></div>' if hl_text else ""
        markup = (
            f'<div id="{slot_id}" class="scene-slot">'
            f'<div class="svg-cam-wrap" style="position:absolute;inset:0;width:1920px;height:1080px;transform-origin:50% 50%;">'
            f'{svg_inline}{"".join(pins_html)}</div>'
            f'{hl_block}'
            f'{card_html}</div>'
        )
        return markup, wrap_cfg({"slotId": slot_id, "kind": "flow_svg", "startSec": start_s, "endSec": end_s, "durationSec": dur_s})

    def make_three_3d(archetype: str, eyebrow: str, accent: str = "") -> tuple[str, dict]:
        # Zone C (bottom-left): NEVER collides with top of tall 3D monoliths ($5.5B / $160B+)!
        hl_block = f'<div class="headline-block" style="left:84px;bottom:54px;max-width:740px;"><div class="hl-eyebrow {accent}">{html.escape(eyebrow)}</div><div class="hl-title" style="font-size:46px;">{hl_text}</div><div class="hl-bar"></div></div>' if hl_text else ""
        markup = (
            f'<div id="{slot_id}" class="scene-slot">'
            f'<div class="three-stage"><canvas class="three-canvas" width="1920" height="1080"></canvas>'
            f'<div class="three-labels" style="position:absolute;inset:0;pointer-events:none;z-index:18;"></div></div>'
            f'{hl_block}'
            f'{card_html}</div>'
        )
        return markup, wrap_cfg({"slotId": slot_id, "kind": "three_3d", "archetype": archetype, "startSec": start_s, "endSec": end_s, "durationSec": dur_s})

    def make_chart(chart_type: str, bg_hero: str, eyebrow: str, accent: str = "") -> tuple[str, dict]:
        bg_src = stage_hero(bg_hero)
        hl_block = f'<div class="headline-block top-left"><div class="hl-eyebrow {accent}">{html.escape(eyebrow)}</div><div class="hl-title" style="font-size:50px;">{hl_text}</div><div class="hl-bar"></div></div>' if hl_text else ""
        markup = (
            f'<div id="{slot_id}" class="scene-slot">'
            f'<img class="media-bg" src="{bg_src}" style="filter:blur(10px) brightness(0.24) saturate(0.45);" alt="" />'
            f'<canvas class="chart-canvas" width="1920" height="1080" style="position:absolute;inset:0;width:1920px;height:1080px;z-index:14;"></canvas>'
            f'{hl_block}'
            f'{card_html}</div>'
        )
        return markup, wrap_cfg({"slotId": slot_id, "kind": "chart", "chartType": chart_type, "startSec": start_s, "endSec": end_s, "durationSec": dur_s})

    def make_doc(bg_hero: str, doc_tag: str, doc_date: str, lines_html: str) -> tuple[str, dict]:
        bg_src = stage_hero(bg_hero)
        markup = (
            f'<div id="{slot_id}" class="scene-slot">'
            f'<img class="media-bg" src="{bg_src}" style="filter:blur(9px) brightness(0.28) saturate(0.5);" alt="" />'
            f'<div class="doc-sheet">'
            f'<div class="doc-header"><span>{html.escape(doc_tag)}</span><span>{html.escape(doc_date)}</span></div>'
            f'{lines_html}</div>'
            f'{card_html}</div>'
        )
        return markup, wrap_cfg({"slotId": slot_id, "kind": "document", "startSec": start_s, "endSec": end_s, "durationSec": dur_s})

    # --- A-ROLL OVERRIDE: ALWAYS honor A-Roll shots (including automatic intercuts) ---
    if sh.get("kind") == "a_roll" or sh.get("shotType") == "a_roll":
        bg_by_ch = {
            "CH01": "hero_01_wallstreet_crash.jpg",
            "CH02": "hero_02_blacklisted_dossier.jpg",
            "CH03": "hero_03_invisible_machine.jpg",
            "CH04": "hero_05_prisoners_dilemma.jpg",
            "CH05": "hero_04_margin_spark.jpg",
            "CH06": "hero_06_credit_suisse_pillar.jpg",
            "CH07": "hero_07_quiet_office_ending.jpg",
        }
        return make_aroll(bg_by_ch.get(cid, "hero_01_wallstreet_crash.jpg"), eyebrow=ch_title)

    # --- BESPOKE PER-CHAPTER VISUAL CHOREOGRAPHY ---
    if cid == "CH01":
        if idx == 0:
            mod = sub_i % 5
            if mod == 0:
                src, is_v = stage_i2v("i2v_01_hook_wallstreet.mp4", "hero_01_wallstreet_crash.jpg")
                return make_video_hero(src, is_v, "MARCH 26, 2021 · 9:30 AM", "crimson", center=True, stat={"target": 20, "prefix": "$", "suffix": " BILLION"})
            if mod == 1:
                return make_video_hero(stage_stock("stock_market_chart"), True, "NEW YORK STOCK EXCHANGE", "crimson")
            if mod == 2:
                return make_chart("viacom_crash", "hero_01_wallstreet_crash.jpg", "ZERO NEWS · -50% CRASH", "crimson")
            if mod == 3:
                return make_video_hero(stage_stock("wall_street_city"), True, "BEFORE LUNCH", "crimson")
            return make_video_hero(stage_hero("hero_07_quiet_office_ending.jpg"), False, "ONE QUIET MIDTOWN OFFICE", "")
        if idx == 1:
            return make_chart("viacom_crash", "hero_01_wallstreet_crash.jpg", "INTRADAY COLLAPSE", "crimson") if sub_i % 2 == 0 else make_video_hero(stage_stock("stock_market_chart"), True, "MASSIVE BLOCK SELLING", "crimson")
        if idx == 3:
            return make_video_hero(stage_stock("wall_street_city"), True, "MARKET SHOCKWAVE", "crimson", center=True, stat={"target": 100, "prefix": "$", "suffix": "B WIPED"})
        if idx == 4:
            return make_doc("hero_02_blacklisted_dossier.jpg", "SEC REGULATORY STATUS", "MIDTOWN NEW YORK",
                '<div class="doc-line">Entity: <strong>Archegos Capital Management</strong></div>'
                '<div class="doc-line">Classification: <span class="doc-hl">PRIVATE FAMILY OFFICE</span></div>'
                '<div class="doc-line">Public 13F Holdings Disclosures: <span class="doc-hl crimson">ZERO REQUIRED</span></div>'
                '<div class="doc-line">Peak Leveraged Exposure: <span class="doc-hl">$160+ BILLION</span></div>')
        return make_video_hero(stage_stock("ny_skyline_night"), True, "ONE QUIET OFFICE", "", stat={"target": 160, "prefix": "$", "suffix": "B EXPOSURE"})

    if cid == "CH02":
        if idx == 0:
            return make_hero_25d("ch02_dossier", "CASE FILE · 2012", [
                {"eyebrow": "TIGER ASIA", "title": "INSIDER TRADING", "x": 140, "y": 460, "startFrac": 0.25, "endFrac": 0.58, "accent": "crimson"},
                {"eyebrow": "COMPLIANCE", "title": "BLACKLISTED", "x": 1180, "y": 470, "startFrac": 0.55, "endFrac": 0.88},
            ])
        if idx == 2:
            return make_doc("hero_02_blacklisted_dossier.jpg", "U.S. SEC & HONG KONG SFC", "2012–2014",
                '<div class="doc-line">Defendant: <strong>Bill Hwang / Tiger Asia Management</strong></div>'
                '<div class="doc-line">Penalty: <span class="doc-hl crimson">$44 MILLION SETTLEMENT</span></div>'
                '<div class="doc-line">Restriction: <span class="doc-hl">4-YEAR HONG KONG TRADING BAN</span></div>'
                '<div class="doc-line">Goldman Sachs Status: <span class="doc-hl crimson">COMPLIANCE BLACKLIST</span></div>')
        if idx == 3:
            return make_chart("fee_fomo", "hero_02_blacklisted_dossier.jpg", "PRIME BROKER COMMISSIONS", "")
        if idx == 5:
            return make_video_hero(stage_stock("office_night_window"), True, "THE COMPLIANCE FLIP", "")
        return make_video_hero(stage_stock("ny_skyline_night"), True, "12 MONTHS · 100X SCALE", "crimson", stat={"target": 160, "prefix": "$", "suffix": " BILLION"})

    if cid == "CH03":
        if idx == 0:
            src, is_v = stage_i2v("i2v_02_turning_machine.mp4", "hero_03_invisible_machine.jpg")
            return make_video_hero(src, is_v, "THE SHADOW MECHANISM", "cyan")
        if idx == 2:
            return make_doc("hero_03_invisible_machine.jpg", "FEDERAL RESERVE REGULATION T", "MARGIN LOOPHOLE",
                '<div class="doc-line">Standard Equity Margin Cap: <span class="doc-hl">50% (2:1 MAX LEVERAGE)</span></div>'
                '<div class="doc-line">Total Return Swap Collateral: <span class="doc-hl crimson">15% – 20% CASH</span></div>'
                '<div class="doc-line">Effective Swap Leverage: <span class="doc-hl crimson">5:1 TO 10:1</span></div>'
                '<div class="doc-line">Legal Owner of Record: <span class="doc-hl">THE PRIME BROKER BANK</span></div>')
        if idx == 3:
            return make_flow_svg("ch03_trs", "TOTAL RETURN SWAP LOOP", [
                {"label": "PRIME BROKER", "sub": "LEGAL SHARE OWNER", "x": 960, "y": 150, "accent": "cyan"},
                {"label": "ARCHEGOS", "sub": "15% COLLATERAL · 100% GAIN/LOSS", "x": 1440, "y": 760, "accent": ""},
                {"label": "PUBLIC MARKET", "sub": "ZERO 13F DISCLOSURE", "x": 480, "y": 760, "accent": "crimson"},
            ])
        if idx == 5:
            return make_three_3d("leverage_tower", "3D LEVERAGE ARCHITECTURE", "crimson")
        return make_chart("archegos_surge", "hero_03_invisible_machine.jpg", "12-MONTH SURGE", "")

    if cid == "CH04":
        if idx == 0:
            return make_flow_svg("ch04_six_banks", "THE PRIME BROKER BLINDFOLD", [
                {"label": "CREDIT SUISSE", "sub": "BLIND SLICE", "x": 960, "y": 100, "accent": "crimson"},
                {"label": "NOMURA", "sub": "TOKYO", "x": 1530, "y": 320, "accent": "crimson"},
                {"label": "MORGAN STANLEY", "sub": "NEW YORK", "x": 1530, "y": 760, "accent": ""},
                {"label": "GOLDMAN SACHS", "sub": "NEW YORK", "x": 960, "y": 970, "accent": "cyan"},
                {"label": "UBS", "sub": "ZURICH", "x": 390, "y": 760, "accent": "cyan"},
                {"label": "DEUTSCHE BANK", "sub": "FRANKFURT", "x": 390, "y": 320, "accent": ""},
            ])
        if idx == 2:
            return make_chart("concentration_bars", "hero_05_prisoners_dilemma.jpg", "SECRET CONCENTRATION", "crimson")
        if idx == 3:
            return make_chart("reflexivity_loop", "hero_03_invisible_machine.jpg", "THE FEEDBACK LOOP", "cyan")
        if idx == 5:
            return make_video_hero(stage_stock("server_data_center"), True, "PARALLEL SWAP DESKS", "cyan")
        return make_video_hero(stage_stock("stock_market_chart"), True, "FRAGILE EQUILIBRIUM", "crimson")

    if cid == "CH05":
        if idx == 0:
            src, is_v = stage_i2v("i2v_03_spark_phone.mp4", "hero_04_margin_spark.jpg")
            return make_video_hero(src, is_v, "MONDAY, MARCH 22, 2021", "crimson", stat={"target": 3, "prefix": "$", "suffix": "B OFFERING"})
        if idx == 1:
            return make_chart("viacom_crash", "hero_04_margin_spark.jpg", "MARGIN CALL CASCADE", "crimson")
        if idx == 3:
            src, is_v = stage_i2v("i2v_04_boardroom_tension.mp4", "hero_05_prisoners_dilemma.jpg")
            return make_video_hero(src, is_v, "THURSDAY NIGHT · EMERGENCY CALL", "")
        if idx == 5:
            return make_three_3d("domino_cascade", "THE PRISONER'S DILEMMA", "crimson")
        return make_video_hero(stage_stock("wall_street_city"), True, "FRIDAY MORNING FIRE SALE", "crimson", center=True, stat={"target": 30, "prefix": "$", "suffix": "B DUMPED"})

    if cid == "CH06":
        if idx == 0:
            return make_flow_svg("ch06_contagion", "GLOBAL BANKING SHOCKWAVE", [
                {"label": "NEW YORK", "sub": "EPICENTER", "x": 490, "y": 380, "accent": "crimson"},
                {"label": "ZURICH", "sub": "CREDIT SUISSE -$5.5B", "x": 960, "y": 310, "accent": "crimson"},
                {"label": "TOKYO", "sub": "NOMURA -$2.85B", "x": 1520, "y": 420, "accent": ""},
            ])
        if idx == 1:
            return make_three_3d("loss_monoliths", "VERIFIED GLOBAL BANK LOSSES", "crimson")
        if idx == 3:
            src, is_v = stage_i2v("i2v_05_climax_pillar.mp4", "hero_06_credit_suisse_pillar.jpg")
            return make_video_hero(src, is_v, "MARCH 2023 · ZURICH", "crimson", center=True, stat={"target": 167, "prefix": "", "suffix": " YEARS ENDED"})
        if idx == 4:
            return make_hero_25d("ch06_vault", "EMERGENCY RESCUE · MARCH 2023", [
                {"eyebrow": "UBS TAKEOVER", "title": "$3.2 BILLION", "x": 120, "y": 460, "startFrac": 0.18, "endFrac": 0.52},
                {"eyebrow": "AT1 BONDS", "title": "$17.2B WIPED TO $0", "x": 1220, "y": 460, "startFrac": 0.45, "endFrac": 0.78, "accent": "crimson"},
                {"eyebrow": "SWISS NATIONAL BANK", "title": "$104B BACKSTOP", "x": 120, "y": 720, "startFrac": 0.68, "endFrac": 0.96, "accent": "cyan"},
            ])
        return make_doc("hero_06_credit_suisse_pillar.jpg", "U.S. DISTRICT COURT · SOUTHERN DISTRICT OF NY", "NOV 20, 2024",
            '<div class="doc-line">Verdict (July 2024): <span class="doc-hl crimson">GUILTY ON 10 FEDERAL COUNTS</span></div>'
            '<div class="doc-line">Charges: <strong>Racketeering, Securities Fraud, Market Manipulation</strong></div>'
            '<div class="doc-line">Sentence (Nov 2024): <span class="doc-hl">18 YEARS FEDERAL PRISON</span></div>'
            '<div class="doc-line">Total Market Damage: <span class="doc-hl crimson">$100 BILLION WIPED</span></div>')

    # CH07: The Next One Man
    if idx == 0:
        return make_video_hero(stage_stock("london_financial"), True, "FEBRUARY 1995 · BARINGS BANK", "", stat={"target": 827, "prefix": "£", "suffix": "M LOST"})
    if idx == 1:
        return make_chart("history_timeline", "hero_07_quiet_office_ending.jpg", "THREE DECADES · SAME LOOPHOLE", "crimson")
    if idx == 3:
        return make_chart("formula_pillars", "hero_07_quiet_office_ending.jpg", "THE CRISIS FORMULA", "")
    if idx == 5:
        return make_hero_25d("ch07_office", "THE QUIET OFFICE", [
            {"eyebrow": "SYSTEMIC RISK", "title": "THE LOOPHOLE REMAINS", "x": 140, "y": 500, "startFrac": 0.3, "endFrac": 0.85, "accent": "crimson"},
        ])
    return make_video_hero(stage_stock("zurich_architecture"), True, "THE SYSTEMIC PATTERN", "")


def build_chapter(ch: dict) -> Path:
    cid = ch["chapterId"]
    slug = cid.lower()
    cdir = PROJ / "scenes" / slug
    media_dir = cdir / "media"
    media_dir.mkdir(parents=True, exist_ok=True)

    # Remove stale opaque STAND_01.png if present from v1
    (media_dir / "STAND_01.png").unlink(missing_ok=True)
    # Force-refresh hardlinks for updated chapter-base.css & chapter-engine.js
    for fname in ("chapter-base.css", "chapter-engine.js"):
        dst_f = cdir / fname
        if dst_f.exists():
            dst_f.unlink()
        link_or_copy(SHARED / fname, dst_f)
    for p in (SHARED / "vendor" / "motion-engine").glob("*"):
        link_or_copy(p, cdir / "vendor" / "motion-engine" / p.name)
    for p in (SHARED / "vendor" / "three").glob("*"):
        link_or_copy(p, cdir / "vendor" / "three" / p.name)

    slots_html = []
    js_scenes = []
    for shot_idx, sh in enumerate(ch["shots"]):
        markup, cfg = build_scene_spec(cid, shot_idx, sh, ch["title"], media_dir)
        slots_html.append(markup)
        js_scenes.append(cfg)

    comp_id = f"ep01_{slug}"
    dur_sec = ch["durationSec"]
    config_json = json.dumps({
        "compositionId": comp_id,
        "durationSec": dur_sec,
        "fps": 24,
        "scenes": js_scenes,
    }, ensure_ascii=False)

    html_doc = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <link rel="icon" href="data:," />
  <title>PROPAGANDA EP01 — {html.escape(cid)}: {html.escape(ch['title'])}</title>
  <link rel="stylesheet" href="./chapter-base.css" />
</head>
<body>
  <div id="viewport" data-composition-id="{comp_id}" data-width="640" data-height="360" data-fps="24" data-duration="{dur_sec}">
    <div id="root">
      {"".join(slots_html)}
      <div id="vignette"></div>
      <canvas id="grain-canvas" width="160" height="90"></canvas>
      <div id="cut-dip"></div>
    </div>
  </div>
  <script type="module">
    import {{ initChapterEngine }} from "./chapter-engine.js";
    initChapterEngine({config_json});
  </script>
</body>
</html>
"""
    index_path = cdir / "index.html"
    index_path.write_text(html_doc, encoding="utf-8")
    print(f"[BUILT] {cid} ({dur_sec:.2f}s, {len(js_scenes)} scenes) -> {index_path}", flush=True)
    return index_path


def main() -> int:
    targets = [a.upper() for a in sys.argv[1:]] if len(sys.argv) > 1 else [c["chapterId"] for c in SHOT_SHEET["chapters"]]
    for ch in SHOT_SHEET["chapters"]:
        if ch["chapterId"] in targets:
            build_chapter(ch)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
