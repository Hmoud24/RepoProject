-- ==========================================================================
-- مخطط قاعدة بيانات المصطلحات (Supabase / PostgreSQL)
-- شغّل هذا الملف مرة واحدة من: Supabase Dashboard ← SQL Editor ← New query
-- ==========================================================================

-- جدول المصطلحات
create table if not exists public.terms (
  id           text primary key,
  category     text not null,
  name         jsonb not null,               -- {"ar": "...", "en": "..."}
  short_name   text,
  sections     jsonb not null default '{}'::jsonb,
  code_examples jsonb not null default '[]'::jsonb,
  quiz         jsonb not null default '[]'::jsonb,
  published    boolean not null default false,
  updated_at   date not null default current_date,

  constraint terms_id_format check (id ~ '^[a-z0-9-]{1,60}$'),
  constraint terms_name_required check (name ? 'ar' and name ? 'en')
);

-- تفعيل حماية الصفوف (RLS): بدونها لن يُسمح بأي وصول من الواجهة
alter table public.terms enable row level security;

-- سياسة القراءة: أي زائر (مسجل أو غير مسجل) يرى المصطلحات المنشورة فقط
drop policy if exists "public can read published terms" on public.terms;
create policy "public can read published terms"
  on public.terms
  for select
  to anon, authenticated
  using (published = true);

-- ملاحظة: سياسات الإضافة والتعديل والحذف للمشرف فقط، ستُضاف في المرحلة 8 (قواعد الأمان).
-- حتى ذلك الحين، لا يستطيع أي مستخدم الكتابة إلى الجدول.
