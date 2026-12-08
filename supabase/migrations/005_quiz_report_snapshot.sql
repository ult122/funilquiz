-- Guarda o resultado calculado no momento da conclusão da sessão.
alter table public.quiz_sessions
  add column if not exists report_snapshot jsonb;
