// لوحة التحكم: تسجيل الدخول، وعرض كل المصطلحات، وإضافتها وتعديلها وحذفها، ونشرها أو إخفاؤها
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";
import { t, getLang, onLangChange, initLanguageToggle } from "./i18n.js";

// الجلسة تُحفظ في sessionStorage فقط، فتُمسح تلقائياً عند إغلاق التبويب
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true },
});

// الحقول النصية ثنائية اللغة في الأقسام (usedIn والمصادر لها معاملة خاصة)
const SECTION_FIELDS = [
  "definition", "purpose", "problem", "function", "benefits",
  "howToUse", "alternatives", "pricing", "opinion",
];

// حدود الطول، مطابقة للقيود التي تُفرض في قاعدة البيانات أيضاً (المرحلة 8)
const LIMITS = {
  category: 40, shortName: 40, name: 100, section: 2000, listItem: 200,
  sourceTitle: 150, sourceUrl: 500, codeTitle: 150, code: 3000,
  quizText: 300, option: 200,
};
const ID_PATTERN = /^[a-z0-9-]{1,60}$/;
const QUIZ_MIN = 3;
const QUIZ_MAX = 5;
const OPTIONS_MIN = 2;
const OPTIONS_MAX = 6;

const els = {
  loginSection: document.getElementById("login-section"),
  loginForm: document.getElementById("login-form"),
  loginEmail: document.getElementById("login-email"),
  loginPassword: document.getElementById("login-password"),
  loginError: document.getElementById("login-error"),
  loginSubmit: document.getElementById("login-submit"),
  dashboard: document.getElementById("dashboard"),
  logoutBtn: document.getElementById("logout-btn"),
  newBtn: document.getElementById("new-term-btn"),
  listStatus: document.getElementById("list-status"),
  tableBody: document.getElementById("term-table-body"),
  editor: document.getElementById("editor"),
  editorTitle: document.getElementById("editor-title"),
  form: document.getElementById("term-form"),
  fields: document.getElementById("form-fields"),
  codeRows: document.getElementById("code-rows"),
  quizRows: document.getElementById("quiz-rows"),
  addCodeBtn: document.getElementById("add-code-btn"),
  addQuizBtn: document.getElementById("add-quiz-btn"),
  formErrors: document.getElementById("form-errors"),
  saveBtn: document.getElementById("save-btn"),
  previewBtn: document.getElementById("preview-btn"),
  cancelBtn: document.getElementById("cancel-btn"),
  previewDialog: document.getElementById("preview-dialog"),
  previewContent: document.getElementById("preview-content"),
  previewClose: document.getElementById("preview-close"),
  confirmDialog: document.getElementById("confirm-dialog"),
  confirmText: document.getElementById("confirm-text"),
  confirmYes: document.getElementById("confirm-yes"),
  confirmNo: document.getElementById("confirm-no"),
  toast: document.getElementById("toast"),
  langToggle: document.getElementById("lang-toggle"),
};

// المصطلحات كما في قاعدة البيانات
let terms = [];
// المعرّف أثناء التعديل، وnull عند الإضافة
let editingId = null;
let editorOpen = false;
let pendingDelete = null;
let listStatus = { kind: null, key: null };
let toastTimer = null;

// ---------- مساعدات عامة ----------

// يُرجع النص باللغة الحالية، مع الرجوع للغة الأخرى إن لم تتوفر
function pickLang(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  const lang = getLang();
  const other = lang === "ar" ? "en" : "ar";
  return value[lang] || value[other] || "";
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// يقبل روابط http و https فقط
function isSafeUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

// التاريخ المحلي بصيغة YYYY-MM-DD
function todayIso() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function showToast(message, type = "success") {
  els.toast.textContent = message;
  els.toast.className = `toast toast--${type} is-visible`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("is-visible"), 3000);
}

// ---------- حالة قائمة المصطلحات ----------

function setListStatus(kind, key = null) {
  listStatus = { kind, key };
  renderListStatus();
}

function renderListStatus() {
  els.listStatus.replaceChildren();
  if (!listStatus.kind) {
    els.listStatus.hidden = true;
    return;
  }
  els.listStatus.hidden = false;
  els.listStatus.appendChild(el("p", "", t(listStatus.key)));
}

