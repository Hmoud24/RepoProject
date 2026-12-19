// الترجمة وتبديل اللغة واتجاه الصفحة
// كل النصوص الثابتة في الواجهة موجودة هنا، بالعربية والإنجليزية.

const STORAGE_KEY = "glossary-lang";
const SUPPORTED_LANGS = ["ar", "en"];
const DEFAULT_LANG = "ar";

const STRINGS = {
  ar: {
    "page.index": "منصة المصطلحات التقنية",
    "page.term": "تفاصيل المصطلح",
    "site.title": "منصة المصطلحات التقنية",
    "site.footer": "منصة تعليمية مصغرة لشرح المصطلحات التقنية",
    "lang.toggle": "English",
    "lang.toggleAria": "التبديل إلى الإنجليزية",
    "toolbar.label": "البحث والفلترة",
    "search.label": "ابحث في المصطلحات",
    "search.placeholder": "ابحث بالاسم أو بأي كلمة من الشرح",
    "filter.label": "التصنيف",
    "filter.all": "كل التصنيفات",
    "status.loading": "جارٍ تحميل المصطلحات…",
    "status.loadError": "تعذّر تحميل المصطلحات. حاول مرة أخرى لاحقاً.",
    "status.empty": "لا توجد مصطلحات منشورة بعد.",
    "status.noResults": "لا توجد نتائج مطابقة لبحثك.",
    "status.termLoading": "جارٍ تحميل المصطلح…",
    "status.termMissingId": "لم يتم تحديد المصطلح المطلوب.",
    "status.termNotFound": "هذا المصطلح غير موجود أو غير منشور.",
    "status.termLoadError": "تعذّر تحميل المصطلح. حاول مرة أخرى لاحقاً.",
    "toast.loadError": "حدث خطأ أثناء التحميل",
    "toast.copied": "تم نسخ الكود",
    "toast.copyFailed": "تعذّر النسخ، انسخ يدوياً",
    "term.back": "← العودة إلى كل المصطلحات",
    "term.codeExamples": "أمثلة كود",
    "term.codeFallback": "كود",
    "term.copy": "نسخ",
    "term.copyAria": (title) => `نسخ مثال: ${title}`,
    "term.quizTitle": "اختبر نفسك",
    "term.check": "تحقق من الإجابات",
    "term.reset": "إعادة الاختبار",
    "term.score": (correct, total) => `نتيجتك: ${correct} من ${total}`,
    "term.correct": "إجابة صحيحة",
    "term.wrong": (answer) => `إجابة خاطئة. الصحيحة: ${answer}`,
    "term.unanswered": (answer) => `لم تختر إجابة. الصحيحة: ${answer}`,
    "section.definition": "التعريف",
    "section.purpose": "الهدف من وجوده",
    "section.problem": "المشكلة التي ظهر لحلها",
    "section.function": "الوظيفة",
    "section.usedIn": "أين يُستخدم",
    "section.benefits": "الفائدة العملية",
    "section.howToUse": "طريقة الاستخدام",
    "section.alternatives": "البدائل والفرق بينها",
    "section.pricing": "مجاني أم مدفوع",
    "section.opinion": "الرأي الشخصي (الإيجابيات والسلبيات)",
    "section.sources": "المصادر",
    "page.admin": "لوحة التحكم",
    "admin.login.title": "تسجيل الدخول",
    "admin.login.email": "البريد الإلكتروني",
    "admin.login.password": "كلمة المرور",
    "admin.login.submit": "دخول",
    "admin.login.error": "بيانات الدخول غير صحيحة، أو لا تملك صلاحية المشرف.",
    "admin.logout": "تسجيل الخروج",
    "admin.loading": "جارٍ التحميل…",
    "admin.loadError": "تعذّر تحميل المصطلحات. تحقق من صلاحياتك.",
    "admin.list.title": "المصطلحات",
    "admin.list.new": "إضافة مصطلح جديد",
    "admin.list.empty": "لا توجد مصطلحات بعد.",
    "admin.list.colName": "الاسم",
    "admin.list.colCategory": "التصنيف",
    "admin.list.colStatus": "الحالة",
    "admin.list.colActions": "إجراءات",
    "admin.status.published": "منشور",
    "admin.status.hidden": "مخفي",
    "admin.action.edit": "تعديل",
    "admin.action.publish": "نشر",
    "admin.action.hide": "إخفاء",
    "admin.action.delete": "حذف",
    "admin.action.cancel": "إلغاء",
    "admin.form.titleNew": "مصطلح جديد",
    "admin.form.titleEdit": "تعديل المصطلح",
    "admin.form.id": "المعرّف",
    "admin.form.idHint": "أحرف إنجليزية صغيرة وأرقام وشرطات فقط، مثل: git-repo",
    "admin.form.category": "التصنيف",
    "admin.form.categoryHint": "مثل: git أو ai أو database",
    "admin.form.shortName": "الاسم المختصر",
    "admin.form.name": "الاسم",
    "admin.form.published": "منشور للزوار",
    "admin.form.lang.ar": "عربي",
    "admin.form.lang.en": "إنجليزي",
    "admin.form.listHint": "عنصر في كل سطر",
    "admin.form.sourcesHint": "كل سطر بالشكل: العنوان | الرابط",
    "admin.form.codeAdd": "إضافة مثال كود",
    "admin.form.codeTitle": "عنوان المثال",
    "admin.form.codeBody": "الكود",
    "admin.form.quizAdd": "إضافة سؤال",
    "admin.form.quizQuestion": "نص السؤال",
    "admin.form.quizOptions": "الخيارات (عنصر في كل سطر)",
    "admin.form.answerIndex": "رقم الإجابة الصحيحة (يبدأ من 0)",
    "admin.form.remove": "حذف",
    "admin.form.preview": "معاينة",
    "admin.form.save": "حفظ",
    "admin.form.saving": "جارٍ الحفظ…",
    "admin.preview.title": "معاينة",
    "admin.preview.quizCount": (n) => `عدد أسئلة الاختبار: ${n}`,
    "admin.confirm.title": "تأكيد الحذف",
    "admin.confirm.text": (name) => `هل تريد حذف "${name}" نهائياً؟ لا يمكن التراجع.`,
    "admin.confirm.yes": "نعم، احذف",
    "admin.toast.saved": "تم حفظ المصطلح",
    "admin.toast.updated": "تم تحديث الحالة",
    "admin.toast.deleted": "تم حذف المصطلح",
    "admin.toast.error": "تعذّر تنفيذ العملية. حاول مرة أخرى.",
    "admin.err.id": "المعرّف مطلوب: أحرف إنجليزية صغيرة وأرقام وشرطات فقط، بحد أقصى 60 حرفاً.",
    "admin.err.category": "التصنيف مطلوب، بحد أقصى 40 حرفاً.",
    "admin.err.name": "الاسم مطلوب بالعربية والإنجليزية، بحد أقصى 100 حرف.",
    "admin.err.definition": "التعريف مطلوب بالعربية والإنجليزية.",
    "admin.err.length": (field) => `النص أطول من الحد المسموح في: ${field}`,
    "admin.err.source": "كل مصدر يحتاج عنواناً ورابطاً صالحاً يبدأ بـ http أو https.",
    "admin.err.quizCount": "عدد أسئلة الاختبار يجب أن يكون بين 3 و5.",
    "admin.err.quizQuestion": (n) => `السؤال ${n}: نص السؤال مطلوب بالعربية والإنجليزية.`,
    "admin.err.quizOptions": (n) => `السؤال ${n}: يجب أن يكون لكل لغة من 2 إلى 6 خيارات غير فارغة، وبعدد متساوٍ.`,
    "admin.err.quizAnswer": (n) => `السؤال ${n}: رقم الإجابة الصحيحة غير صالح.`,
    "admin.err.duplicate": "هذا المعرّف مستخدم من قبل.",
    "admin.err.save": "تعذّر حفظ المصطلح. تحقق من الاتصال وصلاحياتك وحاول مجدداً.",
  },
  en: {
    "page.index": "Tech Terms Platform",
    "page.term": "Term details",
    "site.title": "Tech Terms Platform",
    "site.footer": "A small educational platform explaining technical terms",
    "lang.toggle": "العربية",
    "lang.toggleAria": "Switch to Arabic",
    "toolbar.label": "Search and filter",
    "search.label": "Search terms",
    "search.placeholder": "Search by name or any word in the explanation",
    "filter.label": "Category",
    "filter.all": "All categories",
    "status.loading": "Loading terms…",
    "status.loadError": "Could not load terms. Please try again later.",
    "status.empty": "No published terms yet.",
    "status.noResults": "No results match your search.",
    "status.termLoading": "Loading term…",
    "status.termMissingId": "No term was specified.",
    "status.termNotFound": "This term does not exist or is not published.",
    "status.termLoadError": "Could not load this term. Please try again later.",
    "toast.loadError": "An error occurred while loading",
    "toast.copied": "Code copied",
    "toast.copyFailed": "Copy failed, please copy manually",
    "term.back": "Back to all terms →",
    "term.codeExamples": "Code examples",
    "term.codeFallback": "Code",
    "term.copy": "Copy",
    "term.copyAria": (title) => `Copy example: ${title}`,
    "term.quizTitle": "Test yourself",
    "term.check": "Check answers",
    "term.reset": "Retake quiz",
    "term.score": (correct, total) => `Your score: ${correct} of ${total}`,
    "term.correct": "Correct answer",
    "term.wrong": (answer) => `Wrong answer. Correct: ${answer}`,
    "term.unanswered": (answer) => `No answer selected. Correct: ${answer}`,
    "section.definition": "Definition",
    "section.purpose": "Purpose",
    "section.problem": "The problem it solves",
    "section.function": "Function",
    "section.usedIn": "Where it is used",
    "section.benefits": "Practical benefits",
    "section.howToUse": "How to use it",
    "section.alternatives": "Alternatives and differences",
    "section.pricing": "Free or paid?",
    "section.opinion": "Personal opinion (pros and cons)",
    "section.sources": "Sources",
    "page.admin": "Admin dashboard",
    "admin.login.title": "Sign in",
    "admin.login.email": "Email",
    "admin.login.password": "Password",
    "admin.login.submit": "Sign in",
    "admin.login.error": "Invalid credentials, or you do not have admin access.",
    "admin.logout": "Sign out",
    "admin.loading": "Loading…",
    "admin.loadError": "Could not load terms. Check your permissions.",
    "admin.list.title": "Terms",
    "admin.list.new": "Add new term",
    "admin.list.empty": "No terms yet.",
    "admin.list.colName": "Name",
    "admin.list.colCategory": "Category",
    "admin.list.colStatus": "Status",
    "admin.list.colActions": "Actions",
    "admin.status.published": "Published",
    "admin.status.hidden": "Hidden",
    "admin.action.edit": "Edit",
    "admin.action.publish": "Publish",
    "admin.action.hide": "Hide",
    "admin.action.delete": "Delete",
    "admin.action.cancel": "Cancel",
    "admin.form.titleNew": "New term",
    "admin.form.titleEdit": "Edit term",
    "admin.form.id": "ID",
    "admin.form.idHint": "Lowercase letters, digits and hyphens only, e.g. git-repo",
    "admin.form.category": "Category",
    "admin.form.categoryHint": "e.g. git, ai, database",
    "admin.form.shortName": "Short name",
    "admin.form.name": "Name",
    "admin.form.published": "Published to visitors",
    "admin.form.lang.ar": "Arabic",
    "admin.form.lang.en": "English",
    "admin.form.listHint": "One item per line",
    "admin.form.sourcesHint": "One per line: title | URL",
    "admin.form.codeAdd": "Add code example",
    "admin.form.codeTitle": "Example title",
    "admin.form.codeBody": "Code",
    "admin.form.quizAdd": "Add question",
    "admin.form.quizQuestion": "Question text",
    "admin.form.quizOptions": "Options (one per line)",
    "admin.form.answerIndex": "Correct option number (starts at 0)",
    "admin.form.remove": "Remove",
    "admin.form.preview": "Preview",
    "admin.form.save": "Save",
    "admin.form.saving": "Saving…",
    "admin.preview.title": "Preview",
    "admin.preview.quizCount": (n) => `Quiz questions: ${n}`,
    "admin.confirm.title": "Confirm deletion",
    "admin.confirm.text": (name) => `Delete "${name}" permanently? This cannot be undone.`,
    "admin.confirm.yes": "Yes, delete",
    "admin.toast.saved": "Term saved",
    "admin.toast.updated": "Status updated",
    "admin.toast.deleted": "Term deleted",
    "admin.toast.error": "Operation failed. Please try again.",
    "admin.err.id": "ID is required: lowercase letters, digits and hyphens only, up to 60 characters.",
    "admin.err.category": "Category is required, up to 40 characters.",
    "admin.err.name": "Name is required in Arabic and English, up to 100 characters.",
    "admin.err.definition": "Definition is required in Arabic and English.",
    "admin.err.length": (field) => `Text is too long in: ${field}`,
    "admin.err.source": "Each source needs a title and a valid URL starting with http or https.",
    "admin.err.quizCount": "The quiz must have between 3 and 5 questions.",
    "admin.err.quizQuestion": (n) => `Question ${n}: question text is required in Arabic and English.`,
    "admin.err.quizOptions": (n) => `Question ${n}: each language needs 2 to 6 non-empty options, with equal counts.`,
    "admin.err.quizAnswer": (n) => `Question ${n}: the correct option number is invalid.`,
    "admin.err.duplicate": "This ID is already in use.",
    "admin.err.save": "Could not save the term. Check your connection and permissions, then try again.",
  },
};

