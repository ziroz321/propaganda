# المرجع الثانوي للدروس المستفادة وتجنّب الأخطاء — مصنع الفيديو العربي

> **الغرض من هذا الملف:** مرجع عملي ثانوي يلخّص كل الأخطاء البصرية والإخراجية والتقنية التي واجهتنا أثناء إعادة بناء الحلقة الوثائقية `ep_003_darkweb_germany` (مدة `1972.50s` = `32m 52.5s`، `4235` كلمة عربية، `98` مقطعاً أصلياً `chunk_001..chunk_098`)، مع توثيق **السبب الجذري**، و**الحل المُنفّذ فعلياً**، و**قواعد التجنّب** في الحلقات والفصول القادمة.

---

## 1. ملخص سريع للقاعدة الذهبية

قبل تخطيط أو ريندر أي فصل جديد، التزم بهذه المبادئ الستة غير القابلة للتفاوض:

1. **فيديو سينمائي حر — لا موقع ويب:** النصوص والبيانات تطفو مباشرة على الخلفية النقية أو فوق اللقطة المعالجة لونياً، بلا بطاقات (`cards`)، وبلا حدود مستديرة، وبلا زوائد إنجليزية أو وسوم تطويرية.
2. **خلفيات أحادية نقية:** اعتمد الأسود النقي (`#000000`) والأبيض النقي (`#FFFFFF`) والدرجات الأحادية الهادئة؛ وتجنّب الخلفيات الملوّنة الصارخة.
3. **مشاهد مبتكرة مخصصة (`bespoke`) لا قوالب مكرّرة:** كل فكرة سردية مهمّة تحصل على استعارة بصرية مخصصة بها عبر مسار `bespoke` في [bespoke-scenes.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/bespoke-scenes.js)، ويُمنع إعادة تدوير مضلّع `T6_ThreeJS_Stage` العام في الحلقات.
4. **كاميرا ثلاثية الأبعاد هادئة وحركة حتمية بتسارع وتباطؤ:**
   - الطفو الهادئ ثلاثي الأبعاد يكون على **حاوية الكاميرا فقط** لا على العناصر.
   - منحنى الدخول/التتبع/الانتقال: `cubicBezier(0.1, 0.7, 0.5, 1)`.
   - منحنى الخروج الحركي في آخر `280ms`: `cubicBezier(0.5, 0, 0.9, 0.3)`.
   - يُمنع استخدام حركة خطية (`linear` / `none`) أو `requestAnimationFrame` داخل كود المشاهد.
   - جميع المحركات تعمل بشكل حتمي عبر `.seek()` متزامن (`anime.js` v4 بـ `autoplay: false` و`GSAP` بـ `paused: true`).
5. **إيقاع متزامن كلمة بكلمة:** نبضات قصيرة مشدودة (`3–14s`) بمعدل `24fps` أو `30fps`، مع ظهور العناصر في لحظة نطق الكلمات المرتبطة بها (`appear_at_ms`) وصياغة جمل عربية مكتملة بلا قصّ وسط الجملة.
6. **انضباط تقني محلي كامل وبلا موسيقى:**
   - صفر APIs خارجية للذكاء الاصطناعي داخل كود التطبيق (`apps/`, `packages/`, `tools/`).
   - صفر موسيقى خلفية: الصوت يقتصر على التعليق الصوتي + مؤثرات `vault/sfx/sfx_catalog.json` فقط (`zero_music: true`).
   - فرض `--sdr` وتوحيد ترميز `H.264 / yuv420p` لمنع تلف الألوان أو فشل الدمج.

> **معيار النجاح المثبَت عملياً في هذا المشروع:**
> - **الفصل الأول v3 (`act1_opening_preview.mp4`):** `13` مشهداً، `142.86s`، `24fps`، `1280x720 h264 yuv420p`، `av_drift_sec: 0.0267`، `34` مؤثر SFX، `-14.01 LUFS`، `zero_music: true`.
> - **الفصل الثاني v2 (`ch03_act2_sasha_preview.mp4`):** `16` مشهداً مخصصاً (`bespoke`)، `342.579s`، `24fps`، `1280x720 h264 yuv420p`، `av_drift_sec: 0.0373`، `37` مؤثر SFX، `-14.00 LUFS`، `zero_music: true`.

---

## 2. الأخطاء البصرية والإخراجية

