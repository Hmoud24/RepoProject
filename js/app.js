// منطق الصفحة العامة: تحميل المصطلحات المنشورة، وعرضها كبطاقات، والبحث، والفلترة
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";
import { t, getLang, onLangChange, initLanguageToggle } from "./i18n.js";

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const els = {
  search: document.getElementById("search-input"),
  category: document.getElementById("category-filter"),
  grid: document.getElementById("term-grid"),
  status: document.getElementById("status-message"),
  toast: document.getElementById("toast"),
  langToggle: document.getElementById("lang-toggle"),
};

// البيانات الخام كما وردت من قاعدة البيانات (ثنائية اللغة)
let rawTerms = [];
// حالة التحميل: "loading" أو "error" أو "ready"
let loadState = "loading";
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

// يجمع كل النصوص (بكل اللغات) لتسهيل البحث بأي كلمة من الشرح
function flattenText(value) {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(flattenText).join(" ");
  if (typeof value === "object") return Object.values(value).map(flattenText).join(" ");
  return "";
}

function truncate(text, max = 140) {
  return text.length > max ? text.slice(0, max).trimEnd() + "…" : text;
}

function showToast(message, type = "success") {
  // نستخدم textContent دائماً لمنع أي حقن HTML
  els.toast.textContent = message;
  els.toast.className = `toast toast--${type} is-visible`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove("is-visible"), 3000);
}

// يعرض رسالة الحالة (تحميل، خطأ، لا توجد نتائج) أو يخفيها
function renderStatus(kind, messageKey) {
  els.status.replaceChildren();
  if (!kind) {
    els.status.hidden = true;
    return;
  }
  els.status.hidden = false;
  if (kind === "loading") {
    const spinner = document.createElement("div");
    spinner.className = "spinner";
    spinner.setAttribute("aria-hidden", "true");
    els.status.appendChild(spinner);
  }
  const text = document.createElement("p");
  text.textContent = t(messageKey);
  els.status.appendChild(text);
}

// ---------- تحميل البيانات ----------

async function loadTerms() {
  loadState = "loading";
  render();

  const { data, error } = await supabase
    .from("terms")
    .select("id, category, name, short_name, sections")
    .eq("published", true);

  if (error) {
    console.error("تعذّر تحميل المصطلحات:", error);
    loadState = "error";
    render();
    showToast(t("toast.loadError"), "error");
    return;
  }

  // نجهّز نص البحث مرة واحدة لكل مصطلح، وهو مستقل عن اللغة المعروضة
  rawTerms = (data || []).map((term) => ({
    ...term,
    searchText: [flattenText(term.name), term.short_name, flattenText(term.sections)]
      .join(" ")
      .toLowerCase(),
  }));

  loadState = "ready";
  populateCategories();
  render();
}

// ---------- الفلترة والعرض ----------

// يملأ قائمة التصنيفات مرة واحدة بعد التحميل
function populateCategories() {
  const categories = [...new Set(rawTerms.map((term) => term.category))].sort();
  for (const category of categories) {
    const option = document.createElement("option");
    option.value = category;
    option.textContent = category;
    els.category.appendChild(option);
  }
}

// يُرجع المصطلحات المطابقة للبحث والتصنيف، مرتبة حسب الاسم في اللغة الحالية
function getFilteredTerms() {
  const query = els.search.value.trim().toLowerCase();
  const category = els.category.value;

  return rawTerms
    .filter((term) => {
      const matchesCategory = category === "all" || term.category === category;
      const matchesQuery = !query || term.searchText.includes(query);
      return matchesCategory && matchesQuery;
    })
    .map((term) => ({
      ...term,
      displayName: pickText(term.name),
      summary: truncate(pickText(term.sections?.definition)),
    }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, getLang()));
}

// index يحدد تأخير ظهور البطاقة في التأثير المتتابع
function createCard(term, index = 0) {
  const item = document.createElement("li");
  // المتغير --i يُقرأ في CSS لحساب تأخير الحركة
  item.style.setProperty("--i", String(index));

  const link = document.createElement("a");
  link.className = "card";
  link.href = `term.html?id=${encodeURIComponent(term.id)}`;
  // لون البطاقة يأتي من التصنيف عبر CSS
  link.dataset.category = term.category;

  // تتبع المؤشر لتوهج البطاقة (تأثير بصري فقط)
  link.addEventListener("pointermove", (event) => {
    const rect = link.getBoundingClientRect();
    link.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    link.style.setProperty("--my", `${event.clientY - rect.top}px`);
  });

  const category = document.createElement("span");
  category.className = "card-category";
  category.textContent = term.category;

  const title = document.createElement("h2");
  title.className = "card-title";
  title.textContent = term.displayName;

  const summary = document.createElement("p");
  summary.className = "card-summary";
  summary.textContent = term.summary;

  link.append(category, title, summary);
  item.appendChild(link);
  return item;
}

// يعيد رسم الصفحة كاملة حسب الحالة والبيانات واللغة الحالية
function render() {
  if (loadState === "loading") {
    els.grid.replaceChildren();
    renderStatus("loading", "status.loading");
    return;
  }
  if (loadState === "error") {
    els.grid.replaceChildren();
    renderStatus("error", "status.loadError");
    return;
  }

  const filtered = getFilteredTerms();
  els.grid.replaceChildren(...filtered.map(createCard));

  if (rawTerms.length === 0) {
    renderStatus("empty", "status.empty");
  } else if (filtered.length === 0) {
    renderStatus("empty", "status.noResults");
  } else {
    renderStatus(null);
  }
}

// ---------- الأحداث ----------

// تأخير قصير أثناء الكتابة لتقليل إعادة الرسم
let searchTimer = null;
els.search.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(render, 150);
});
els.category.addEventListener("change", render);

// عند تبديل اللغة نعيد رسم البطاقات والحالة بالنصوص الجديدة
onLangChange(render);
initLanguageToggle(els.langToggle);

loadTerms();
