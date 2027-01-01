# PROPAGANDA — التصميم المعماري والمكدس التقني
## System Architecture & Technical Stack Blueprint (v1.0)

> [!IMPORTANT]
> هذه الوثيقة تمثل **المرجع الهندسي والتقني** لبناء نظام **PROPAGANDA** استنادًا إلى وثيقة المواصفات التنفيذية v1.0. الغرض منها تثبيت الحدود المعمارية، العقود البرمجية (Contracts)، والمكدس التقني قبل كتابة أي سطر كود، لضمان عدم الحاجة لإعادة بناء أي طبقة مستقبلًا.

---

## 1. المخطط المعماري العام (System Architecture Diagram)

يعتمد النظام على معمارية **Event-Driven Modular Monolith + Isolated Media Workers** تعمل محليًا بكفاءة عالية على جهاز الإنتاج، مع فصل صارم بين **محرك الحالة (Workflow Engine)** و**طبقة الوكلاء (Agent Runtime)** و**العمليات الحتمية (Deterministic Workers)**.

```mermaid
flowchart TB
    subgraph UI["1. User Interface Layer (Local Studio Web App)"]
        Dash["Dashboard & Projects"]
        WS["Project Workspace & Timeline"]
        Lib["Template & Asset Libraries"]
        Mon["Workflow Monitor & Approvals"]
        Pub["Ready to Publish & Settings"]
    end

    subgraph CORE["2. Core Platform (Node.js + TypeScript Server)"]
        API["REST API + SSE Live Stream"]
        WE["Workflow Engine (DAG Scheduler & State Machine)"]
        GOV["Resource Governor (CPU / RAM / VRAM Caps)"]
        VAL["Schema Validator (Zod & JSON Schema)"]
        INV["Dependency & Hash Cache Invalidation"]
    end

    subgraph DATA["3. Hybrid Data & Storage Layer"]
        DB["SQLite WAL (Jobs, Runs, Locks, Approvals, Feedback Queue)"]
        FS["Canonical Project Files (JSON Artifacts + Version History)"]
        MEDIA["Media & Cache Store (Assets, Previews, Renders, Contact Sheets)"]
    end

    subgraph AGENTS["4. Agent Runtime & Specialized Teams"]
        RT["Unified Agent Runtime & Model Router"]
        CLI["CLI Adapters (Antigravity CLI / Claude Code CLI)"]
        LLM["LLM API Providers (Gemini / Claude / OpenAI / 9router)"]
        MCP["MCP Hub (Pixabay / ElevenLabs / Flow / Custom)"]
        BRW["Browser Automation (Playwright)"]
    end

    subgraph WORKERS["5. Deterministic Execution & Render Layer"]
        PY["Python Media Worker (yt-dlp, PySceneDetect, VCSI, WhisperX, OCR)"]
        AUD["Audio Engine (Silence Classifier, TimeScript Aligner, FFmpeg)"]
        REN["Unified Render Adapters (HyperFrames / Remotion / Motion Canvas / Three.js)"]
        COMP["FFmpeg Compositor (A-roll, B-roll, 360p Previews, Final MP4)"]
    end

    UI --> API
    API --> WE
    WE --> GOV
    WE --> VAL
    WE --> INV
    WE --> DB
    WE --> FS
    FS --> MEDIA

    WE --> RT
    RT --> CLI
    RT --> LLM
    RT --> MCP
    RT --> BRW

    WE --> PY
    WE --> AUD
    WE --> REN
    WE --> COMP

    PY --> MEDIA
    AUD --> MEDIA
    REN --> MEDIA
    COMP --> MEDIA
```

### لماذا هذه المعمارية تمنع إعادة البناء لاحقًا؟
1. **الحالة ليست في المحادثات (State-First):** كل مشروع، مهمة، اعتماد بشري، وإصدار محفوظ في **SQLite + ملفات JSON معيارية**، مما يتيح التوقف والاستئناف الفوري دون الاعتماد على ذاكرة أي وكيل.
2. **العقود الموحدة (Pluggable Adapters):** تغيير مزود LLM أو إضافة أداة MCP أو محرك رندر جديد (مثل Blender أو HyperFrames) يتم عبر إضافة Adapter واحد دون المساس بمحرك سير العمل أو الواجهة.
3. **التكامل السلس مع وكلاء CLI:** وجود الملفات المعيارية (`story-blueprint.json`, `script.json`, `timeline.json`) على القرص يتيح لـ Antigravity CLI وClaude Code CLI قراءتها والعمل عليها مباشرة مع التحقق الآلي عبر Schemas.

