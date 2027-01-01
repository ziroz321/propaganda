$ErrorActionPreference = "Stop"
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
Set-Location "C:\Users\moh15\propaganda\projects\ep_001_one_man_crisis"

$base = "assets\flow"
New-Item -ItemType Directory -Force -Path "$base\heroes", "$base\layers\ch02_dossier", "$base\layers\ch06_vault", "$base\layers\ch07_office", "$base\svg\ch03_trs", "$base\svg\ch04_six_banks", "$base\svg\ch06_contagion", "$base\i2v" | Out-Null

$noText = ", cinematic neo-noir investigative documentary photography, moody chiaroscuro tungsten amber and cool steel blue rim lighting, obsidian dark shadows, subtle 35mm film grain, completely textless, no letters, no words, no numbers, no logos, no watermarks"

$heroes = @(
  @{ name="hero_01_wallstreet_crash.jpg"; prompt=("Wide cinematic shot of a rain-streaked dark glass Wall Street trading floor at 9:30 AM during a storm, shadowy silhouettes of desks and dark monitors casting faint crimson reflections across wet obsidian glass, empty foreground chair" + $noText) },
  @{ name="hero_02_blacklisted_dossier.jpg"; prompt=("Elevated 35-degree editorial still life on a dark matte obsidian desk: foreground left a thick worn manila compliance dossier with red wax seal ribbon, center a vintage black brass fountain pen on dark leather blotter, right a dark metal desk lamp casting warm amber light on a heavy glass paperweight, blurred shadowy archive shelves behind" + $noText) },
  @{ name="hero_03_invisible_machine.jpg"; prompt=("Monumental dark neo-noir architectural financial vault chamber, towering translucent smoked-glass vertical columns stacked delicately like a fragile skyscraper core, thin glowing amber gold and electric cyan fiber-optic energy conduits pulsing upward through the dark glass interior" + $noText) },
  @{ name="hero_04_margin_spark.jpg"; prompt=("Dramatic low-angle neo-noir shot inside a high-rise Manhattan corner office overlooking dark storm clouds at dusk, a sleek black desk with a single dark desk phone glowing with an urgent crimson indicator light reflecting across the dark polished table" + $noText) },
  @{ name="hero_05_prisoners_dilemma.jpg"; prompt=("Symmetrical wide cinematic shot of a dark luxury executive boardroom at night, six empty black leather chairs facing each other across a gleaming obsidian marble conference table, dramatic shafts of warm amber and deep crimson light cutting through thin haze" + $noText) },
  @{ name="hero_06_credit_suisse_pillar.jpg"; prompt=("Colossal neo-classical dark granite European bank headquarters facade at night under storm clouds, monumental stone columns with dramatic glowing amber-crimson tectonic fissures fracturing up the central pillar, wet cobblestone reflections below" + $noText) },
  @{ name="hero_07_quiet_office_ending.jpg"; prompt=("Quiet contemplative neo-noir view inside a minimalist Midtown Manhattan high-rise office at twilight, a single warm tungsten desk lamp glowing beside a closed leather notebook and dark armchair facing floor-to-ceiling windows overlooking glittering dark city lights" + $noText) },
  @{ name="hero_thumbnail.jpg"; prompt=("Ultra-dramatic neo-noir documentary poster composition: a dark silhouette of a lone man in a suit standing calmly in the center foreground, behind him six towering dark glass Wall Street skyscrapers fracturing apart with a blinding crimson and molten amber shockwave crack" + $noText) }
)

$flowProj = $null
$mediaMap = @{}

foreach ($h in $heroes) {
  $outFile = "$base\heroes\$($h.name)"
  Write-Host "=== GEN HERO: $($h.name) ==="
  if ($flowProj) {
    $raw = flow image t2i $h.prompt --model nano3 --aspect 16:9 -n 1 --project $flowProj --out-file $outFile --json
  } else {
    $raw = flow image t2i $h.prompt --model nano3 --aspect 16:9 -n 1 --out-file $outFile --json
  }
  $jsonLine = ($raw | Where-Object { $_ -notmatch '^\{.*"level":' }) -join "`n"
  $obj = $jsonLine | ConvertFrom-Json
  if (-not $flowProj) {
    $flowProj = $obj.project_id
    Write-Host "CAPTURED_FLOW_PROJECT=$flowProj"
  }
  $mid = $obj.images[0].media_name
  $mediaMap[$h.name] = $mid
  Write-Host "HERO_OK $($h.name) -> $mid"
}

@{ project_id = $flowProj; heroes = $mediaMap } | ConvertTo-Json -Depth 4 | Set-Content "$base\hero_media_ids.json" -Encoding UTF8

Write-Host "=== DECOMPOSE 3 HERO LAYERS (0 CREDITS) ==="
flow image layers $mediaMap["hero_02_blacklisted_dossier.jpg"] --project $flowProj --prompt "Split into clean background desk and shelves, left manila compliance dossier, center fountain pen and blotter, right black desk lamp and glass paperweight" --out-dir "$base\layers\ch02_dossier" --json | Out-Null
Write-Host "LAYERS_OK ch02_dossier"
flow image layers $mediaMap["hero_06_credit_suisse_pillar.jpg"] --project $flowProj --prompt "Split into stormy night sky background, left bank columns, central fracturing granite pillar, foreground wet cobblestones" --out-dir "$base\layers\ch06_vault" --json | Out-Null
Write-Host "LAYERS_OK ch06_vault"
flow image layers $mediaMap["hero_07_quiet_office_ending.jpg"] --project $flowProj --prompt "Split into twilight Manhattan skyline window background, desk and warm lamp, leather notebook, dark armchair" --out-dir "$base\layers\ch07_office" --json | Out-Null
Write-Host "LAYERS_OK ch07_office"

Write-Host "=== GENERATE 3 LAYERED SVGS (0 CREDITS) ==="
flow image svg "Minimalist dark neo-noir financial diagram on deep obsidian #0A0B0E background, three clean geometric pillar nodes arranged in a triangle loop connected by glowing amber gold and cyan directional flow arcs showing a circular ownership swap mechanism, flat editorial Vox infographic vector style, completely textless, no letters, no words, no numbers" --aspect 16:9 --project $flowProj --out-dir "$base\svg\ch03_trs" --json | Out-Null
Write-Host "SVG_OK ch03_trs"
flow image svg "Minimalist dark neo-noir investigative network diagram on deep obsidian #0A0B0E background, six outer geometric bank vault nodes arranged in a wide ring all sending separate glowing amber and cyan lines into one central dark hidden octagon hub with concentric radar rings, flat editorial Vox infographic vector style, completely textless, no letters, no words, no numbers" --aspect 16:9 --project $flowProj --out-dir "$base\svg\ch04_six_banks" --json | Out-Null
Write-Host "SVG_OK ch04_six_banks"
flow image svg "Minimalist dark neo-noir global financial shockwave world map on deep obsidian #0A0B0E background, glowing crimson and amber directional crisis arcs radiating from New York across the Atlantic to Zurich and London and across to Tokyo over a subtle dark world map silhouette, flat editorial Vox infographic vector style, completely textless, no letters, no words, no numbers" --aspect 16:9 --project $flowProj --out-dir "$base\svg\ch06_contagion" --json | Out-Null
Write-Host "SVG_OK ch06_contagion"

Write-Host "FLOW_BATCH_1_COMPLETE"