// ---------- بناء الحقول ----------

// ينشئ عنصر الإدخال (سطر واحد أو نص متعدد الأسطر) بمعرّف فريد
function makeControl(name, multiline) {
  const node = document.createElement(multiline ? "textarea" : "input");
  node.name = name;
  node.id = `f-${name.replace(/\./g, "-")}`;
  node.className = "input";
  if (multiline) {
    node.rows = 4;
  } else {
    node.type = "text";
  }
  return node;
}

// يغلّف عنصراً بتسمية مرتبطة بمعرّفه
function labelled(labelText, control, hint) {
  const wrap = el("div", "field");
  const label = el("label", "", labelText);
  label.htmlFor = control.id;
  wrap.append(label, control);
  if (hint) wrap.appendChild(el("p", "field-hint", hint));
  return wrap;
}

// يغلّف عنصراً داخل تسمية (للصفوف الديناميكية التي لا تحتاج معرّفات ثابتة)
function wrapLabel(labelText, control) {
  const label = el("label", "field");
  label.append(el("span", "", labelText), control);
  return label;
}

function singleField(name, labelText, hint, multiline = false) {
  return labelled(labelText, makeControl(name, multiline), hint);
}

// حقل بلغتين: عربي وإنجليزي داخل مجموعة واحدة
function bilingualField(name, labelText, multiline, hint) {
  const group = el("fieldset", "form-group");
  group.appendChild(el("legend", "", labelText));
  const pair = el("div", "bilingual");
  for (const lang of ["ar", "en"]) {
    pair.appendChild(
      labelled(t(`admin.form.lang.${lang}`), makeControl(`${name}.${lang}`, multiline), hint)
    );
  }
  group.appendChild(pair);
  return group;
}

function checkboxField(name, labelText) {
  const wrap = el("div", "field");
  const input = el("input");
  input.type = "checkbox";
  input.name = name;
  input.id = `f-${name}`;
  const label = el("label", "", labelText);
  label.htmlFor = input.id;
  wrap.append(input, label);
  return wrap;
}

// يبني حقول النموذج الثابتة حسب اللغة الحالية
function buildFormFields() {
  els.fields.replaceChildren(
    singleField("id", t("admin.form.id"), t("admin.form.idHint")),
    singleField("category", t("admin.form.category"), t("admin.form.categoryHint")),
    singleField("shortName", t("admin.form.shortName")),
    checkboxField("published", t("admin.form.published")),
    bilingualField("name", t("admin.form.name"), false),
    ...SECTION_FIELDS.map((key) => bilingualField(key, t(`section.${key}`), true)),
    bilingualField("usedIn", t("section.usedIn"), true, t("admin.form.listHint")),
    singleField("sources", t("section.sources"), t("admin.form.sourcesHint"), true),
  );
}

// ---------- صفوف أمثلة الكود والاختبار ----------

function addCodeRow(example = { title: "", code: "" }) {
  const card = el("div", "row-card");

  const title = el("input", "input code-title");
  title.type = "text";
  title.value = pickLang(example.title) || example.title || "";

  const code = el("textarea", "input code-body code-input");
  code.rows = 5;
  code.value = example.code || "";

  const remove = el("button", "btn btn-ghost", t("admin.form.remove"));
  remove.type = "button";
  remove.addEventListener("click", () => card.remove());

  card.append(
    wrapLabel(t("admin.form.codeTitle"), title),
    wrapLabel(t("admin.form.codeBody"), code),
    remove
  );
  els.codeRows.appendChild(card);
}