---

## 2. تدفق الإنتاج الكامل والربط الزمني بالصوت (Production & Retiming Pipeline)

يوضح المخطط التالي كيفية انتقال المشروع من مصدر خام إلى مجلد نشر متكامل، مع إبراز **نقطة قفل التوقيت الصوتي (Audio TimeScript Lock)** التي تفصل بين المدد التقديرية والمدد الفعلية.

```mermaid
flowchart LR
    IN["Ingest (YouTube URL / Local Video)"] --> DET["Deterministic Analysis (PySceneDetect, VCSI, Whisper, OCR)"]
    DET --> CORE_AN["Core Analysis Agent (Watch Skill + Unified JSONs)"]
    CORE_AN --> G1{"Human Gate 1: Approve Brief & Angle"}

    G1 --> STORY["Story Architect (story-blueprint.json)"]
    STORY --> G2{"Human Gate 2: Approve Blueprint"}

    G2 --> SCRIPT["Script Team (Chapters & Scenes + Estimated Duration)"]
    SCRIPT --> G3{"Human Gate 3: Approve Script"}

    G3 --> VO["Audio Team (Chapter VO: Manual Drag-Drop / ElevenLabs)"]
    G3 --> ASSETS["Asset Team (Pixabay MCP, Stock, AI Gen, A-roll Poses)"]

    VO --> SIL["Silence Processing (Remove Dead Air, Keep Dramatic Pauses)"]
    SIL --> TS["TimeScript Extraction (Word & Sentence Alignment)"]
    TS --> LOCK["Timeline Lock (Actual Duration Replaces Estimated)"]

    ASSETS --> TPL["Visual & Template Renderers (Motion Canvas / Three.js / anime.js)"]
    LOCK --> TPL

    TPL --> PREV["Fast 360p Scene Previews (FFmpeg)"]
    PREV --> REV["Continuous Analysis & Review (Advisory Only)"]
    REV --> FQ["Feedback Queue (Pending / Accepted / Rejected)"]
    FQ -->|"Re-render Affected Scene Only"| TPL

    FQ -->|"All Critical Resolved"| G4{"Human Gate 4: Final Approval"}
    G4 --> FINAL["Final High-Res Render (1080p/4K NVENC/x264)"]
    FINAL --> OUT["Output Package (Ready to Publish)"]
```

---

## 3. دورة التحليل التزايدي والمراجعة المستمرة (Incremental Review Sequence)

تضمن هذه الآلية تحقيق البند **15.4 (Incremental Analysis)** و**23.6 (عدم إعادة إنتاج الفيديو كاملًا عند تعديل مشهد واحد)**، مع الحفاظ على أن فريق التحليل **استشاري فقط** ولا يعدل ملفات المونتاج بنفسه.

```mermaid
sequenceDiagram
    participant R as "Render Worker"
    participant WE as "Workflow Engine"
    participant REV as "Review & Analysis Agent (Read-Only)"
    participant FQ as "Feedback Queue (SQLite)"
    participant U as "User (Studio UI)"
    participant TEAM as "Owning Team (Template / Edit)"

    R->>WE: "Scene CH01_SC08 Preview Ready (360p + Hash)"
    WE->>REV: "Analyze Scene CH01_SC08 + Neighbor Context Only"
    REV-->>FQ: "Insert Observation (visual_pacing, warning, pending)"
    FQ-->>U: "Surface Warning on Timeline & Review Panel"
    U->>FQ: "Mark Accepted (Approve Suggested Camera Move)"
    FQ->>WE: "Dispatch Revision Task to Visual/Template Team"
    WE->>TEAM: "Update CH01_SC08 config.json (v2)"
    TEAM-->>WE: "Validated config.json (v2)"
    WE->>R: "Re-render ONLY CH01_SC08 (Hash Changed)"
    R-->>WE: "CH01_SC08 v2 Ready"
    WE->>REV: "Incremental Re-check on CH01_SC08 v2"
    REV-->>FQ: "Mark Issue Resolved"
    WE->>R: "Fast FFmpeg Re-stitch Affected Chapter"
```