function readStoredLang() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (SUPPORTED_LANGS.includes(stored)) return stored;
  } catch {
    // التخزين المحلي غير متاح (مثلاً في نافذة خاصة): نستخدم اللغة الافتراضية
  }
  return DEFAULT_LANG;
}

let currentLang = readStoredLang();
const listeners = new Set();

export function getLang() {
  return currentLang;
}

// يُرجع النص المترجم للمفتاح؛ وإن كان المفتاح دالة فيستدعيها بالمعاملات
export function t(key, ...args) {
  const value = STRINGS[currentLang][key] ?? STRINGS[DEFAULT_LANG][key] ?? key;
  return typeof value === "function" ? value(...args) : value;
}

// يسجّل دالة تُستدعى عند تغيير اللغة (لإعادة رسم المحتوى الديناميكي)
export function onLangChange(callback) {
  listeners.add(callback);
}

function applyDocumentLang() {
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === "ar" ? "rtl" : "ltr";
}

// يحدّث النصوص الثابتة المعلّمة بـ data-i18n في الصفحة
export function applyStaticTranslations() {
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  });
  document.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    node.setAttribute("aria-label", t(node.dataset.i18nAria));
  });

  const titleKey = document.body?.dataset.pageTitle;
  if (titleKey) document.title = t(titleKey);
}

export function setLang(lang) {
  if (!SUPPORTED_LANGS.includes(lang) || lang === currentLang) return;
  currentLang = lang;
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // إن تعذّر الحفظ تبقى اللغة للجلسة الحالية فقط
  }
  applyDocumentLang();
  applyStaticTranslations();
  listeners.forEach((callback) => callback(lang));
}

// يربط زر التبديل بين العربية والإنجليزية
export function initLanguageToggle(button) {
  const render = () => {
    button.textContent = t("lang.toggle");
    button.setAttribute("aria-label", t("lang.toggleAria"));
  };
  button.addEventListener("click", () => {
    setLang(currentLang === "ar" ? "en" : "ar");
  });
  onLangChange(render);
  render();
}

// تطبيق أولي عند تحميل الوحدة
applyDocumentLang();
applyStaticTranslations();
