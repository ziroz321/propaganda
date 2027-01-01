from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter

PROJ = Path(r"C:\Users\moh15\propaganda\projects\ep_001_one_man_crisis")
OUT = PROJ / "output"
OUT.mkdir(parents=True, exist_ok=True)

src = PROJ / "assets" / "flow" / "heroes" / "hero_thumbnail.jpg"
img = Image.open(src).convert("RGBA").resize((1920, 1080), Image.Resampling.LANCZOS)

# Subtle contrast punch & dark top/bottom gradient scrim for crisp 3-word YouTube readability
img = ImageEnhance.Contrast(img).enhance(1.12)
overlay = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
od = ImageDraw.Draw(overlay)
for y in range(420):
    alpha = int(195 * (1.0 - y / 420.0) ** 1.6)
    od.line([(0, y), (1920, y)], fill=(6, 7, 10, alpha))
for y in range(760, 1080):
    alpha = int(160 * ((y - 760) / 320.0) ** 1.5)
    od.line([(0, y), (1920, y)], fill=(6, 7, 10, alpha))
img = Image.alpha_composite(img, overlay)

# Load bold Windows display font (Impact / Arial Black / Segoe UI Black)
font_paths = [
    r"C:\Windows\Fonts\ariblk.ttf",
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\impact.ttf",
]
font_file = next((p for p in font_paths if Path(p).exists()), None)
f_big = ImageFont.truetype(font_file, 152) if font_file else ImageFont.load_default()
f_sub = ImageFont.truetype(font_file, 44) if font_file else ImageFont.load_default()

txt_layer = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
td = ImageDraw.Draw(txt_layer)

line1 = "ONE MAN."
line2 = "$160 BILLION."

# Measure & center at top safe zone
b1 = td.textbbox((0, 0), line1, font=f_big)
w1 = b1[2] - b1[0]
b2 = td.textbbox((0, 0), line2, font=f_big)
w2 = b2[2] - b2[0]

x1 = (1920 - w1) // 2
x2 = (1920 - w2) // 2

# Drop shadow layer
shadow = Image.new("RGBA", (1920, 1080), (0, 0, 0, 0))
sd = ImageDraw.Draw(shadow)
sd.text((x1, 56), line1, font=f_big, fill=(0, 0, 0, 235))
sd.text((x2, 204), line2, font=f_big, fill=(0, 0, 0, 235))
shadow = shadow.filter(ImageFilter.GaussianBlur(14))

# Main bold text: white + glowing crimson/amber accent
td.text((x1, 52), line1, font=f_big, fill=(248, 245, 238, 255))
td.text((x2, 200), line2, font=f_big, fill=(245, 166, 35, 255))

# Subtle crimson accent bar under text
td.rectangle([(960 - 110, 376), (960 + 110, 384)], fill=(220, 38, 38, 255))

# Small discreet PROPAGANDA channel badge top-left
td.text((64, 48), "PROPAGANDA", font=f_sub, fill=(248, 245, 238, 210))

final = Image.alpha_composite(Image.alpha_composite(img, shadow), txt_layer).convert("RGB")
out_png = OUT / "thumbnail.png"
final.save(out_png, format="PNG", optimize=True)

# Write YouTube packaging text files
(OUT / "title.txt").write_text(
    "How One Man Can Trigger a Global Financial Crisis\n"
    "\n"
    "--- Alternative A/B Title Candidates ---\n"
    "2. How One Trader Detonated a $160 Billion Crisis\n"
    "3. The $160 Billion Ghost: How One Man Destroyed a 167-Year-Old Bank\n"
    "4. The Wall Street Loophole That Lets One Man Crash the Market\n",
    encoding="utf-8",
)

(OUT / "description.txt").write_text(
    "At 9:30 AM on Friday, March 26, 2021, $20 billion vanished from the New York Stock Exchange before lunch — "
    "with no recession, no earnings crash, and no breaking news. Behind the $100 billion shockwave was one quiet man "
    "working out of an unregistered Midtown office: Bill Hwang and Archegos Capital Management.\n\n"
    "Using Total Return Swaps and the Family Office exemption, Hwang secretly leveraged $1.5 billion into over "
    "$160 billion in market exposure across six competing global banks — none of whom knew the others held the exact "
    "same collateral. When ViacomCBS announced a $3 billion stock offering on March 22, 2021, it triggered a 48-hour "
    "Prisoner's Dilemma that inflicted over $10 billion in bank losses and dealt the fatal wound to 167-year-old Credit Suisse.\n\n"
    "CHAPTERS:\n"
    "00:00 Twenty Billion Before Lunch\n"
    "02:40 The Blacklisted Ghost\n"
    "05:45 The Invisible Leverage Machine\n"
    "09:00 Six Blindfolded Giants\n"
    "12:00 The 48-Hour Prisoner's Dilemma\n"
    "15:05 How a 167-Year Bank Died\n"
    "18:40 The Next One Man\n\n"
    "Sources: SEC & DOJ Archegos Filings (2022-2024), Credit Suisse Independent External Report (Paul, Weiss), "
    "Swiss Federal Department of Finance (2023), Bank of England Barings Report (1995), Société Générale Report (2008).\n",
    encoding="utf-8",
)

(OUT / "hashtags.txt").write_text(
    "#Finance #WallStreet #Documentary #Archegos #CreditSuisse #FinancialCrisis #Economics #PROPAGANDA\n",
    encoding="utf-8",
)

print(f"THUMBNAIL_AND_PACKAGING_OK -> {out_png}")
