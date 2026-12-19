-- ==========================================================================
-- قواعد الأمان (المرحلة 8)
-- شغّل هذا الملف بعد data/schema.sql، من Supabase Dashboard ← SQL Editor
-- ==========================================================================

-- 1) جدول المشرفين: يحتوي معرّفات المستخدمين الذين يملكون صلاحية الإدارة
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

-- لا توجد أي سياسة على هذا الجدول، فلا يستطيع أي مستخدم قراءته أو تعديله من الواجهة.
alter table public.admins enable row level security;

-- 2) دالة تتحقق هل المستخدم الحالي مشرف
-- security definer: تقرأ جدول admins بصلاحيات مالك الدالة، فلا تتأثر بقيود الجدول.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins where user_id = (select auth.uid())
  );
$$;

-- لا يحق لغير المسجلين تنفيذ الدالة
revoke execute on function public.is_admin() from public;
revoke execute on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

-- 3) حدود الطول والبنية على مستوى قاعدة البيانات، مطابقة للتحقق في الواجهة
alter table public.terms drop constraint if exists terms_category_length;
alter table public.terms add constraint terms_category_length
  check (char_length(category) between 1 and 40);

alter table public.terms drop constraint if exists terms_short_name_length;
alter table public.terms add constraint terms_short_name_length
  check (short_name is null or char_length(short_name) <= 40);

alter table public.terms drop constraint if exists terms_name_length;
alter table public.terms add constraint terms_name_length
  check (char_length(name->>'ar') <= 100 and char_length(name->>'en') <= 100);

alter table public.terms drop constraint if exists terms_quiz_count;
alter table public.terms add constraint terms_quiz_count
  check (jsonb_array_length(quiz) between 3 and 5);

-- 4) سياسات جدول المصطلحات
-- ملاحظة: سياسة القراءة للزوار (المنشور فقط) موجودة في schema.sql ولا تتغير.
-- لا توجد أي سياسة إضافة أو تعديل أو حذف لغير المشرفين، فيُرفض أي طلب منهم افتراضياً.

-- المشرف يرى كل المصطلحات، منشورة ومخفية
drop policy if exists "admins can read all terms" on public.terms;
create policy "admins can read all terms"
  on public.terms
  for select
  to authenticated
  using ((select public.is_admin()));

-- المشرف يضيف مصطلحات
drop policy if exists "admins can insert terms" on public.terms;
create policy "admins can insert terms"
  on public.terms
  for insert
  to authenticated
  with check ((select public.is_admin()));

-- المشرف يعدّل المصطلحات، والتعديل مسموح فقط إن بقي المستخدم مشرفاً
drop policy if exists "admins can update terms" on public.terms;
create policy "admins can update terms"
  on public.terms
  for update
  to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

-- المشرف يحذف المصطلحات
drop policy if exists "admins can delete terms" on public.terms;
create policy "admins can delete terms"
  on public.terms
  for delete
  to authenticated
  using ((select public.is_admin()));

-- ==========================================================================
-- إضافة مشرف: شغّل هذا الأمر بعد إنشاء الحساب من Authentication ← Users
-- استبدل البريد ببريد المشرف الفعلي:
--
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'admin@example.com';
-- ==========================================================================