---

## 4. نموذج البيانات وعلاقات الاعتماد (Data Model & Dependency Graph)

```mermaid
erDiagram
    PROJECT ||--o{ CHAPTER : contains
    PROJECT ||--o{ ASSET : owns
    PROJECT ||--o{ JOB_RUN : tracks
    CHAPTER ||--o{ SCENE : contains
    CHAPTER ||--|| AUDIO_TIMELINE : timed_by
    SCENE }o--o| TEMPLATE : instantiates
    SCENE }o--o{ ASSET : references
    SCENE ||--o{ FEEDBACK_ITEM : receives
    SCENE ||--o{ RENDER_ARTIFACT : produces

    PROJECT {
        string id PK
        string slug
        string stage
        string status
        string source_type
        string config_hash
        datetime updated_at
    }
    CHAPTER {
        string id PK
        string project_id FK
        int order_index
        string title
        int est_duration_ms
        int actual_duration_ms
    }
    AUDIO_TIMELINE {
        string id PK
        string chapter_id FK
        string audio_path
        string timescript_path
        string audio_hash
        int version
    }
    SCENE {
        string id PK
        string chapter_id FK
        int order_index
        string roll_type
        string engine_type
        string template_id FK
        string config_hash
        int start_ms
        int end_ms
        string state
        int version
    }
    TEMPLATE {
        string id PK
        string category
        string engine_type
        string version
        string schema_path
        string contact_sheet_path
    }
    ASSET {
        string id PK
        string project_id FK
        string type
        string source_provider
        string local_path
        string sha256
    }
    JOB_RUN {
        string id PK
        string project_id FK
        string task_type
        string team
        string input_hash
        string status
        string error_log
    }
    FEEDBACK_ITEM {
        string id PK
        string scene_id FK
        int timestamp_ms
        string category
        string severity
        string status
    }
```

### استراتيجية التخزين الهجين (Hybrid Storage Strategy)
| النوع | المخزن | المسؤولية |
| :--- | :--- | :--- |
| **Operational State** | **SQLite (WAL Mode)** عبر Drizzle ORM | حالة المهام، الأقفال (Locks)، الطابور (Job Queue)، الاعتمادات البشرية، سجل Feedback Queue، فهرس الأصول، التبعيات. |
| **Canonical Artifacts** | **JSON / Markdown على القرص** (هيكل البند 16.1) | `source.json`, `story-blueprint.json`, `script.json`, `assets.json`, `audio-timeline.json`, `timeline.json`. مقروءة للوكلاء والإنسان ومدعومة بـ Schemas. |
| **Content-Addressed Cache** | **SHA-256 Input Hashing** | قبل تشغيل أي تحليل أو رندر، يحسب المحرك Hash للمدخلات (ملف + إعدادات + إصدار القالب). إذا تطابق مع نتيجة ناجحة سابقة، تُستعاد النتيجة فورًا (صفر تكرار). |
| **Versioning** | **Immutable Snapshots** (`v1`, `v2`...) | كل تعديل في السيناريو أو الصوت أو المشهد يحفظ لقطة إصدار مع تسجيل `parent_version` والعناصر المتأثرة (Downstream Impact List). |

---

## 5. المكدس التقني المعتمد (Technical Stack)

تم اختيار المكدس ليكون **عالي الإنتاجية، خفيفًا محليًا على Windows دون الحاجة لخدمات سحابية معقدة (مثل Redis/Kafka)، وقابلًا للتوسع**، مع توحيد اللغة الأساسية في **TypeScript** وفصل معالجة الوسائط والرؤية في **Python**.

