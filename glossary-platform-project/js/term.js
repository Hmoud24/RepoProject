// صفحة تفاصيل المصطلح: الأقسام الإحدى عشر، وأمثلة الكود القابلة للنسخ، والاختبار القصير
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";
import { t, getLang, onLangChange, initLanguageToggle } from "./i18n.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ترتيب الأقسام كما في الخطة (القسم 2.1)، مع مفتاح الترجمة لكل عنوان
const SECTION_ORDER = [
  { key: "definition" },
  { key: "purpose" },
  { key: "problem" },
  { key: "function" },
  { key: "usedIn", list: true },
  { key: "benefits" },
  { key: "howToUse", codeAfter: true },
  { key: "alternatives" },
  { key: "pricing" },
  { key: "opinion" },
  { key: "sources", sources: true },
];

const els = {
  status: document.getElementById("status-message"),
  content: document.getElementById("term-content"),
  category: document.getElementById("term-category"),
  name: document.getElementById("term-name"),
  short: document.getElementById("term-short"),
  sections: document.getElementById("term-sections"),
  toast: document.getElementById("toast"),
  langToggle: document.getElementById("lang-toggle"),
};

// المصطلح المحمَّل كما ورد من قاعدة البيانات (ثنائي اللغة)
let currentTerm = null;
// حالة الصفحة عند عدم وجود مصطلح للعرض: مفتاح الرسالة ونوعها
let pageState = { kind: "loading", messageKey: "status.termLoading" };
let toastTimer = null;

// ---------- مساعدات ----------

// يُرجع النص باللغة الحالية، مع الرجوع للغة الأخرى إن لم تتوفر
function pickText(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  const lang = getLang();
  const other = lang === "ar" ? "en" : "ar";
  return value[lang] || value[other] || "";
}

// يُرجع قائمة نصوص باللغة الحالية (لحقول مثل usedIn أو options)
function pickList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  const lang = getLang();
  const other = lang === "ar" ? "en" : "ar";
  return value[lang] || value[other] || [];
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// يقبل روابط http و https فقط، لمنع روابط مثل javascript:
function isSafeUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function showToast(message, type = "success") {
  els.toast.textContent = message;
  els.toast.className = `toast toast--${type} is-visible`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("is-visible"), 2500);
}

// يعرض رسالة الحالة (تحميل أو خطأ) أو يخفيها
function renderStatus(kind, messageKey) {
  els.status.replaceChildren();
  if (!kind) {
    els.status.hidden = true;
    return;
  }
  els.status.hidden = false;
  if (kind === "loading") {
    const spinner = el("div", "spinner");
    spinner.setAttribute("aria-hidden", "true");
    els.status.appendChild(spinner);
  }
  els.status.appendChild(el("p", "", t(messageKey)));
}

// ---------- أمثلة الكود مع زر النسخ ----------

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(t("toast.copied"));
  } catch (err) {
    console.error("تعذّر النسخ:", err);
    showToast(t("toast.copyFailed"), "error");
  }
}

function buildCodeExamples(examples) {
  const wrapper = document.createDocumentFragment();
  for (const example of examples) {
    const title = pickText(example.title);
    if (title) wrapper.appendChild(el("p", "code-title", title));

    const block = el("div", "code-block");
    const pre = el("pre");
    pre.appendChild(el("code", "", example.code || ""));

    const button = el("button", "btn btn-ghost", t("term.copy"));
    button.type = "button";
    button.setAttribute("aria-label", t("term.copyAria", title || t("term.codeFallback")));
    button.addEventListener("click", () => copyText(example.code || ""));

    block.append(pre, button);
    wrapper.appendChild(block);
  }
  return wrapper;
}

// ---------- الأقسام ----------

function buildSection(config, sections) {
  const value = sections[config.key];
  const isEmpty = config.list ? pickList(value).length === 0
    : config.sources ? !Array.isArray(value) || value.length === 0
    : !pickText(value);
  if (isEmpty) return null;

  const box = el("section", "term-section");
  box.appendChild(el("h2", "", t(`section.${config.key}`)));

  if (config.list) {
    const list = el("ul", "prose-list");
    for (const item of pickList(value)) list.appendChild(el("li", "", item));
    box.appendChild(list);
  } else if (config.sources) {
    const list = el("ol", "sources-list");
    for (const source of value) {
      const item = el("li");
      if (isSafeUrl(source.url)) {
        const link = el("a", "", source.title || source.url);
        link.href = source.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        item.appendChild(link);
      } else {
        item.textContent = source.title || "";
      }
      list.appendChild(item);
    }
    box.appendChild(list);
  } else {
    box.appendChild(el("p", "prose", pickText(value)));
  }
  return box;
}

