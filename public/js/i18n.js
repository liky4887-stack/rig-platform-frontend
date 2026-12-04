/* Arabic is the default language, English is the switch. Own wording. Stored data values stay English; only display is translated. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.RigI18n = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var DEFAULT = "ar";
  var DIR = { ar: "rtl", en: "ltr" };
  var S = {
    ar: {
      brand_a: "منصة", brand_b: "الحفارات",
      "page.flow": "خطوات الإعداد", "page.overview": "نظرة عامة", "page.fleet": "الأسطول", "page.reports": "التقارير اليومية",
      "page.proposals": "مقترحات المساعد", "page.schedule": "الجدول الزمني", "page.decisions": "القرارات والإجراءات", "page.billing": "الفوترة",
      "flow.title": "الإعداد", "flow.sub": "اتصل، حمّل الحفارات، تحقق، ثم تُفتح النظرة العامة.", "flow.open": "افتح النظرة العامة",
      "step.connect": "الاتصال", "step.rigs": "تحميل الحفارات", "step.verify": "التحقق", "step.ready": "جاهز",
      "d.no_data": "لا توجد بيانات من الخادم", "d.signed_in": "مسجّل الدخول باسم {0}", "d.rigs_in": "{0} من {1} حفارة في النظام", "d.waiting": "بانتظار الاتصال",
      "d.needs_all": "يحتاج كل الحفارات ({0})", "d.problems": "{0} مشكلة", "d.all_pass": "كل الفحوص ناجحة", "d.unlocked": "النظرة العامة مفتوحة", "d.not_ready": "غير جاهز",
      "p.status": "الحفارة {0}: الحالة '{1}' ليست من الحالات المسموحة", "p.fp": "التقرير {0}: مُرسل بدون بصمة من 12 حرفًا على الأقل",
      "ov.title": "نظرة عامة", "ov.sub": "أرقام يعيدها النظام فقط. أي رقم غيرها يظهر «لم يُحسب».", "ov.fleet": "الأسطول",
      "k.rigs": "الحفارات المحمّلة", "k.operating": "قيد التشغيل", "k.preparing": "قيد التجهيز", "k.idle": "متوقفة", "k.signed": "تقارير موقّعة", "k.pending": "مقترحات معلّقة",
      "sc.note": "نص العمل منقول كما هو من ملف المراجعة (بالإنجليزية). لا توجد ترجمة عربية له بعد.",
      "ov.mix": "توزيع حالات الأسطول", "ov.plan": "موقعنا من الخطة", "plan.before": "قبل البدء: الشهر 1 هو {0}", "plan.in": "نحن في الشهر {0} من {1}", "plan.done": "انتهى الجدول", "plan.next": "التالي: {0}",
      "rep.k.total": "كل التقارير", "rep.k.signed": "موقّعة", "rep.k.draft": "مسودات", "rep.k.daywork": "مجموع ساعات العمل", "rep.k.last": "آخر تاريخ", "rep.none": "لا توجد تقارير بعد",
      "dec.title": "القرارات والإجراءات", "dec.sub": "من ملف المراجعة كما كتب بتاريخ {0}. الحالة ليست حيّة، وعناوين البنود بالإنجليزية كما في المصدر.", "t.id": "الرقم", "t.kind": "النوع", "t.title": "البند", "t.who": "المسؤول", "t.due": "الموعد", "t.rstatus": "حالة المراجعة",
      "kind.decision": "قرار", "kind.action": "إجراء", "kind.approval": "اعتماد", "due.overdue": "متأخر", "due.soon": "خلال 7 أيام", "due.later": "لاحقًا", "due.none": "بلا موعد", "due.closed": "مغلق",
      "page.tablet": "نموذج التقرير اليومي", "tb.title": "التقرير اليومي من الجهاز اللوحي", "tb.sub": "يُحفظ التقرير على الجهاز أولًا ثم يُرسل عند توفر الاتصال. يصل كمسودة. التوقيع خطوة منفصلة عبر الإنترنت (مفتوح).",
      "tb.rig": "الحفار", "tb.date": "التاريخ", "tb.tour": "الوردية", "tb.start": "بداية الوردية", "tb.end": "نهاية الوردية", "tb.hours": "ساعات العمل بالتعاقد (DP)", "tb.acts": "الأنشطة", "tb.a.start": "من", "tb.a.end": "إلى", "tb.a.code": "رمز العملية", "tb.a.rem": "ملاحظات", "tb.addrow": "إضافة نشاط", "tb.save": "حفظ وإرسال", "tb.sendnow": "إرسال المعلق الآن", "tb.pending": "معلق على الجهاز: {0}",
      "tb.ok": "تم الحفظ: {0} جديد، {1} مكرر، {2} تعارض", "tb.stopped": "تعذر الإرسال الآن. التقرير محفوظ على الجهاز ولن يضيع.", "tb.saved_local": "حُفظ على الجهاز.",
      "tb.err.rig": "اختر الحفار", "tb.err.date": "أدخل التاريخ", "tb.err.tour": "اختر الوردية", "tb.err.tour_time": "أدخل بداية الوردية ونهايتها", "tb.err.tour_order": "نهاية الوردية يجب أن تكون بعد بدايتها", "tb.err.act_incomplete": "نشاط ناقص في الصف {0}", "tb.err.act_order": "وقت النهاية قبل البداية في الصف {0}",
      "bl.title": "الفوترة: ملخص الساعات القابلة للفوترة", "bl.sub": "من المراجعة (R1): الساعات حسب الحفار وفئة السعر. الفوترة نفسها تأتي في R1b ولم تُبنَ. المبلغ يُحسب فقط لفئة أُدخل سعرها.", "bl.k.hours": "إجمالي الساعات", "bl.k.amount": "إجمالي المبلغ", "bl.k.amount_part": "إجمالي المبلغ (جزئي)", "bl.k.norate": "صفوف بلا سعر",
      "bl.t.tier": "فئة السعر", "bl.t.hours": "الساعات", "bl.t.rate": "السعر", "bl.t.amount": "المبلغ", "bl.none": "لا توجد ساعات مسجلة بعد", "bl.partial": "المبلغ الإجمالي جزئي: بعض الفئات بلا سعر (بانتظار المالك).",
      "bl.par.title": "التشغيل الموازي", "bl.par.sub": "قارن مبلغ النظام بمبلغ العملية الحالية. عتبة القبول (D10) لم تُحدد بعد، فأدخلها بنفسك.", "bl.par.ext": "مبلغ العملية الحالية", "bl.par.thr": "العتبة %", "bl.par.calc": "احسب", "bl.par.diff": "الفرق: {0}%", "bl.par.in": "ضمن العتبة", "bl.par.out": "خارج العتبة", "bl.par.nothr": "لا حكم بلا عتبة", "bl.par.na": "غير محسوب: يلزم مبلغ كامل للنظام ومبلغ خارجي",
      "gate.notice": "أكمل خطوات الإعداد أولًا (اثنا عشر حفارًا بلا مشاكل) ثم تظهر هذه الصفحة.", "gate.go": "إلى خطوات الإعداد",
      "dec.k.overdue": "متأخرة", "dec.k.soon": "خلال 7 أيام", "dec.k.later": "لاحقًا", "dec.k.closed": "مغلقة", "dec.missing": "بيانات البنود غير محمّلة",
      "nc": "لم يُحسب", "of": "من",
      "fleet.title": "الأسطول", "fleet.sub": "الحالات: قيد التشغيل أو قيد التجهيز أو متوقفة.", "t.rig": "الحفارة", "t.status": "الحالة", "t.pilot": "حفارة تجريبية",
      "rep.title": "التقارير اليومية", "rep.sub": "التقارير الموقّعة تحمل بصمة.", "t.date": "التاريخ", "t.tour": "الوردية", "t.daywork": "ساعات العمل", "t.state": "الحالة", "t.fp": "البصمة",
      "rep.signed": "موقّع", "rep.cancelled": "ملغى", "rep.draft": "مسودة",
      "pr.title": "مقترحات المساعد", "pr.sub": "المساعد يقترح والناس يعتمدون. لا أحد يعتمد مقترحه بنفسه.", "t.proposal": "المقترح", "t.requester": "مقدّم الطلب", "t.ai": "صياغة آلية",
      "sc.title": "الجدول الزمني", "sc.sub": "من المراجعة: {0} إلى {1} (الشهر 1 إلى {2}). أرقام الأسطر في ملف المراجعة.", "sc.missing": "بيانات الجدول غير محمّلة", "t.dates": "التواريخ", "t.work": "العمل", "t.line": "سطر المراجعة",
      "yes": "نعم", "no": "لا", "none": "بدون", "empty": "لا توجد سجلات بعد", "load_err": "تعذر تحميل البيانات: {0}", "loading": "جارٍ التحميل", "lang": "English",
      "st.Operating": "قيد التشغيل", "st.Being prepared": "قيد التجهيز", "st.Idle": "متوقفة",
    },
    en: {
      brand_a: "Rig", brand_b: "platform",
      "page.flow": "Setup flow", "page.overview": "Overview", "page.fleet": "Fleet", "page.reports": "Daily reports",
      "page.proposals": "Copilot proposals", "page.schedule": "Schedule", "page.decisions": "Decisions and actions", "page.billing": "Billing",
      "flow.title": "Setup", "flow.sub": "Connect, load the rigs, verify, then the overview opens.", "flow.open": "Open overview",
      "step.connect": "Connect", "step.rigs": "Load rigs", "step.verify": "Verify", "step.ready": "Ready",
      "d.no_data": "No data from the server", "d.signed_in": "Signed in as {0}", "d.rigs_in": "{0} of {1} rigs in the system", "d.waiting": "Waiting for Connect",
      "d.needs_all": "Needs all {0} rigs", "d.problems": "{0} problem(s)", "d.all_pass": "All checks pass", "d.unlocked": "Overview unlocked", "d.not_ready": "Not ready",
      "p.status": "Rig {0}: status '{1}' is not an allowed status", "p.fp": "Report {0}: submitted without a fingerprint of at least 12 characters",
      "ov.title": "Overview", "ov.sub": "Only numbers the system returns. Anything else says not computed.", "ov.fleet": "Fleet",
      "k.rigs": "Rigs loaded", "k.operating": "Operating", "k.preparing": "Being prepared", "k.idle": "Idle", "k.signed": "Signed reports", "k.pending": "Proposals pending",
      "sc.note": "Work text is copied as written in the review file (English). No Arabic version of it exists yet.",
      "ov.mix": "Fleet status mix", "ov.plan": "Where we are in the plan", "plan.before": "Before kickoff: month 1 is {0}", "plan.in": "We are in month {0} of {1}", "plan.done": "Schedule finished", "plan.next": "Next: {0}",
      "rep.k.total": "All reports", "rep.k.signed": "Signed", "rep.k.draft": "Drafts", "rep.k.daywork": "Total daywork hours", "rep.k.last": "Latest date", "rep.none": "No reports yet",
      "dec.title": "Decisions and actions", "dec.sub": "From the review file as written on {0}. Status is not live, and item titles stay in English as in the source.", "t.id": "ID", "t.kind": "Kind", "t.title": "Item", "t.who": "Owner", "t.due": "Due", "t.rstatus": "Review status",
      "kind.decision": "Decision", "kind.action": "Action", "kind.approval": "Approval", "due.overdue": "Overdue", "due.soon": "Within 7 days", "due.later": "Later", "due.none": "No date", "due.closed": "Closed",
      "page.tablet": "Daily report form", "tb.title": "Daily report from the tablet", "tb.sub": "The report is saved on the device first and sent when there is a connection. It arrives as a draft. Signing is a separate online step (open).",
      "tb.rig": "Rig", "tb.date": "Date", "tb.tour": "Tour", "tb.start": "Tour start", "tb.end": "Tour end", "tb.hours": "Contractor hours (DP)", "tb.acts": "Activities", "tb.a.start": "From", "tb.a.end": "To", "tb.a.code": "Operation code", "tb.a.rem": "Remarks", "tb.addrow": "Add activity", "tb.save": "Save and send", "tb.sendnow": "Send pending now", "tb.pending": "Pending on this device: {0}",
      "tb.ok": "Saved: {0} new, {1} duplicate, {2} conflict", "tb.stopped": "Could not send now. The report is kept on the device and will not be lost.", "tb.saved_local": "Saved on the device.",
      "tb.err.rig": "Choose a rig", "tb.err.date": "Enter the date", "tb.err.tour": "Choose a tour", "tb.err.tour_time": "Enter tour start and end", "tb.err.tour_order": "Tour end must be after tour start", "tb.err.act_incomplete": "Incomplete activity in row {0}", "tb.err.act_order": "End is before start in row {0}",
      "bl.title": "Billing: billable-hours summary", "bl.sub": "From the review (R1): hours by rig and rate tier. Invoicing itself comes in R1b and is not built. An amount is computed only for a tier whose rate was entered.", "bl.k.hours": "Total hours", "bl.k.amount": "Total amount", "bl.k.amount_part": "Total amount (partial)", "bl.k.norate": "Rows without a rate",
      "bl.t.tier": "Rate tier", "bl.t.hours": "Hours", "bl.t.rate": "Rate", "bl.t.amount": "Amount", "bl.none": "No hours recorded yet", "bl.partial": "The total amount is partial: some tiers have no rate (owner-pending).",
      "bl.par.title": "Parallel run", "bl.par.sub": "Compare the system amount with the amount from the current process. The acceptance threshold (D10) is not set yet, so enter it yourself.", "bl.par.ext": "Current-process amount", "bl.par.thr": "Threshold %", "bl.par.calc": "Calculate", "bl.par.diff": "Difference: {0}%", "bl.par.in": "Within threshold", "bl.par.out": "Outside threshold", "bl.par.nothr": "No verdict without a threshold", "bl.par.na": "Not computed: needs a complete system amount and an external amount",
      "gate.notice": "Finish the setup steps first (twelve rigs and no problems), then this page shows.", "gate.go": "Go to setup steps",
      "dec.k.overdue": "Overdue", "dec.k.soon": "Within 7 days", "dec.k.later": "Later", "dec.k.closed": "Closed", "dec.missing": "Item data not loaded",
      "nc": "not computed", "of": "of",
      "fleet.title": "Fleet", "fleet.sub": "Statuses are Operating, Being prepared or Idle.", "t.rig": "Rig", "t.status": "Status", "t.pilot": "Pilot rig",
      "rep.title": "Daily reports", "rep.sub": "Signed reports carry a fingerprint.", "t.date": "Date", "t.tour": "Tour", "t.daywork": "Daywork h", "t.state": "State", "t.fp": "Fingerprint",
      "rep.signed": "Signed", "rep.cancelled": "Cancelled", "rep.draft": "Draft",
      "pr.title": "Copilot proposals", "pr.sub": "The copilot proposes, people approve. Nobody approves their own.", "t.proposal": "Proposal", "t.requester": "Requester", "t.ai": "AI drafted",
      "sc.title": "Schedule", "sc.sub": "From the review: {0} to {1} (month 1 to {2}). Source lines are in the review file.", "sc.missing": "Schedule data not loaded", "t.dates": "Dates", "t.work": "Work", "t.line": "Review line",
      "yes": "Yes", "no": "No", "none": "none", "empty": "No records yet", "load_err": "Could not load data: {0}", "loading": "Loading", "lang": "العربية",
      "st.Operating": "Operating", "st.Being prepared": "Being prepared", "st.Idle": "Idle",
    },
  };

  function t(lang, key) {
    var args = Array.prototype.slice.call(arguments, 2);
    var table = S[lang] || S[DEFAULT];
    var s = table[key];
    if (s === undefined) s = S.en[key];
    if (s === undefined) return key;
    return s.replace(/\{(\d+)\}/g, function (_, i) { return args[+i] === undefined ? "" : String(args[+i]); });
  }
  function other(lang) { return lang === "ar" ? "en" : "ar"; }
  return { DEFAULT: DEFAULT, DIR: DIR, S: S, t: t, other: other };
});