| الطبقة | التقنية المختارة | سبب الاختيار (Why) |
| :--- | :--- | :--- |
| **Monorepo & Tooling** | **pnpm Workspaces + Turborepo** | إدارة نظيفة للحزم المشتركة (`schemas`, `workflow-engine`, `templates`, `ui`) مع بناء وتخزين مؤقت سريع. |
| **Backend & Orchestrator** | **Node.js 24 + TypeScript + Fastify** | Node v24 مثبت بالفعل لديك؛ Fastify سريع وخفيف ويدعم SSE/WebSocket لبث حالة المهام لحظيًا إلى الواجهة. |
| **Workflow Engine & Queue** | **Custom SQLite-Backed DAG Engine** (مع Drizzle ORM + `better-sqlite3`) | بديل عملي عن BullMQ/Temporal: لا يحتاج Redis أو Docker شغّال دائمًا، يدعم Crash Recovery، Pause/Resume، Human Gates، وDependency Invalidation محليًا بنسبة 100%. |
| **Validation & Contracts** | **Zod -> JSON Schema** | مصدر حقيقة واحد: التحقق وقت التشغيل في Node، توليد `schema.json` للقوالب، وتوليد نماذج التعديل الديناميكية في الواجهة تلقائيًا. |
| **Frontend Studio UI** | **Vite + React 19 + TypeScript + Tailwind CSS + shadcn/ui** | أخف وأسرع من Next.js لتطبيق استوديو محلي، ممتاز لمكونات الـ Timeline ومعاينات الفيديو الثقيلة، مع **TanStack Query** و**Zustand**. |
| **Python Media Worker** | **Python 3.11/3.12 (يدار عبر `uv`) + FastAPI/CLI Bridge** | بيئة معزولة ونظيفة على Windows لأدوات تحليل الفيديو والصوت دون تلويث النظام. |
| **Video Analysis Tools** | **yt-dlp + PySceneDetect + VCSI + Watch Skill + RapidOCR (ONNX)** | تغطية كاملة للبند 7.1؛ استخدام `RapidOCR` عبر ONNX أسرع وأخف بكثير على كرت 4GB VRAM من نماذج PyTorch الثقيلة. |
| **Audio & TimeScript** | **FFmpeg 9 + Silero VAD + Faster-Whisper / WhisperX** | فصل ذكي بين الصمت غير الضروري والوقفات الدرامية، واستخراج توقيت الكلمات والجمل بدقة عالية (TimeScript). |
| **2D & Documentary Templates** | **HyperFrames + Remotion (`remotion-composer`) + Motion Canvas** | تم دمج **HyperFrames** (HTML/GSAP/Lottie سريع وحتمي) و**Remotion Composer** (مكونات وثائقية جاهزة: Charts, KPI, Terminal, Screenshot UI, Maps) بجانب **Motion Canvas** عبر عقد `RenderAdapter` موحد. |
| **3D & Web Animations** | **Three.js (Headless Playwright) + anime.js + Blender CLI (اختياري)** | يدعم تعدد المحركات (البند 14.5) عبر واجهة `RenderAdapter` موحدة دون إجبار كل المشاهد على محرك واحد. |
| **Video Compositing** | **FFmpeg 9.0.1** (مثبت لديك بالفعل) | دمج A-roll (شخصية رأس التلفاز) وB-roll، خلط الصوت والمؤثرات، توليد معاينات 360p السريعة، والتصدير النهائي مع دعم NVENC/x264. |
| **Agent Runtime & MCP** | **TypeScript Agent SDK + `@modelcontextprotocol/sdk` + Playwright** | تشغيل Antigravity CLI وClaude Code CLI كعمليات مُدارة، دعم مزودين متعددين (و9router)، ودمج Pixabay MCP وGoogle Flow وElevenLabs. |

---

## 6. عقد المحركات والقوالب الموحد (Unified Render & Template Contract)

لضمان فصل الكود عن البيانات وإمكانية استبدال أو إضافة محركات رندر مستقبلًا دون تعديل الـ Timeline:

```text
templates/
└── document-reveal/
    ├── manifest.json          # id, version, engine ("motion-canvas" | "threejs" | "animejs" | "blender"), category
    ├── schema.json            # تعريف الحقول القابلة للتعديل (مولّد من Zod)
    ├── default.config.json    # قيم افتراضية للمعاينة والاختبار
    ├── template.ts            # منطق المشهد فقط (يقرأ duration_ms و config ديناميكيًا)
    ├── preview/
    │   └── contact-sheet.png  # معاينة شبكية مولّدة آليًا (بداية / وسط / ذروة / نهاية)
    ├── assets/                # أصول ثابتة خاصة بالقالب فقط
    └── README.md
```

