-- Quiz creation is performed by authenticated users through the server API.
-- Keep inserts limited to the account that owns the new quiz.
drop policy if exists "quizzes_insert_own" on public.quizzes;
create policy "quizzes_insert_own" on public.quizzes
  for insert to authenticated
  with check (auth.uid() = user_id);