### الخطأ 1: إيقاع بطيء جامد يشبه شرائح PowerPoint ومعدل إطارات متقطع (`15fps`)
- **الخطأ:** رُفض الإصدار الأول من الفصل الأول (`Act I v1`) لأنه بدا جامداً وبطيئاً؛ المشاهد تبقى ثابتة بعد حركة دخول أولى مدتها ~`1s` لمدة تصل إلى ~`20s`، مع تقطع ملحوظ بسبب `15fps`، وتأخر/عدم تطابق ظهور العناصر مع الكلام المنطوق.
- **السبب الجذري:**
  - تقسيم زمني فضفاض لمشاهد طويلة بلا نبضات داخلية.
  - استخدام معدل `15fps` غير مناسب للتحريك السينمائي الناعم.
  - إهمال أوقات الكلمات الفعلية في `word_timestamps.json` عند جدولة ظهور الطبقات والخروج الحركي.
- **الحل المُنفّذ:**
  - رفع الإيقاع إلى `24fps` وتقسيم الفصل الأول إلى `13` نبضة بصرية مشدودة (`3–14s`) متزامنة مع الكلام المنطوق.
  - إضافة دعم `appear_at_ms` وحركة خروج حركية `addKineticExit` (آخر `280ms` بمنحنى `cubicBezier(0.5, 0, 0.9, 0.3)`) في [theme.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/theme.js).
  - إضافة نسيج حبيبي أحادي خفيف وزوايا إخراجية دقيقة (`mountEditorialDecor`) مع الحفاظ على نقاء الخلفية.
  - تحديث القسم 2 من [channel_style.md](file:///c:/Users/moh15/OneDrive/Desktop/VIS/.agent/rules/channel_style.md).
- **كيف نتجنبه مستقبلاً:**
  - لا تسمح بأي مشهد جامد بعد دخول عناصره: قسّم المشاهد إلى نبضات `3–14s` أو حرّك الكاميرا والعناصر بالتزامن مع الكلمات المفتاحية.
  - لا تريندر معاينات العرض النهائي على `15fps`؛ استخدم `24fps` أو `30fps`.

---

### الخطأ 2: مظهر مواقع الويب والتطبيقات (بطاقات وصناديق حول النصوص)
- **الخطأ:** في الإصدار الثاني (`Act I v2`) ظهرت العناوين والبيانات والسجلات والرسوم البيانية والعدادات محصورة داخل بطاقات وصناديق مستديرة بحدود وخلفيات داكنة/مضيئة (بدا واضحاً في لقطة `v2_04_alert.png` التي علّق عليها المستخدم)، فبدا الفيديو كواجهة لوحة تحكم ويب لا كوثائقي سينمائي.
- **السبب الجذري:** اعتماد القوالب الأولية على أنماط UI الشائعة في الويب (`border`, `border-radius`, `card background`, `pill badges`) لاحتواء كل فقرة أو مؤشر.
- **الحل المُنفّذ:**
  - تجريد القوالب [T3_Visual_Story.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T3_Visual_Story.js) و[T4_Arabic_Typography.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T4_Arabic_Typography.js) و[T5_Motion_Diagram.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T5_Motion_Diagram.js) من البطاقات والصناديق والـ pills المستديرة والشرائط السوداء الثقيلة.
  - تحويل جميع الأنماط (`location_clock`, `darknet_hud`, `browser_reveal`, `market_reveal`, `chapter_finale`, `date_slam`, `dossier`, `warning_slam`, `quote_takeover`, `counter_shock`, `editorial`, `alert_feed`, `node_convergence`, `evidence_grid`, `timeline`) إلى تيبوغرافيا وعناصر **عائمة مباشرة** مع فواصل خطية نظيفة وتدرّج لوني سينمائي (`contrast(1.1) saturate(0.42)`).
  - توثيق سياسة اللا-بطاقات (Cardless) في القسم 5 من [channel_style.md](file:///c:/Users/moh15/OneDrive/Desktop/VIS/.agent/rules/channel_style.md).
- **كيف نتجنبه مستقبلاً:**
  - قبل اعتماد أي مشهد أو تصميم، اطرح سؤالاً واحداً: *«هل يبدو هذا كمكوّن في موقع ويب أو Dashboard؟»* إن كان الجواب نعم، أزِل الإطار والصندوق والخلفية المعلّبة واجعل النص والعنصر عائمَين على المساحة مباشرة.

---

### الخطأ 3: الكتابات الصغيرة الإنجليزية والوسوم التطويرية الدخيلة
- **الخطأ:** ظهرت نصوص صغيرة غير مبرّرة ووسوم إنجليزية وتقنية/تطويرية داخل الإطارات النهائية، مثل:
  - وسوم قوالب تطويرية: `ThreeJS_Stage • 1 Worker`، `المتحدث الرئيسي • Speaker Hero`، `محطة محورية • خلفية سوداء نقية`.
  - وسوم زينة إنجليزية ومصطنعة: `ALERT // BTC-MONITOR`، `LIVE TELEMETRY`، `LOG #01..03`، `BKA //`، `سجل أمني مصنّف`، `TX #01 (BTC)`، `0x9F...DARK-ADDR`، `TOR ONION`.
- **السبب الجذري:** ترك نصوص placeholder مخصّصة للاختبار داخل القوالب، ومحاولة ملء الفراغ البصري بـ «زخرفة تقنية» إنجليزية تشتّت المشاهد العربي وتكسر الهوية الوثائقية.
- **الحل المُنفّذ:**
  - إزالة جميع النصوص التطويرية والإنجليزية الدخيلة من [T1_Speaker_Hero.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T1_Speaker_Hero.js)، [T3_Visual_Story.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T3_Visual_Story.js)، [T4_Arabic_Typography.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T4_Arabic_Typography.js)، [T5_Motion_Diagram.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T5_Motion_Diagram.js)، [T6_ThreeJS_Stage.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T6_ThreeJS_Stage.js)، و[direct_episode.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/workspace/projects/ep_003_darkweb_germany/artifacts/direct_episode.py).
  - الإبقاء فقط على النص العربي المفيد الذي يخدم السرد المباشر.
  - إضافة ملاحظة مهمة: لا يُستخدم [T1_Speaker_Hero.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T1_Speaker_Hero.js) في وضع `voiceover_only` لأنه يعرض إطار مكان محجوز للمتحدث حتى بعد إزالة النص الإنجليزي.
- **كيف نتجنبه مستقبلاً:**
  - افحص كل مشهد بحثاً عن أي نص لا يُنطَق ولا يضيف معلومة سردية (خصوصاً `//`، `#01`، `LIVE`، أسماء القوالب، أو عناوين تقنية إنجليزية مختلقة).
  - أضف هذه القاعدة عند مراجعة أي قالب جديد أو مولّد نص آلي.

---

### الخطأ 4: تكرار القالب ثلاثي الأبعاد الدوّار (`T6`) واقتطاع النصوص العربية وسط الجمل
- **الخطأ:** رُفض الإصدار الأول من الفصل الثاني (`Act II v1`) بسبب أمرين واضحين في لقطة الشاشة التي أرفقها المستخدم:
  1. إعادة تدوير نفس القالب ثلاثي الأبعاد العام الدوّار (`T6_ThreeJS_Stage` — مضلّع icosahedron عام) في عدة مشاهد بلا صلة بصرية بالقصة.
  2. عرض نصوص مقتطعة عشوائياً من التفريغ الصوتي في منتصف الجملة وبنهايات مبتورة بحروف جر، مثل: `"اخطر ساشا ما كان حدا اجتماعيا بحب / ...على"`.
- **السبب الجذري:**
  - الاعتماد الكسول على عدد محدود من القوالب الجاهزة عبر عشرات المشاهد (`34` مشهداً في مسودة Act II v1) بدلاً من تصميم استعارات بصرية تناسب معنى كل مشهد.
  - تمرير مقاطع التفريغ الخام (`auto-captions`) مباشرة إلى الشاشة دون تحرير دلالي أو تقليم حروف الجر المعلّقة في نهاية السطر.
- **الحل المُنفّذ:**
  - إنشاء [bespoke-scenes.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/bespoke-scenes.js) يحتوي على **16 استعارة بصرية مخصصة** لـ Act II (`redacted_identity`, `ulm_blueprint`, `isolation_silhouette`, `hacker_terminal_stream`, `split_contrast_past_vs_now`, `social_mirage_feed`, `comparison_scale`, `mask_anonymity`, `darkweb_iceberg`, `silk_road_legend`, `mind_blueprint_spark`, `escrow_vault`, `salary_bars`, `package_xray`, `wifi_intersection`, `verdict_gavel`) + fallback آمن.
  - ربط مسار `bespoke` في [scene-bootstrap.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/scene-bootstrap.js) ليتم توجيه أي مشهد يحمل `target: "bespoke"` و`props.scene_type` إلى `mountBespokeScene(...)` قبل اللجوء إلى `getTemplateMount`.
  - إزالة استخدام `T6_ThreeJS_Stage` بالكامل من `ep_003_darkweb_germany` (أصبح عدد مشاهد `T6` في `scene_plan.json` يساوي `0`، مع إبقاء ملف القالب لتوافق المصنع ومنع استخدامه العام في [channel_style.md](file:///c:/Users/moh15/OneDrive/Desktop/VIS/.agent/rules/channel_style.md)).
  - إضافة دالة `polish_clause()` في [direct_episode.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/workspace/projects/ep_003_darkweb_germany/artifacts/direct_episode.py) لتقليم حروف الجر والكلمات المعلّقة في نهاية العبارة (`DANGLING_TAILS`).
  - التحقق بصرياً من `6` إطارات متمايزة (`bespoke_01_redacted.png` حتى `bespoke_06_iceberg.png`).
- **كيف نتجنبه مستقبلاً:**
  - لا تستخدم مضلّعات ثلاثية الأبعاد عامة كحشو بصري؛ كل مشهد محوري يجب أن يشرح فكرته بصرياً (خريطة، مقارنة، جبل جليدي، خزنة، أشعة طرد، إلخ).
  - يُمنع لصق التفريغ الآلي الخام على الشاشة: اختصر إلى عنوان/عبارة عربية مكتملة المعنى، ومرّرها دائماً عبر `polish_clause()` وراجع أواخر السطور بالعين.

---

### الخطأ 5: غياب حركة الكاميرا ثلاثية الأبعاد ثم قصّ الحواف وتداخل نصوص SVG في RTL
- **الخطأ:**
  - **المرحلة الأولى (غياب الحركة):** كانت المشاهد ثابتة أو تتحرك فيها العناصر بشكل مسطح دون كاميرا تتبع المواضع المشار إليها أو زوم للصدمة والدهشة.
  - **المرحلة الثانية (قصّ الحواف والتداخل بعد إضافة الكاميرا):** عند الفحص البصري لإطارات `Act I v3` ظهرت 4 مشاكل دقيقة:
    - `v3_02_clock.png`: انقصّت كلمة `فرانكفورت` من أعلى اليمين (`x:+60, y:-40, zoom:1.18`).
    - `v3_04_alert.png`: انقصّت الحافة اليمنى (`x:+90, zoom:1.21`).
    - `v3_05_nodes.png`: انقصّ العنوان الأيمن (`x:+100, zoom:1.24`) **وتداخل** نص SVG `"مصادر متفرقة"` عند `x=1110` مع النقطة `cx=1044`.
    - `v3_07_counter.png`: انقصّت الحافة اليمنى للرقم `+4,800` (`x:+75, zoom:1.12`).
- **السبب الجذري:**
  - استخدام قيم `pan`/`zoom` مبالغ فيها على حاوية `#avf-camera-world` بدون هامش أمان داخلي (`padding`) وبدون `overscan` منفصل للخلفية المصوّرة.
  - وضع تسمية SVG بجانب النقطة مباشرة بدلاً من فوقها في اتجاه RTL.
- **الحل المُنفّذ:**
  - إنشاء محرّك كاميرا حتمي مستقل [camera-rig.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/motion-engine/src/camera-rig.js) (مصدّر من [index.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/motion-engine/src/index.js) ومختبر في [seek-bridge.test.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/motion-engine/test/seek-bridge.test.js) — `6/6` اختبارات ناجحة):
    - يوفّر `computeCameraTransform` (طفو حتمي متعدد الترددات على الكاميرا فقط: `floatX ±5.5`, `floatY ±4.5`, `rotX ±1.15deg`, `rotY ±1.45deg`, `rotZ ±0.35deg`).
    - يوفّر `createCameraRig` بحاويتي `#avf-camera-viewport` و`#avf-camera-world` مع دوال `focusAt`, `shockZoomIn`, `shockZoomOut`, `applySceneCameraTracks`, `attach`.
  - **اتفاقية إشارة التحويل المعتمدة على `#avf-camera-world` (`transform-origin: center center`):**
    - `+x` يحرّك العالم يميناً (لتركيز العناصر **اليسرى**)، و`-x` يحرّك العالم يساراً (لتركيز العناصر **اليمنى**).
    - `+y` يحرّك العالم أسفل (لتركيز العناصر **العليا**)، و`-y` يحرّك العالم أعلى (لتركيز العناصر **السفلى**).
  - فصل الـ `overscan` (`scale(1.12..1.20)`) على طبقة الفيديو `mediaStage` مع إبقاء `baseZoom: 1.0` على الكاميرا.
  - إضافة `padding: 0 56px` للمشاهد العريضة وتقييد حدود الحركة الآمنة عند `1280x720` (`s=0.6667`): `zoom <= 1.10` (`1.11` حد أقصى)، `|x| <= 36`، `|y| <= 20..22`.
  - نقل نص SVG `"مصادر متفرقة"` في `node_convergence` إلى `x=1040, y=44` (`text-anchor="middle"`) فوق النقطة، مع `viewBox="0 0 1240 460"` وتكبير الدائرة المستهدفة إلى `cx=235, cy=235, r=142`.
  - توثيق قواعد الكاميرا الآمنة في القسم `2.2` من [motion_deterministic.md](file:///c:/Users/moh15/OneDrive/Desktop/VIS/.agent/rules/motion_deterministic.md)، وإعادة ريندر `scene_002, 005, 006, 011` والتحقق من سلامة الإطارات الأربعة بالعين.
- **كيف نتجنبه مستقبلاً:**
  - التزم دائماً بحدود `zoom <= 1.10` و`|x| <= 36` و`|y| <= 20` لأي مشهد متعدد الأعمدة، ولا تضع طفو الكاميرا على عناصر النص.
  - طبّق `padding >= 56px` (بمقياس 1080p) وتأكد من مراجعة إطارات الذروة (أقصى zoom/pan) بالعين، لا إطار المنتصف فقط.
  - في رسوم SVG العربية، ضع العناوين أعلى أو أسفل النقاط باستخدام `text-anchor="middle"` وبعيداً عن إحداثيات العقدة.

---

## 3. الأخطاء التقنية في خط الإنتاج

### الخطأ 1: وسوم HDR 10-bit وتحوّل HyperFrames إلى HEVC وفساد الدمج (`-c:v copy`)
- **الخطأ:**
  - ظهر إطار `frame_02_t028.png` في `Act I v1` أبيض بالكامل وفارغاً من الطبقات.
  - أبلغ `FFmpeg` عن الخطأ: `[h264] missing picture in access unit with size 284` و`Decoding error: Invalid data found when processing input`.
  - عند التشخيص المباشر لـ `diag_scene002_t5.png` ظهرت خلفية فرانكفورت دون طبقات RTL المتراكبة.
- **السبب الجذري:**
  - كان المقطع `germany_city/pixabay_video_333339.mp4` هو المقطع الوحيد بترميز **10-bit HDR HLG** (`h264 High 10 / yuv420p10le`, `bt2020nc / arib-std-b67 / bt2020`).
  - تحوّل HyperFrames `v0.9.102` تلقائياً إلى ترميز **10-bit HDR HEVC (`libx265`)** وأسقط تركيب طبقات DOM فوق الفيديو.
  - قام [concat_master.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/concat_master.py) باستخدام `-c:v copy` بشكل أعمى، مما دمج مقاطع `h264` مع مقطع `hevc` داخل ملف MP4 واحد.
  - **ملاحظة مهمة (محاولة فاشلة تم تجاوزها):** إعادة ترميز المقطع المصدر إلى `h264 yuv420p` **بدون** تمرير `--sdr` لم تكفِ، إذ ظلّ الناتج `hevc Main 10` بسبب بقاء وسوم `arib-std-b67 / bt2020` الوصفية في تيار البتات (`bitstream`).
- **الحل المُنفّذ:**
  - إضافة الراية `"--sdr"` بشكل دائم بعد `"--workers", String(workers)` في [hyperframes-runner.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/openmontage-adapter/src/hyperframes-runner.js) لفرض مخرج `SDR H.264 yuv420p` حتى مع مقاطع HDR.
  - تحصين [concat_master.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/concat_master.py) بدالة `_chunks_uniform_h264(chunks)` تفحص عبر `ffprobe` تطابق `(codec == "h264", pix_fmt == "yuv420p", width, height, fps)`: لا يُستخدم `-c:v copy` إلا عند التطابق التام، وإلا يُعاد الترميز تلقائياً بـ `libx264 -pix_fmt yuv420p -crf 18 -preset veryfast`.
  - إعادة ترميز `pixabay_video_333339.mp4` بوسوم `bt709`، ثم إعادة ريندر `scene_002` (`h264 Constrained Baseline yuv420p`) وإعادة الدمج والتحقق من `frame_02_t028.png` (أفق فرانكفورت سليم مع كافة الطبقات).
- **كيف نتجنبه مستقبلاً:**
  - لا تُزل `--sdr` من `hyperframes-runner.js` أبداً.
  - حافظ على فحص `_chunks_uniform_h264` قبل أي `concat`، وتحقق بـ `ffprobe` من أن جميع المقاطع المدمجة تحمل نفس الـ codec و`pix_fmt` و`fps` والأبعاد.

---

### الخطأ 2: تعليق تحميل IPv6 من Pexels/Pixabay والمقاطع العمودية `9:16`
- **الخطأ:**
  - فشل تحميل الفيديوهات عبر [search_open_media.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/search_open_media.py) بخطأ `ConnectTimeout: HTTPSConnectionPool(host='videos.pexels.com', port=443)... (connect timeout=120)`.
  - تعلّق تحميل `pixabay_video_212404.mp4` عند `0 bytes` لأكثر من `180s` داخل مكتبة `requests` في بايثون.
  - رفض [verify_media.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/verify_media.py) المقطع `police_court/pixabay_video_340106.mp4` بنتيجة `valid: false` لأنه عمودي (`2160x3844`, `aspect_ratio: 0.562`).
- **السبب الجذري:**
  - مسار IPv6 معطّل أو بطيء على Windows داخل `requests`، مع ملفات Pixabay `_large.mp4` الضخمة (`25–59 MB`) على اتصال بسرعة `~100–400 KB/s`.
  - عدم تصفية نسبة العرض إلى الارتفاع قبل التحميل قد يدخل مقاطع `9:16` لا تصلح لإطار `16:9`.
- **الحل المُنفّذ:**
  - استخدام `search_open_media.py --download 0 --json` لاستخراج الروابط فقط، ثم التحميل عبر `curl.exe -4 -sS -f -L --connect-timeout 15 --max-time 45` لفرض **IPv4** بمهلات قصيرة مع التحويل التلقائي بين Pexels وPixabay.
  - حذف المقطع العمودي `pixabay_video_340106.mp4` وإعادة تشغيل `verify_media.py` حتى أصبحت النتيجة `all_valid: true, count: 20` (موزعة على `8` حزم `16:9`).
- **كيف نتجنبه مستقبلاً:**
  - اجعل التحميل من المصادر المفتوحة بفرض IPv4 ومهلة قصيرة، وفضّل الجودات المتوسطة المعقولة الحجم لـ `1280x720`/`1080p`.
  - شغّل `verify_media.py` بعد كل دفعة تحميل مباشرة لاستبعاد أي ملف عمودي أو تالف قبل بدء الريندر.

---

### الخطأ 3: انزياح توقيت المؤثرات الصوتية (SFX) عند ريندر فصول منفصلة
- **الخطأ:** عند ريندر فصل منفصل من منتصف الحلقة (مثل `ch03_act2_sasha` الذي لا يبدأ من `t=0`)، فإن حساب مواقع المؤثرات الصوتية بالوقت المطلق للحلقة يضعها خارج نطاق مقطع الفصل أو في توقيت منزاح.
- **السبب الجذري:** عدم طرح إزاحة بداية الفصل (`time_offset_ms`) عند تحويل `scene_start_ms + at_ms` إلى وقت محلي لملف صوت الفصل.
- **الحل المُنفّذ:**
  - إضافة الخيار `--time-offset-ms` (الافتراضي `0`) إلى [mix_sfx_master.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/mix_sfx_master.py) وتمريره إلى `collect_sfx_events(scene_files, catalog, time_offset_ms=0)` بحيث يُحسب:
    `abs_ms = scene_start_ms + int(ev["at_ms"]) - time_offset_ms`
    مع تخطي أي حدث نتيجته `abs_ms < 0`.
  - استخدامه داخل [render_chapter.ps1](file:///c:/Users/moh15/OneDrive/Desktop/VIS/workspace/projects/ep_003_darkweb_germany/artifacts/render_chapter.ps1)، ما حقق تزامناً دقيقاً في الفصل الثاني (`av_drift_sec: 0.0373`, `37` SFX, `-14.00 LUFS`).
- **كيف نتجنبه مستقبلاً:**
  - عند ريندر أي فصل أو معاينة جزئية لا تبدأ من `00:00`، مرّر `--time-offset-ms` بقيمة بداية الفصل بدقة، ثم تحقق من قيمة `av_drift_sec` ومراجعة مواقع ضربات الصوت سمعياً.

---

### الخطأ 4: أعطال بيئة Windows PowerShell 5.1 و`python -c` وترميز UTF-8
- **الخطأ:**
  - استدعاء `python` مباشرة قد يصطدم بـ alias متجر Microsoft Store بدلاً من بيئة المشروع.
  - فشل الأمر `.\.venv\Scripts\python.exe -c "..."` في PowerShell 5.1 برسالة: `ScriptBlock should only be specified as a value of the Command parameter` بسبب تحليل علامات الاقتباس المتداخلة.
  - استخدام `Get-Content` دون تحديد الترميز أظهر حروفاً عربية مشوّهة (mojibake) في مخرجات الطرفية لملف `chapters.json` (بينما محتوى الملف الفعلي على القرص UTF-8 سليم).
  - استخدام `&&` أو `||` في PowerShell 5.1 يسبب خطأ صياغة.
- **السبب الجذري:** اختلاف قواعد PowerShell 5.1 عن Bash وPowerShell 7، واعتماد Windows الافتراضي على ترميز قديم للطرفية في بعض أوامر القراءة.
- **الحل المُنفّذ:**
  - استخدام `.\.venv\Scripts\python.exe` دائماً واستخدام `;` بدل `&&`.
  - تجنّب `python -c` بالاقتباسات المتداخلة؛ استخدام ملف `.py` أو تمرير السكربت عبر heredoc: `@' ... '@ | .\.venv\Scripts\python.exe -`.
  - استخدام `-Encoding UTF8` دائماً عند قراءة/كتابة ملفات JSON العربية في PowerShell.
- **كيف نتجنبه مستقبلاً:**
  - التزم بأوامر PowerShell 5.1 الأصلية والبيئة الافتراضية `.\.venv\Scripts\python.exe` وترميز `UTF-8` في جميع السكربتات المساعدة.

---

## 4. قائمة التحقق الإلزامية قبل تسليم أي فصل أو حلقة

### أ) قبل الريندر (التحضير والبيانات)
- [ ] التحقق من سلامة ونسبة أبعاد جميع اللقطات عبر [verify_media.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/verify_media.py) (`all_valid: true`، جميع المقاطع `16:9` وبترميز متوافق).
- [ ] التحقق من خطة المشاهد عبر [validate_scene_plan.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/validate_scene_plan.py) ومن مخططات JSON عبر [validate_json.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/validate_json.py).
- [ ] التأكد من عدم وجود أي مشهد يستخدم `T6_ThreeJS_Stage` كحشو عام، وعدم استخدام `T1_Speaker_Hero` في وضع `voiceover_only`.
- [ ] التأكد من أن النصوص العربية موجزة ومكتملة المعنى (ممرّرة عبر `polish_clause()` بلا حروف جر معلّقة وسط الجمل) وبلا أي وسوم تطويرية أو إنجليزية زائدة.
- [ ] التأكد من خلو التصميم من بطاقات الويب (`cards`) والحدود المستديرة، واعتماد خلفيات `#000000` / `#FFFFFF` النقية.
- [ ] التأكد من تقييد الكاميرا ضمن حدود الأمان (`zoom <= 1.10`, `|x| <= 36`, `|y| <= 20`, `padding >= 56px`)، وفصل `overscan` للفيديو على `mediaStage`.

### ب) أثناء الريندر والدمج والصوت
- [ ] وجود الراية `--sdr` في [hyperframes-runner.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/openmontage-adapter/src/hyperframes-runner.js).
- [ ] اعتماد `24fps` أو `30fps` (لا `15fps`) ومعدل نبضات مشدود (`3–14s`).
- [ ] تمرير `--time-offset-ms` في [mix_sfx_master.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/mix_sfx_master.py) عند ريندر أي فصل لا يبدأ من `t=0`.
- [ ] التحقق من عمل سياسة **صفر موسيقى** (`zero_music: true`) واقتصار المؤثرات على `vault/sfx/sfx_catalog.json`.
- [ ] دمج المقاطع عبر [concat_master.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/concat_master.py) مع التحقق من تجانس `h264 / yuv420p / width / height / fps`.

### ج) بعد الريندر (المراجعة البصرية والفحص الآلي)
- [ ] التحقق من مؤشرات الجودة الصوتية والتزامن: `av_drift_sec <= 0.5` (يفضّل `< 0.05`)، وشدة الصوت قرابة `-14 LUFS`.
- [ ] استخراج إطارات PNG من لحظات الذروة (دخول، أقصى zoom/pan، رسوم SVG، أرقام/عدادات، خروج) وفحصها **بالعين** للتأكد من:
  - عدم وجود أي إطار أبيض أو سقوط طبقات DOM.
  - عدم قصّ أي حرف عربي أو رقم عند الحواف.
  - عدم تداخل تسميات SVG مع النقاط أو المسارات.
  - نظافة الخلفية وخلوها من البطاقات أو الزوائد الإنجليزية.
- [ ] تشغيل `npm run verify:all` والتأكد من نجاح جميع الفحوصات (بما فيها صفر مخالفات APIs خارجية، صحة المخططات، اختبارات `motion`/`pipeline`/`server`).

---

## 5. فهرس الملفات المرجعية الأساسية في المشروع

| الملف | الدور المرجعي |
|---|---|
| [channel_style.md](file:///c:/Users/moh15/OneDrive/Desktop/VIS/.agent/rules/channel_style.md) | قواعد الهوية البصرية: اللا-بطاقات، الخلفيات النقية، حظر النصوص الصغيرة وتكرار `T6`، وفرض `--sdr`. |
| [motion_deterministic.md](file:///c:/Users/moh15/OneDrive/Desktop/VIS/.agent/rules/motion_deterministic.md) | قواعد الحركة الحتمية ومنحنيات `cubicBezier` ونظام الكاميرا ثلاثية الأبعاد (`2.2`) وحدود الأمان. |
| [zero_music_sfx.md](file:///c:/Users/moh15/OneDrive/Desktop/VIS/.agent/rules/zero_music_sfx.md) | سياسة حظر الموسيقى واقتصار التصميم الصوتي على التعليق + SFX. |
| [zero_external_apis.md](file:///c:/Users/moh15/OneDrive/Desktop/VIS/.agent/rules/zero_external_apis.md) | سياسة حظر APIs الذكاء الاصطناعي الخارجية في كود التطبيق. |
| [camera-rig.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/motion-engine/src/camera-rig.js) | محرّك الكاميرا الحتمي ثلاثي الأبعاد (طفو الكاميرا، التتبع، وزوم الصدمة). |
| [bespoke-scenes.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/bespoke-scenes.js) | مكتبة الاستعارات البصرية الـ 16 المخصصة (`bespoke`) للفصل الثاني. |
| [scene-bootstrap.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/scene-bootstrap.js) | موجّه تشغيل المشاهد (`bespoke` أولاً ثم القوالب القياسية). |
| [theme.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/theme.js) | تنويعات التخطيط، النسيج الحبيبي الخفيف (`mountEditorialDecor`)، والخروج الحركي (`addKineticExit`). |
| [T3_Visual_Story.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T3_Visual_Story.js) | قالب القصة البصرية بعد إزالة البطاقات وفصل `overscan` للفيديو. |
| [T4_Arabic_Typography.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T4_Arabic_Typography.js) | قالب التيبوغرافيا العربية النقية بدون بطاقات وبحدود كاميرا آمنة. |
| [T5_Motion_Diagram.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/templates/src/templates/T5_Motion_Diagram.js) | قالب المخططات الحركية و`node_convergence` بعد إصلاح تداخل SVG وRTL. |
| [hyperframes-runner.js](file:///c:/Users/moh15/OneDrive/Desktop/VIS/packages/openmontage-adapter/src/hyperframes-runner.js) | مشغّل HyperFrames مع الراية الإلزامية `--sdr`. |
| [concat_master.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/concat_master.py) | أداة الدمج مع فحص تجانس `_chunks_uniform_h264`. |
| [mix_sfx_master.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/mix_sfx_master.py) | أداة مزج SFX مع دعم `--time-offset-ms` للفصول المنفصلة. |
| [verify_media.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/verify_media.py) | فاحص صلاحية الوسائط واستبعاد المقاطع العمودية `9:16`. |
| [search_open_media.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/search_open_media.py) | أداة البحث عن وسائط مفتوحة (استخدم `--download 0 --json` مع `curl.exe -4`). |
| [validate_scene_plan.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/validate_scene_plan.py) | مدقّق خطة المشاهد وتناسقها الزمني. |
| [validate_json.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/tools/cli/validate_json.py) | مدقّق ملفات JSON ضد المخططات المعتمدة. |
| [render_chapter.ps1](file:///c:/Users/moh15/OneDrive/Desktop/VIS/workspace/projects/ep_003_darkweb_germany/artifacts/render_chapter.ps1) | سكربت PowerShell لريندر ومزج ودمج فصل مستقل. |
| [direct_episode.py](file:///c:/Users/moh15/OneDrive/Desktop/VIS/workspace/projects/ep_003_darkweb_germany/artifacts/direct_episode.py) | مولّد إخراج الحلقة وموطن `polish_clause()` وتوزيع المشاهد المخصصة. |
| [scene_plan.json](file:///c:/Users/moh15/OneDrive/Desktop/VIS/workspace/projects/ep_003_darkweb_germany/artifacts/scene_plan.json) | خطة المشاهد الكاملة للحلقة (`177` مشهداً متصلاً، `1972500 ms`، `0` `T6`). |
| [project_manifest.json](file:///c:/Users/moh15/OneDrive/Desktop/VIS/workspace/projects/ep_003_darkweb_germany/project_manifest.json) | حالة المشروع والمرحلة الحالية (`previews_ready`). |