function addQuizRow(question = { question: { ar: "", en: "" }, options: { ar: [], en: [] }, answerIndex: 0 }) {
  const card = el("div", "row-card");
  const qText = (lang) => t("admin.form.quizQuestion") + ` (${t(`admin.form.lang.${lang}`)})`;
  const qOpts = (lang) => t("admin.form.quizOptions") + ` (${t(`admin.form.lang.${lang}`)})`;

  const qAr = el("input", "input quiz-q-ar");
  qAr.type = "text";
  qAr.value = question.question?.ar || "";

  const qEn = el("input", "input quiz-q-en");
  qEn.type = "text";
  qEn.value = question.question?.en || "";

  const optAr = el("textarea", "input quiz-opt-ar");
  optAr.rows = 4;
  optAr.value = (question.options?.ar || []).join("\n");

  const optEn = el("textarea", "input quiz-opt-en");
  optEn.rows = 4;
  optEn.value = (question.options?.en || []).join("\n");

  const answer = el("input", "input quiz-answer");
  answer.type = "number";
  answer.min = "0";
  answer.max = String(OPTIONS_MAX - 1);
  answer.step = "1";
  answer.value = question.answerIndex === undefined || question.answerIndex === null
    ? "" : String(question.answerIndex);

  const remove = el("button", "btn btn-ghost", t("admin.form.remove"));
  remove.type = "button";
  remove.addEventListener("click", () => card.remove());

  card.append(
    wrapLabel(qText("ar"), qAr),
    wrapLabel(qText("en"), qEn),
    wrapLabel(qOpts("ar"), optAr),
    wrapLabel(qOpts("en"), optEn),
    wrapLabel(t("admin.form.answerIndex"), answer),
    remove
  );
  els.quizRows.appendChild(card);
}

// ---------- تحويل بين النموذج وقاعدة البيانات ----------

// نموذج فارغ بنفس شكل صف قاعدة البيانات
function emptyModel() {
  const sections = {};
  for (const key of SECTION_FIELDS) sections[key] = { ar: "", en: "" };
  sections.usedIn = { ar: [], en: [] };
  sections.sources = [];
  return {
    id: "",
    category: "",
    short_name: "",
    published: false,
    name: { ar: "", en: "" },
    sections,
    code_examples: [],
    quiz: [],
  };
}

// "العنوان | الرابط" إلى كائن مصدر
function parseSourceLine(line) {
  const index = line.indexOf("|");
  if (index === -1) return { title: line.trim(), url: "" };
  return { title: line.slice(0, index).trim(), url: line.slice(index + 1).trim() };
}

// يقرأ القيم من النموذج ويعيدها بشكل صف قاعدة البيانات
function readForm() {
  const f = els.form.elements;
  const text = (name) => (f.namedItem(name)?.value ?? "").trim();
  const lines = (value) => value.split("\n").map((s) => s.trim()).filter(Boolean);

  const sections = {};
  for (const key of SECTION_FIELDS) {
    sections[key] = { ar: text(`${key}.ar`), en: text(`${key}.en`) };
  }
  sections.usedIn = { ar: lines(text("usedIn.ar")), en: lines(text("usedIn.en")) };
  sections.sources = lines(text("sources")).map(parseSourceLine);

  return {
    id: text("id"),
    category: text("category"),
    short_name: text("shortName"),
    published: Boolean(f.namedItem("published")?.checked),
    name: { ar: text("name.ar"), en: text("name.en") },
    sections,
    // الأمثلة الفارغة (بلا كود) تُتجاهل بدل إظهار خطأ
    code_examples: Array.from(els.codeRows.children)
      .map((row) => ({
        title: row.querySelector(".code-title").value.trim(),
        code: row.querySelector(".code-body").value,
      }))
      .filter((example) => example.code.trim()),
    quiz: Array.from(els.quizRows.children).map((row) => {
      const raw = row.querySelector(".quiz-answer").value.trim();
      return {
        question: {
          ar: row.querySelector(".quiz-q-ar").value.trim(),
          en: row.querySelector(".quiz-q-en").value.trim(),
        },
        options: {
          ar: lines(row.querySelector(".quiz-opt-ar").value),
          en: lines(row.querySelector(".quiz-opt-en").value),
        },
        answerIndex: raw === "" ? NaN : Number(raw),
      };
    }),
  };
}

