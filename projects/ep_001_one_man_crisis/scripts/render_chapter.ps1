param(
  [Parameter(Mandatory=$true)][string]$ChapterSlug
)
$ErrorActionPreference = "Stop"
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
$env:HYPERFRAMES_BROWSER_PATH = "C:\Program Files\Google\Chrome\Application\chrome.exe"
$env:HYPERFRAMES_RENDER_LOCK = "off"

$proj = "C:\Users\moh15\propaganda\projects\ep_001_one_man_crisis"
$sceneDir = "$proj\scenes\$ChapterSlug"
$renderDir = "$proj\renders"
New-Item -ItemType Directory -Force -Path $renderDir | Out-Null

$vidOnly = "$renderDir\${ChapterSlug}_video_360p.mp4"
$finalCh = "$renderDir\${ChapterSlug}_final_360p.mp4"
$audioWav = "$proj\audio\sfx\${ChapterSlug}_master.wav"
$qaSheet = "$renderDir\${ChapterSlug}_qa.jpg"

Set-Location $sceneDir
Write-Host "=== RENDERING $ChapterSlug (360p 24fps draft --sdr --workers 2) ==="
npx hyperframes render . -o $vidOnly --quality draft --sdr --workers 2
if ($LASTEXITCODE -ne 0) { throw "HyperFrames render failed for $ChapterSlug" }

Write-Host "=== MUXING -14 LUFS MASTER AUDIO INTO $ChapterSlug ==="
ffmpeg -y -loglevel error -i $vidOnly -i $audioWav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart $finalCh
if ($LASTEXITCODE -ne 0) { throw "FFmpeg mux failed for $ChapterSlug" }

Write-Host "=== GENERATING 3x3 VISUAL QA CONTACT SHEET ==="
$dur = [double](ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 $finalCh)
$fpsSample = [math]::Max(0.03, 9.0 / [math]::Max(1.0, $dur))
ffmpeg -y -loglevel error -i $finalCh -vf "fps=$fpsSample,scale=426:-1,tile=3x3" -frames:v 1 $qaSheet

$sz = [math]::Round((Get-Item $finalCh).Length / 1MB, 2)
Write-Host "CHAPTER_DONE $ChapterSlug | dur=$([math]::Round($dur, 2))s | size=${sz}MB | qa=$qaSheet"