### واجهة `RenderAdapter` الموحدة:
كل محرك رندر ينفّذ ثلاث دوال قياسية فقط:
1. `validate(config, schema)` — التحقق من صحة البيانات قبل إضاعة وقت الرندر.
2. `renderScene({ templateId, config, durationMs, resolution: "360p" | "1080p" | "4k", fps, outputPath })` — إنتاج مقطع المشهد الحتمي.
3. `generateContactSheet({ templateId, config, grid: "3x3", outputPath })` — توليد صورة المعاينة الشبكية للقالب أو المشهد.

---

## 7. مصفوفة صلاحيات الفرق (Team Ownership & Isolation Matrix)

تُفرض هذه المصفوفة برمجيًا داخل **Workflow Engine** لمنع تداخل الصلاحيات (البند 3.2 و23.7):

| الفريق / الوكيل | صلاحية القراءة (Read) | صلاحية الكتابة الحصرية (Write) | وضع التشغيل المفضل |
| :--- | :--- | :--- | :--- |
| **Workflow Manager** | كامل المشروع + DB | حالة المهام + توزيع الأدوار + `project-config.json` | Deterministic Engine + LLM خفيف للتخطيط |
| **Consultant Agent** | كامل المشروع + DB + التقارير | **لا يكتب شيئًا** (Read-Only إلا بتفويض صريح) | LLM استدلالي (API / CLI) |
| **Research & Analysis** | `source/` + مخرجات السكريبتات | `research/*`, `analysis/*` | Python Scripts + Core Analysis Agent واحد |
| **Story Architect** | `analysis/*`, `research/*` | `story/story-blueprint.json`, `story-review.md` | LLM قوي في السرد (Claude / Gemini) |
| **Script Team** | `story/*`, Brand Guide, Template Catalog | `script/script.json` | LLM كتابي متخصص |
| **Asset Team** | `script/script.json`, Asset Library | `assets/assets.json`, `assets/files/*` | MCP (Pixabay) + Image/Video Gen + Hashing |
| **Audio Team** | `script/script.json` | `audio/*`, `audio/audio-timeline.json` | Manual Drag-Drop / ElevenLabs + Python TimeScript |
| **Template & Visual** | `script.json`, `assets.json`, `audio-timeline.json` | `scenes/<scene_id>/config.json`, `renders/scenes/*` | Render Adapters + Code Agent عند التخصيص |
| **Editing Team** | `audio-timeline.json`, `scenes/*`, `assets/*` | `timeline/timeline.json`, `previews/*`, `output/*` | Deterministic FFmpeg + Timeline Composer |
| **Review & Quality** | `previews/*`, `analysis/*`, `timeline.json` | `reviews/*` + **Feedback Queue فقط** | Vision/Multimodal LLM (Incremental) |

---

## 8. هيكل المستودع المقترح (Monorepo Folder Structure)

```text
propaganda/
├── apps/
│   ├── server/                 # Fastify API + SSE + Workflow Engine Host
│   └── web/                    # React 19 Studio UI (Dashboard, Workspace, Libraries, Monitor)
├── packages/
│   ├── schemas/                # Zod schemas + JSON Schema generator (Single Source of Truth)
│   ├── workflow-engine/        # SQLite DAG Engine, State Machine, Hash Cache, Resource Governor
│   ├── agent-runtime/          # CLI Adapters, LLM Router, MCP Client, Prompt Registry
│   ├── render-adapters/        # Motion Canvas, Three.js, anime.js, Blender, FFmpeg Compositor
│   └── brand-kit/              # PROPAGANDA Brand Tokens (Colors, Fonts, A-roll TV-Head Rules, SFX Map)
├── workers/
│   └── python-media/           # uv project: PySceneDetect, VCSI, yt-dlp, WhisperX, Silero VAD, RapidOCR
├── templates/                  # مكتبة القوالب المعيارية (تبدأ بـ 8 قوالب أساسية)
├── docs/                       # مواصفات المشروع، أدلة الهوية، وتقارير المعمارية
├── turbo.json
└── pnpm-workspace.yaml
```