// يملأ النموذج من نموذج أو صف من قاعدة البيانات
function fillForm(model) {
  const f = els.form.elements;
  const set = (name, value) => {
    const control = f.namedItem(name);
    if (control) control.value = value;
  };

  set("id", model.id ?? "");
  set("category", model.category ?? "");
  set("shortName", model.short_name ?? "");
  const published = f.namedItem("published");
  if (published) published.checked = Boolean(model.published);

  set("name.ar", model.name?.ar ?? "");
  set("name.en", model.name?.en ?? "");

  for (const key of SECTION_FIELDS) {
    set(`${key}.ar`, model.sections?.[key]?.ar ?? "");
    set(`${key}.en`, model.sections?.[key]?.en ?? "");
  }
  set("usedIn.ar", (model.sections?.usedIn?.ar ?? []).join("\n"));
  set("usedIn.en", (model.sections?.usedIn?.en ?? []).join("\n"));
  set("sources", (model.sections?.sources ?? []).map((s) => `${s.title} | ${s.url}`).join("\n"));

  els.codeRows.replaceChildren();
  for (const example of model.code_examples ?? []) addCodeRow(example);

  els.quizRows.replaceChildren();
  for (const question of model.quiz ?? []) addQuizRow(question);
}

// معرّف المصطلح لا يُعدَّل بعد إنشائه
function applyEditMode() {
  const id = els.form.elements.namedItem("id");
  if (id) id.readOnly = Boolean(editingId);
}

// ---------- التحقق من المدخلات ----------

function validate(model) {
  const errors = new Set();
  const add = (message) => errors.add(message);

  if (!ID_PATTERN.test(model.id)) add(t("admin.err.id"));
  if (!model.category || model.category.length > LIMITS.category) add(t("admin.err.category"));
  if (
    !model.name.ar || !model.name.en ||
    model.name.ar.length > LIMITS.name || model.name.en.length > LIMITS.name
  ) {
    add(t("admin.err.name"));
  }
  if (model.short_name.length > LIMITS.shortName) {
    add(t("admin.err.length", t("admin.form.shortName")));
  }
  if (!model.sections.definition.ar || !model.sections.definition.en) {
    add(t("admin.err.definition"));
  }

  for (const key of SECTION_FIELDS) {
    const { ar, en } = model.sections[key];
    if (ar.length > LIMITS.section || en.length > LIMITS.section) {
      add(t("admin.err.length", t(`section.${key}`)));
    }
  }

  const usedIn = model.sections.usedIn;
  if ([...usedIn.ar, ...usedIn.en].some((item) => item.length > LIMITS.listItem)) {
    add(t("admin.err.length", t("section.usedIn")));
  }

  for (const source of model.sections.sources) {
    if (
      !source.title || source.title.length > LIMITS.sourceTitle ||
      !isSafeUrl(source.url) || source.url.length > LIMITS.sourceUrl
    ) {
      add(t("admin.err.source"));
    }
  }

  for (const example of model.code_examples) {
    if (example.title.length > LIMITS.codeTitle || example.code.length > LIMITS.code) {
      add(t("admin.err.length", t("term.codeExamples")));
    }
  }

  const quiz = model.quiz;
  if (quiz.length < QUIZ_MIN || quiz.length > QUIZ_MAX) add(t("admin.err.quizCount"));

  quiz.forEach((q, index) => {
    const n = index + 1;
    if (
      !q.question.ar || !q.question.en ||
      q.question.ar.length > LIMITS.quizText || q.question.en.length > LIMITS.quizText
    ) {
      add(t("admin.err.quizQuestion", n));
    }

    const { ar, en } = q.options;
    const validCount = ar.length >= OPTIONS_MIN && ar.length <= OPTIONS_MAX && ar.length === en.length;
    const validText = [...ar, ...en].every((option) => option.length > 0 && option.length <= LIMITS.option);
    if (!validCount || !validText) add(t("admin.err.quizOptions", n));

    if (!Number.isInteger(q.answerIndex) || q.answerIndex < 0 || q.answerIndex >= ar.length) {
      add(t("admin.err.quizAnswer", n));
    }
  });

  return [...errors];
}

function showErrors(messages) {
  els.formErrors.replaceChildren(...messages.map((message) => el("li", "", message)));
  els.formErrors.hidden = messages.length === 0;
}

// ---------- المعاينة ----------

