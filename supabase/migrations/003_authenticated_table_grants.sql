grant usage on schema public to authenticated;

grant select, insert, update, delete on table
  public.profiles,
  public.quizzes,
  public.quiz_questions,
  public.quiz_options,
  public.quiz_versions,
  public.quiz_sessions,
  public.quiz_answers,
  public.quiz_integrations,
  public.quiz_history
to authenticated;
