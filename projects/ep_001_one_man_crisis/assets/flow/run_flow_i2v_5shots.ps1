$ErrorActionPreference = "Continue"
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
Set-Location "C:\Users\moh15\propaganda\projects\ep_001_one_man_crisis"

New-Item -ItemType Directory -Force -Path "assets\flow\i2v" | Out-Null

$shots = @(
  @{ name="i2v_01_hook_wallstreet.mp4";  img="assets\flow\heroes\hero_01_wallstreet_crash.jpg";  prompt="Slow tense dolly push forward through the rain-streaked dark trading floor, rain sliding down tall glass windows, faint crimson reflections pulsing across dark monitors and wet obsidian floor, cinematic neo-noir documentary, steady camera, no text" },
  @{ name="i2v_02_turning_machine.mp4";  img="assets\flow\heroes\hero_03_invisible_machine.jpg"; prompt="Slow majestic upward crane tilt past towering translucent smoked-glass columns, warm amber gold and electric cyan light pulses accelerating upward through the glass core conduits, atmospheric mist drifting, cinematic neo-noir documentary, steady camera, no text" },
  @{ name="i2v_03_spark_phone.mp4";      img="assets\flow\heroes\hero_04_margin_spark.jpg";      prompt="Slow suspenseful push-in toward the black desk phone as its urgent crimson indicator light pulses rhythmically against the polished obsidian desk, dark storm clouds drifting outside the Manhattan high-rise windows, cinematic neo-noir, steady camera, no text" },
  @{ name="i2v_04_boardroom_tension.mp4";img="assets\flow\heroes\hero_05_prisoners_dilemma.jpg"; prompt="Slow eerie symmetrical push forward down the center of the empty dark marble executive conference table, shafts of warm amber and crimson light drifting through subtle haze across the six empty leather chairs, cinematic neo-noir, steady camera, no text" },
  @{ name="i2v_05_climax_pillar.mp4";    img="assets\flow\heroes\hero_06_credit_suisse_pillar.jpg";prompt="Slow dramatic push-in toward the colossal dark granite European bank facade as glowing amber-crimson tectonic cracks spread and pulse along the central stone column, lightning flickering faintly behind storm clouds, fine stone dust falling, cinematic neo-noir, steady camera, no text" }
)

foreach ($s in $shots) {
  $outFile = "assets\flow\i2v\$($s.name)"
  if ((Test-Path $outFile) -and ((Get-Item $outFile).Length -gt 100000)) {
    Write-Host "[SKIP] $($s.name) exists"
    continue
  }
  Write-Host "=== GEN I2V (LOCAL FILE): $($s.name) ==="
  flow video i2v --initial-frame $s.img $s.prompt --aspect 16:9 --model veo-lite --max-credits 60 --out-file $outFile --json
  $ec = $LASTEXITCODE
  if ($ec -eq 0 -and (Test-Path $outFile) -and ((Get-Item $outFile).Length -gt 100000)) {
    Write-Host "I2V_OK $($s.name) size=$((Get-Item $outFile).Length)"
  } else {
    Write-Host "I2V_FAIL $($s.name) exit=$ec"
  }
}

Write-Host "=== CHECK REMAINING CREDITS ==="
flow credits user
Write-Host "FLOW_I2V_5SHOTS_COMPLETE"