function buildPreview(model) {
  const wrap = el("div", "preview-term");
  wrap.appendChild(el("h3", "", pickLang(model.name)));
  wrap.appendChild(el("p", "", model.category));

  for (const key of SECTION_FIELDS) {
    const text = pickLang(model.sections[key]);
    if (!text) continue;
    wrap.appendChild(el("h4", "", t(`section.${key}`)));
    wrap.appendChild(el("p", "", text));
  }

  if (model.sections.usedIn) {
    const list = pickLang(model.sections.usedIn);
    if (list.length) {
      wrap.appendChild(el("h4", "", t("section.usedIn")));
      const ul = el("ul");
      for (const item of list) ul.appendChild(el("li", "", item));
      wrap.appendChild(ul);
    }
  }

  if (model.code_examples.length) {
    wrap.appendChild(el("h4", "", t("term.codeExamples")));
    for (const example of model.code_examples) {
      wrap.appendChild(el("p", "", example.title));
      wrap.appendChild(el("pre", "", example.code));
    }
  }

  wrap.appendChild(el("p", "", t("admin.preview.quizCount", model.quiz.length)));
  return wrap;
}

function openPreview() {
  els.previewContent.replaceChildren(buildPreview(readForm()));
  els.previewDialog.showModal();
}

// ---------- المحرر ----------

