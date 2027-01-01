# PROPAGANDA — الوثيقة المرجعية لتوزيع النماذج وإدارة الوكلاء
**Model Tiering, Quota Governance & OmniRoute Research Reference (v1.0)**

> **الغرض من هذه الوثيقة:** مرجع عملي جاهز للبحث والتصنيف؛ يحدد **الهدف**، **منهجية الاختيار (البحث للقدرة + الفحص للعمل فقط)**، **تقسيم المجموعات الخمس المعتمد (Tiers)**، و**قالب المخرجات (`model_tiers.json`)** الذي سيُعتمد مباشرة داخل `packages/model-router v2` ونواة تطبيق `PROPAGANDA Core`.

---

## 1. الهدف الاستراتيجي (Objective)

يمتلك مشروع **PROPAGANDA** وفرة كبيرة في المفاتيح والحسابات (عبر `OmniRoute` + مفاتيح المزودين المباشرين مثل Gemini / Groq / OpenRouter / NVIDIA / HuggingFace / Ollama وغيرها).

الهدف ليس استدعاء النماذج عشوائيًا، بل بناء **مصفوفة توزيع منضبطة** تحقق 3 أهداف:
1. **توجيه كل مهمة إلى الطبقة المناسبة لصعوبتها:** عدم هدر النماذج الثقيلة (ذات الحد اليومي `RPD` المنخفض) في مهام JSON بسيطة، وعدم تكليف نماذج خفيفة بمهام الإخراج المعقدة.
2. **استيعاب فروقات الحدود (`RPM` مقابل `RPD`):** استغلال النماذج عالية الـ `RPM` للمهام المتوازية الكثيفة، وحفظ النماذج محدودة الـ `RPD` للقرارات الإبداعية الحاسمة.
3. **استغلال وفرة النماذج لمضاعفة الجودة الإخراجية (وليس السرعة فقط):** عبر التوازي (`5–8` مشاهد معًا)، وحلقات النقد والتحسين (`Generate → Critique → Refine`)، ومنافسة `Best-of-3` للحظات الذروة.

---

## 2. منهجية البحث والتصنيف المعتمدة (Research First, Ping Only)

**القاعدة الذهبية:** لا نضيع الوقت أو الحصص في "اختبار قدرات النماذج بالتجريب".
1. **تحديد القدرة يتم عبر البحث الموثّق:** (القدرة على البرمجة، الالتزام الصارم بـ JSON، الاستدلال العميق، الرؤية البصرية Vision، طول السياق، وحدود RPM/RPD الرسمية لكل مزود).
2. **الاختبار العملي يقتصر على التحقق من العمل فقط (Connectivity Smoke-Test):** طلب واحد خفيف (`ping`) لكل نموذج للتأكد من أنه:
   - متاح ويعمل فعلًا على المفاتيح / `OmniRoute` (`HTTP 200`).
   - لا يرجع خطأ صلاحيات أو نموذج متقاعد (`404 / 403 / deprecated`).
   - يدعم `JSON mode` أو `response_format` إن كان مطلوبًا لطبقته.
3. **التوظيف المباشر:** كل نموذج يثبت أنه يعمل يُسكَّن مباشرة في طبقته (`Tier`) حسب نتائج البحث.

---

## 3. تقسيم المجموعات المعتمد (The 5 Capability Tiers)

### `Tier 1` — الموجّه السريع (`fast_router`)
* **المهام في PROPAGANDA:**
  * توجيه نوع المشهد (`Scene Router Agent`) انطلاقًا من مخرجات `Stage 1` (الجمل + كيانات `spaCy`).
  * توليد استعلامات البحث عن الأصول (`Asset Planner` / `media_requests.json`).
  * التحويلات المهيكلة السريعة وتصحيح أخطاء تنسيق JSON.
* **القدرات المطلوبة (من البحث):** التزام عالٍ جدًا بإخراج **JSON صالح** حسب Schema + زمن استجابة منخفض جدًا.
* **ملف الحدود المطلوب:** **`RPM` عالٍ جدًا + `RPD` عالٍ جدًا**.

### `Tier 2` — عمال بناء المشاهد (`scene_workers`)
* **المهام في PROPAGANDA:**
  * بناء كل **`Scene Packet`** معزول (`5–10` ثوانٍ) بالتوازي (`5–8` مشاهد في وقت واحد).
  * كتابة كود المشهد (`scene.js` / `scene.json`) مع الالتزام بـ `motionTriggers[]` (`shot_cut` مقابل `in_scene_motion`)، وقواعد `type_kit/`، و`brand_identity.json`.
  * تنفيذ جولة التحسين (`Refine`) بعد ملاحظات وكيل النقد.
* **القدرات المطلوبة (من البحث):** قوة عالية في **كتابة الكود النظيف (`JS / HTML / CSS / SVG / Canvas`)** والالتزام بالتعليمات (`Instruction Following`) + سياق `>= 32K`.
* **ملف الحدود المطلوب:** **`RPM` متوسط إلى عالٍ + `RPD` جيد**.