function buildSections(term) {
  const fragment = document.createDocumentFragment();
  const sections = term.sections || {};

  for (const config of SECTION_ORDER) {
    const box = buildSection(config, sections);
    if (box) fragment.appendChild(box);

    // أمثلة الكود تأتي بعد قسم "طريقة الاستخدام" مباشرة
    if (config.codeAfter && term.code_examples?.length) {
      const codeBox = el("section", "term-section");
      codeBox.appendChild(el("h2", "", t("term.codeExamples")));
      codeBox.appendChild(buildCodeExamples(term.code_examples));
      fragment.appendChild(codeBox);
    }
  }
  return fragment;
}

// ---------- الاختبار القصير ----------

function buildQuiz(quiz) {
  const box = el("section", "term-section");
  box.appendChild(el("h2", "", t("term.quizTitle")));

  const form = el("form", "quiz-form");
  const questions = [];

  quiz.forEach((item, qIndex) => {
    const fieldset = el("fieldset", "quiz-question");
    fieldset.appendChild(el("legend", "", pickText(item.question)));

    const options = pickList(item.options);
    const name = `quiz-${qIndex}`;
    options.forEach((text, oIndex) => {
      const label = el("label", "quiz-option");
      const input = el("input");
      input.type = "radio";
      input.name = name;
      input.value = String(oIndex);
      label.append(input, el("span", "", text));
      fieldset.appendChild(label);
    });

    const feedback = el("p", "quiz-feedback");
    feedback.setAttribute("aria-live", "polite");
    fieldset.appendChild(feedback);

    form.appendChild(fieldset);
    questions.push({ item, options, fieldset, feedback, name });
  });

  const actions = el("div", "quiz-actions");
  const submit = el("button", "btn btn-primary", t("term.check"));
  submit.type = "submit";
  const score = el("p", "quiz-score");
  score.setAttribute("role", "status");
  const reset = el("button", "btn btn-ghost", t("term.reset"));
  reset.type = "button";
  reset.hidden = true;
  actions.append(submit, score, reset);
  form.appendChild(actions);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    let correct = 0;

    for (const q of questions) {
      const checked = form.querySelector(`input[name="${q.name}"]:checked`);
      const answerIndex = q.item.answerIndex;
      const correctText = q.options[answerIndex] ?? "";
      q.fieldset.classList.remove("is-correct", "is-wrong");

      if (!checked) {
        q.feedback.textContent = t("term.unanswered", correctText);
        q.fieldset.classList.add("is-wrong");
      } else if (Number(checked.value) === answerIndex) {
        q.feedback.textContent = t("term.correct");
        q.fieldset.classList.add("is-correct");
        correct++;
      } else {
        q.feedback.textContent = t("term.wrong", correctText);
        q.fieldset.classList.add("is-wrong");
      }
      form.querySelectorAll(`input[name="${q.name}"]`).forEach((input) => {
        input.disabled = true;
      });
    }

    score.textContent = t("term.score", correct, questions.length);
    submit.hidden = true;
    reset.hidden = false;
  });

  reset.addEventListener("click", () => {
    for (const q of questions) {
      q.fieldset.classList.remove("is-correct", "is-wrong");
      q.feedback.textContent = "";
      q.fieldset.querySelectorAll("input").forEach((input) => {
        input.checked = false;
        input.disabled = false;
      });
    }
    score.textContent = "";
    submit.hidden = false;
    reset.hidden = true;
  });

  box.appendChild(form);
  return box;
}

// ---------- التحميل والعرض ----------

async function loadTerm() {
  const id = new URLSearchParams(window.location.search).get("id");
  if (!id) {
    pageState = { kind: "error", messageKey: "status.termMissingId" };
    render();
    return;
  }

  pageState = { kind: "loading", messageKey: "status.termLoading" };
  render();

  const { data, error } = await supabase
    .from("terms")
    .select("*")
    .eq("id", id)
    .eq("published", true)
    .maybeSingle();

  if (error) {
    console.error("تعذّر تحميل المصطلح:", error);
    pageState = { kind: "error", messageKey: "status.termLoadError" };
    render();
    showToast(t("toast.loadError"), "error");
    return;
  }
  if (!data) {
    pageState = { kind: "error", messageKey: "status.termNotFound" };
    render();
    return;
  }

  currentTerm = data;
  render();
}

// يعيد رسم الصفحة حسب الحالة واللغة الحالية
function render() {
  if (!currentTerm) {
    els.content.hidden = true;
    renderStatus(pageState.kind, pageState.messageKey);
    return;
  }
  renderTerm(currentTerm);
}

function renderTerm(term) {
  const name = pickText(term.name);
  document.title = `${name} | ${t("site.title")}`;
  els.category.textContent = term.category;
  els.name.textContent = name;
  els.short.textContent = term.short_name || "";

  const fragment = buildSections(term);
  if (term.quiz?.length) {
    fragment.appendChild(buildQuiz(term.quiz));
  }
  els.sections.replaceChildren(fragment);

  renderStatus(null);
  els.content.hidden = false;
}

// عند تبديل اللغة نعيد بناء المحتوى؛ إجابات الاختبار تُمسح بذلك
onLangChange(render);
initLanguageToggle(els.langToggle);

loadTerm();
