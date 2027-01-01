# PROPAGANDA — AV Script Table (`ep_001_ueno_bank`)

- **Channel Language:** English (`en`) — Calibrated to ~150 WPM documentary cadence
- **Audio Policy:** `zero_music: true` (Voiceover + SFX only, `-14 LUFS`)
- **Visual Law:** `Cardless Cinema` (floating typography/data, zero web cards or dev labels)

| Scene | Weight | Est. Time | Voiceover Summary + Delivery Cues | Visual Direction (Cardless) | Shot Type / A-Roll | SFX |
| :--- | :---: | :---: | :--- | :--- | :--- | :--- |
| `CH01_SC01` | `main` | `14.0s` | Tuesday Nov 3, 2026 — blank app screen: *"We cannot display your balance."* `[PAUSE 0.8s]` | Dim commuter phone screen strips to obsidian `#07080A` + floating crimson `Balance Unavailable` | `screen_recording` | `tap_click`, `crt_glitch` |
| `CH01_SC02` | `main` | `18.5s` | 3M locked out (60% of adults); 280K sole bank. `[DRAMATIC PAUSE 1.2s]` | Beat to black → TV-Head `STAND_03` (`3,000,000` on CRT) → darkened Paraguay map + amber `60%` | `a_roll` (`STAND_03`) | `sub_hit`, `counter_roll` |
| `CH01_SC03` | `main` | `16.0s` | Crowds, riot police, President impeached & held in 7 days. `[PAUSE 0.8s]` | Rapid 3-shot archival montage → `1.2s` `silent_scene` on Congress → crimson `7 DAYS LATER` | `video` | `riser_short`, `boom_low` |
| `CH01_SC04` | `main` | `22.5s` | Sep 2021 Grupo Vázquez takeover, 4-min phone signup, 50% unbanked. | Dark chapter card → green phone UI pattern interrupt → proportion graphic | `motion_graphics` | `whoosh_soft`, `soft_ticks` |
| `CH01_SC05` | `main` | `23.5s` | $350M bonds (Mar 2026), unicorn illusion — *"Behind the balance sheet, the vault was empty."* | Bond press release sweep → TV-Head `SIT_04` + crimson `THE VAULT WAS EMPTY` | `document` (`SIT_04`) | `paper_slide`, `sub_hit` |
| `CH02_SC01` | `main` | `20.5s` | Breaking banking's oldest rule: lending depositors' money to owners. | Cardless cash-flow lines bending in crimson back into `OWNERS' COMPANIES` | `motion_graphics` | `whoosh_soft`, `line_draw` |
| `CH02_SC02` | `main` | `22.0s` | 20% legal insider cap vs. $146M lent to 3 family firms. | Darkened bed + giant amber `20%` → chart shoots past red ceiling to `$146,000,000` | `chart` | `counter_roll`, `slam_tight` |
| `CH02_SC03` | `main` | `19.5s` | Grupo Handy: $11K/mo revenue → $42M loan (>300 years of revenue). `[PAUSE 1.2s]` | Cardless scale contrast (`$11,000/mo` vs `$42,000,000`) + `1.2s` silent hold | `kinetic_typography` | `sub_hit` |
| `CH02_SC04` | `sub` | `26.5s` | Expenses booked as assets; capital < half legal minimum → how did they get away with it? | Minimal balance sheet collapse → TV-Head `STAND_07` bridge question | `a_roll` (`STAND_07`) | `click_mech`, `low_drone` |
| `CH03_SC01` | `main` | `20.5s` | President Santiago Peña held parent-group shares until Mar 2025. | Chapter card → Peña archival clip + crimson timeline `AUG 2023 → MAR 2025` | `video` | `crt_glitch`, `low_drone` |
| `CH03_SC02` | `main` | `21.0s` | Appointed Carlos Carvallo (former Financiera Ueno head) to run Central Bank. | 3D obsidian node triangle locking Peña → Carvallo → Ueno in crimson | `scene_3d` | `node_lock`, `sub_hit` |
| `CH03_SC03` | `main` | `22.5s` | Public money surged $0 → $850M; $380M from IPS pension fund (32K retirees). | Amber area chart `$0 → $850M` with crimson `$380M IPS PENSION` highlight | `chart` | `counter_roll`, `riser_subtle` |
| `CH03_SC04` | `main` | `27.0s` | IPS warnings, Fitch downgrade brushed off, $70M reserve missing → *"The app went dark."* | Protest photo → Fitch headline → `$70M MISSING` flash → `audio_only` black screen | `audio_only` | `whoosh_fast`, `power_down` |
| `CH04_SC01` | `main` | `27.5s` | $38K guarantee (97% covered) vs. $1,700 initial withdrawal cap. | TV-Head `SIT_09` → newspaper headline + crimson `$1,700 INITIAL CAP` | `document` (`SIT_09`) | `paper_slide`, `soft_ticks` |
| `CH04_SC02` | `main` | `23.5s` | IPS uninsured gap, 7,000 workers hit, Miguel Vázquez jailed, 27 charged. | Fast evidence stack: `7,000 JOBS` → arrest broadcast → crimson `27 CHARGED` | `video` | `crt_glitch`, `slam_tight` |
| `CH04_SC03` | `main` | `26.5s` | Horacio Cartes turns on Peña; Congress strips immunity & impeaches in 7 days. | Darkened broadcast + centered italic serif quote → `1.5s` `silent_scene` Congress steps | `kinetic_typography` | `boom_low`, `room_tone_low` |
| `CH05_SC01` | `main` | `33.5s` | Global parallels: Portugal 2014, India 2019 (21K fake accts), China 2019 ($22B), SVB 2023 ($42B). | Tactical world map hopping Lisbon → Mumbai → Beijing → California | `map` | `map_ping`, `whoosh_soft` |
| `CH05_SC02` | `main` | `22.5s` | FDIC $250K / AU $250K / UK £120K — insurance doesn't unfreeze a Tuesday morning. | Darkened city aerial + giant amber cycling figures → opening phone screen freezes | `kinetic_typography` | `soft_ticks`, `crt_glitch` |
| `CH05_SC03` | `main` | `12.5s` | Reframe close: *"Who is keeping an eye on your bank — and who did they used to work for?"* | TV-Head `STAND_01` centered, subtle CRT eye-waveform, slow pull-back to black | `a_roll` (`STAND_01`) | `sub_hit`, `crt_hum_fade` |

## Pronunciation Guide (For Voiceover / ElevenLabs TTS)
| Term | Pronunciation |
| :--- | :--- |
| `Ueno Bank` | `WEH-noh Bank` |
| `Grupo Vázquez` | `GROO-poh VAHS-kez` |
| `Santiago Peña` | `sahn-tee-AH-goh PEN-yah` |
| `Carlos Carvallo` | `KAR-lohs kar-VAH-yoh` |
| `Horacio Cartes` | `oh-RAH-syoh KAR-tes` |
| `Asunción` | `ah-soon-SYOHN` |
| `Baoshang` | `BOW-shahng` |
| `Banco Espírito Santo` | `BAHN-koh es-PEE-ree-too SAHN-too` |