### `Tier 3` — المخرجون والمشرفون الثقيلون (`heavy_directors`)
* **المهام في PROPAGANDA:**
  * **Story Architect:** بناء الهيكل السردي (`story-blueprint.json`).
  * **Hook Director:** تصميم الهوك ومنافسة `Best-of-3`.
  * **Chapter Supervisor:** قراءة ملخص مشاهد الفصل وتصميم **الانتقالات والربط والإيقاع العام** (`transitions_manifest.json`).
  * **Complex 2.5D / 3D Hero Scenes** و**Critique Judge**.
* **القدرات المطلوبة (من البحث):** أعلى مستوى في **الاستدلال المنطقي والإبداع السردي وتخطيط المونتاج**.
* **ملف الحدود المطلوب:** يُسمح بـ **`RPD` منخفض أو `RPM` محدود** (محمي للقمم فقط).

### `Tier 4` — المراجعة البصرية متعددة الوسائط (`vision_qa`)
* **المهام في PROPAGANDA:** فحص `stock_qa_sheet.jpg` وفحص فريمات المشاهد (`Contact Sheets`) لاكتشاف التداخل أو الأخطاء البصرية وإخراج `Feedback Queue` بصيغة JSON.
* **القدرات المطلوبة (من البحث):** دعم أصيل للصور (**Multimodal Vision**) بدقة قراءة عالية.
* **ملف الحدود المطلوب:** **`RPM` متوسط + دعم إدخال صور متعددة**.

### `Tier 5` — طبقة الصوت والكلام (`audio_ops`)
* **المهام في PROPAGANDA:** توليد التعليق الصوتي (`gemini-3.8-flash-tts`) + استخراج التايم سكريبت بالكلمة (`gemini-transcribe-1`).
* **ملف الحدود المطلوب:** تدوير مخصص على مفاتيح الحسابات الداعمة لواجهات الصوت.

---

## 4. قواعد الحوكمة واستغلال الوفرة في `PROPAGANDA Core`

1. **الفصل الصارم بين `RPM` و`RPD` في SQLite:** `429` لحظي (`RPM`) ← راحة `65s` وتبديل فوري؛ استنفاد يومي (`RPD`) ← تعليم `daily_exhausted` حتى إعادة التصفير.
2. **التنويع بين الباني والناقد:** يبني المشهد نموذج من `Tier 2` ويفحصه ناقد من عائلة نماذج مختلفة.
3. **`Best-of-3` للهوك ومشرف الفصل:** إرسال المهمة لـ 2–3 نماذج بالتوازي ثم اختيار الأفضل عبر `Tier 3`.
4. **التصعيد التلقائي (Escalation):** إذا فشل مشهد مرتين في اجتياز `gatekeeper.py` على `Tier 2`، يُرفع تلقائيًا إلى `Tier 3`.

---

## 5. جدول البحث الميداني (للتعبئة)

| المزود / المسار (Provider / OmniRoute) | اسم النموذج الدقيق (Model ID) | الطبقة المقترحة (Tier 1–5) | التخصص الأقوى (من البحث) | حد الدقيقة (RPM) | الحد اليومي (RPD) | طول السياق | JSON / Vision | نتيجة فحص التشغيل (Alive?) |
|---|---|---|---|---|---|---|---|---|
| مثال: `omniroute / gemini` | `gemini-2.5-flash-lite` | `Tier 1` | JSON سريع وتصنيف | `30` | `1500` | `1M` | JSON | `[ ]` |
| مثال: `omniroute / gemini` | `gemini-2.5-flash` | `Tier 2 / 4` | كود مشاهد + Vision QA | `15` | `500` | `1M` | JSON + Vision | `[ ]` |
| مثال: `omniroute / gemini` | `gemini-2.5-pro` | `Tier 3` | إخراج وهوك ومشرف فصل | `5` | `100` | `1M` | JSON + Vision | `[ ]` |
| مثال: `groq` | `llama-3.3-70b-versatile` | `Tier 1 / 2` | سرعة عالية جدًا | `30` | `1000` | `128K` | JSON | `[ ]` |

---

## 6. الصيغة النهائية المطلوبة للربط المباشر (`config/model_tiers.json`)

```json
{
  "schemaVersion": "propaganda.model-tiers.v1",
  "gateway": {
    "omnirouteBaseUrl": "http://127.0.0.1:PORT/v1",
    "fallbackToDirectEnvKeys": true
  },
  "tiers": {
    "tier1_fast_router": {
      "roles": ["scene_router", "asset_planner", "fast_json"],
      "requireJson": true,
      "models": []
    },
    "tier2_scene_workers": {
      "roles": ["scene_builder", "scene_refiner"],
      "maxParallel": 6,
      "requireJson": true,
      "models": []
    },
    "tier3_heavy_directors": {
      "roles": ["story_architect", "hook_director", "chapter_supervisor", "critique_judge", "hero_3d_builder"],
      "bestOfN": 3,
      "models": []
    },
    "tier4_vision_qa": {
      "roles": ["stock_qa_vision", "scene_visual_qa"],
      "requireVision": true,
      "models": []
    },
    "tier5_audio_ops": {
      "roles": ["tts_voiceover", "transcribe_words"],
      "models": [
        { "provider": "gemini_direct", "model": "gemini-3.8-flash-tts", "rpm": 10, "rpd": 100, "priority": 1 },
        { "provider": "gemini_direct", "model": "gemini-transcribe-1", "rpm": 30, "rpd": 300, "priority": 1 }
      ]
    }
  }
}
```