---

## 9. تكييف المعمارية مع مواصفات جهازك الحالية (Hardware & Environment Notes)

بناءً على فحص بيئة التطوير الحالية على جهازك (`Windows`، `Intel Core i7-6820HQ 4C/8T`، `32 GB RAM`، `NVIDIA Quadro M2200 4 GB VRAM`، `Node v24.18.0`، `FFmpeg 9.0.1`):

> [!TIP]
> **تحديث مسار المشروع (`C:\Users\moh15\propaganda`):**
> تم نقل المستودع خارج `OneDrive` إلى `C:\Users\moh15\propaganda`، مما يحل تمامًا مشكلة أقفال ملفات `SQLite WAL` ومزامنة ملفات الفيديو الثقيلة. كما تم تثبيت `pnpm` و`uv` (مع Python 3.12) ونسخ محركي **HyperFrames** و**Remotion Composer** داخل `engines/`.

### إعدادات التوازي الموصى بها في `Resource Governor` لجهازك:
- **عمليات الرندر الثقيلة (Motion Canvas / Three.js / FFmpeg Encode):** حد أقصى `1–2` عمليات متزامنة (لمنع اختناق 4 أنوية CPU أو 4GB VRAM).
- **معالجة الصوت وWhisper:** تشغيل `faster-whisper` بنمط `int8` (حجم `small` أو `medium`) بحد أقصى عملية واحدة متزامنة (سريع جدًا ولا يستهلك الـ VRAM).
- **عمليات الوكلاء (LLM APIs / MCP):** حد أقصى `4–6` مهام متزامنة لأنها Network-bound ولا تستهلك موارد الجهاز.
- **المتطلبات الناقصة حاليًا قبل التنفيذ:** تثبيت **`pnpm`**، وتثبيت **`uv`** (لتثبيت Python 3.12 وجميع أدوات التحليل في بيئة معزولة بضغطة واحدة)، بينما **Blender** يبقى اختياريًا حتى الحاجة لمشاهد ثلاثية الأبعاد متقدمة.

---

## 10. ملاحظة تدقيقية صغيرة على وثيقة المواصفات (v1.0)

> [!TIP]
> في البند **23 (النقطة 4)** وردت عبارة *"لا تفصل كود القالب عن بياناته"* — ويبدو أنها خطأ طباعي عكسي والمقصود **"لا تخلط كود القالب ببياناته"** لتتطابق مع البند **3.4** والبند **10.3** (مبدأ الفصل بين الكود والبيانات). تم اعتماد الفصل الكامل بين الكود والبيانات في هذا التصميم.

---

## 11. خارطة ربط المعمارية بمراحل التنفيذ التسع (No-Rewrite Alignment)

بفضل المعمارية أعلاه، كل مرحلة من مراحل خطتك تبني فوق سابقتها دون هدم:
1. **المرحلة 1 (الهوية):** تُخزَّن مباشرة كـ Design Tokens حقيقية في `packages/brand-kit/` لتستهلكها القوالب تلقائيًا.
2. **المرحلة 2 (أول 8 قوالب):** تُبنى داخل `templates/` على عقد `manifest + schema + template + contact-sheet` من اليوم الأول.
3. **المرحلة 3 (مكتبة الموارد):** تُسجَّل مباشرة في `assets.json` + SQLite Index مع SHA-256 وربط Pixabay MCP.
4. **المرحلة 4 (فيديو تجريبي 8–12 دقيقة):** يُنفَّذ باستخدام الـ Render Adapters + Audio TimeScript + FFmpeg CLI للتحقق من جودة الناتج قبل تعقيد الوكلاء (التزامًا بالبند 23.9).
5. **المرحلة 5 و6 (الوكلاء والتحليل المستمر):** يتم ربط `workflow-engine` و`agent-runtime` فوق نفس ملفات المشروع والعقود الجاهزة.
6. **المرحلة 7 إلى 9 (الواجهة، التحسين، والتسليم):** واجهة React تقرأ من Fastify API وSQLite مباشرة دون تغيير أي منطق إنتاج.