function openEditor(model, id) {
  editingId = id;
  els.editorTitle.textContent = id ? t("admin.form.titleEdit") : t("admin.form.titleNew");
  fillForm(model);
  applyEditMode();
  showErrors([]);
  els.editor.hidden = false;
  editorOpen = true;
  els.editor.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeEditor() {
  els.editor.hidden = true;
  editorOpen = false;
  editingId = null;
  showErrors([]);
}

function setBusy(busy) {
  els.saveBtn.disabled = busy;
  els.saveBtn.textContent = busy ? t("admin.form.saving") : t("admin.form.save");
}

// يحوّل النموذج إلى صف قاعدة البيانات
function toRow(model) {
  return {
    id: model.id,
    category: model.category,
    name: model.name,
    short_name: model.short_name || null,
    sections: model.sections,
    code_examples: model.code_examples,
    quiz: model.quiz,
    published: model.published,
    updated_at: todayIso(),
  };
}

async function saveTerm(event) {
  event.preventDefault();
  const model = readForm();
  const errors = validate(model);
  showErrors(errors);
  if (errors.length) return;

  setBusy(true);
  const request = editingId
    ? supabase.from("terms").update(toRow(model)).eq("id", editingId)
    : supabase.from("terms").insert(toRow(model));
  const { error } = await request;
  setBusy(false);

  if (error) {
    console.error("تعذّر حفظ المصطلح:", error);
    // الرمز 23505 يعني أن المعرّف مكرر
    showErrors([error.code === "23505" ? t("admin.err.duplicate") : t("admin.err.save")]);
    return;
  }

  showToast(t("admin.toast.saved"));
  closeEditor();
  await loadTerms();
}

// ---------- قائمة المصطلحات ----------

function actionButton(label, onClick) {
  const button = el("button", "btn btn-ghost", label);
  button.type = "button";
  button.addEventListener("click", onClick);
  return button;
}

function renderTermList() {
  els.tableBody.replaceChildren();
  for (const term of terms) {
    const row = el("tr");
    const name = pickLang(term.name);

    row.appendChild(el("td", "", name));
    row.appendChild(el("td", "", term.category));

    const statusCell = el("td");
    const badge = el(
      "span",
      term.published ? "badge badge--published" : "badge",
      t(term.published ? "admin.status.published" : "admin.status.hidden")
    );
    statusCell.appendChild(badge);
    row.appendChild(statusCell);

    const actions = el("td");
    const group = el("div", "actions");
    group.append(
      actionButton(t("admin.action.edit"), () => openEditor(term, term.id)),
      actionButton(
        t(term.published ? "admin.action.hide" : "admin.action.publish"),
        () => togglePublished(term)
      ),
      actionButton(t("admin.action.delete"), () => askDelete(term))
    );
    actions.appendChild(group);
    row.appendChild(actions);

    els.tableBody.appendChild(row);
  }
}

async function loadTerms() {
  setListStatus("loading", "admin.loading");

  const { data, error } = await supabase
    .from("terms")
    .select("*")
    .order("updated_at", { ascending: false });

  if (error) {
    console.error("تعذّر تحميل المصطلحات:", error);
    terms = [];
    renderTermList();
    setListStatus("error", "admin.loadError");
    return;
  }

  terms = data ?? [];
  renderTermList();
  setListStatus(terms.length === 0 ? "empty" : null, "admin.list.empty");
}

async function togglePublished(term) {
  const { error } = await supabase
    .from("terms")
    .update({ published: !term.published, updated_at: todayIso() })
    .eq("id", term.id);

  if (error) {
    console.error("تعذّر تغيير حالة النشر:", error);
    showToast(t("admin.toast.error"), "error");
    return;
  }
  showToast(t("admin.toast.updated"));
  await loadTerms();
}

// ---------- الحذف مع التأكيد ----------

function askDelete(term) {
  pendingDelete = term;
  els.confirmText.textContent = t("admin.confirm.text", pickLang(term.name));
  els.confirmDialog.showModal();
}

async function confirmDelete() {
  if (!pendingDelete) return;
  const { id } = pendingDelete;
  const { error } = await supabase.from("terms").delete().eq("id", id);

  els.confirmDialog.close();
  pendingDelete = null;

  if (error) {
    console.error("تعذّر حذف المصطلح:", error);
    showToast(t("admin.toast.error"), "error");
    return;
  }
  if (editingId === id) closeEditor();
  showToast(t("admin.toast.deleted"));
  await loadTerms();
}

// ---------- تسجيل الدخول والخروج ----------

function showLogin() {
  els.loginSection.hidden = false;
  els.dashboard.hidden = true;
}

async function showDashboard() {
  els.loginSection.hidden = true;
  els.dashboard.hidden = false;
  await loadTerms();
}

async function handleLogin(event) {
  event.preventDefault();
  els.loginError.hidden = true;
  els.loginSubmit.disabled = true;

  const { error } = await supabase.auth.signInWithPassword({
    email: els.loginEmail.value.trim(),
    password: els.loginPassword.value,
  });

  els.loginSubmit.disabled = false;
  els.loginPassword.value = "";

  if (error) {
    // لا نعرض تفاصيل الخطأ الفنية، لتفادي تسريب معلومات عن الحسابات
    els.loginError.hidden = false;
    return;
  }
  await showDashboard();
}

async function handleLogout() {
  await supabase.auth.signOut();
  terms = [];
  closeEditor();
  showLogin();
}

// ---------- تبديل اللغة ----------

// عند تبديل اللغة نعيد بناء الحقول بالتسميات الجديدة مع الحفاظ على ما أُدخل
function handleLangChange() {
  const model = readForm();
  buildFormFields();
  fillForm(model);
  applyEditMode();
  els.editorTitle.textContent = editingId ? t("admin.form.titleEdit") : t("admin.form.titleNew");
  renderTermList();
  renderListStatus();
}

// ---------- الأحداث والتشغيل ----------

els.loginForm.addEventListener("submit", handleLogin);
els.logoutBtn.addEventListener("click", handleLogout);
els.newBtn.addEventListener("click", () => openEditor(emptyModel(), null));
els.addCodeBtn.addEventListener("click", () => addCodeRow());
els.addQuizBtn.addEventListener("click", () => addQuizRow());
els.form.addEventListener("submit", saveTerm);
els.previewBtn.addEventListener("click", openPreview);
els.previewClose.addEventListener("click", () => els.previewDialog.close());
els.cancelBtn.addEventListener("click", closeEditor);
els.confirmYes.addEventListener("click", confirmDelete);
els.confirmNo.addEventListener("click", () => {
  pendingDelete = null;
  els.confirmDialog.close();
});

onLangChange(handleLangChange);
initLanguageToggle(els.langToggle);

async function init() {
  buildFormFields();
  fillForm(emptyModel());

  const { data } = await supabase.auth.getSession();
  if (data?.session) {
    await showDashboard();
  } else {
    showLogin();
  }
}

init();
