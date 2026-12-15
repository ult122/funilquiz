create or replace function public.mcp_apply_quiz_design(
  p_quiz_id uuid,
  p_user_id uuid,
  p_title text,
  p_description text,
  p_theme_config jsonb,
  p_settings_config jsonb,
  p_questions jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  question jsonb;
  option_item jsonb;
  question_id uuid;
  question_position integer := 0;
  option_position integer;
begin
  update public.quizzes
  set title = p_title,
      description = p_description,
      theme_config = p_theme_config,
      settings_config = p_settings_config,
      updated_at = now()
  where id = p_quiz_id
    and user_id = p_user_id
    and status = 'draft';

  if not found then
    raise exception 'Quiz not found or is not a draft';
  end if;

  delete from public.quiz_questions where quiz_id = p_quiz_id;

  for question in select value from jsonb_array_elements(p_questions)
  loop
    question_id := (question ->> 'id')::uuid;
    insert into public.quiz_questions (
      id, quiz_id, position, type, title, description, required, media_url,
      validation_config, appearance_config, behavior_config
    ) values (
      question_id,
      p_quiz_id,
      question_position,
      question ->> 'type',
      question ->> 'title',
      nullif(question ->> 'description', ''),
      coalesce((question ->> 'required')::boolean, true),
      nullif(question ->> 'media_url', ''),
      coalesce(question -> 'validation_config', '{}'::jsonb),
      coalesce(question -> 'appearance_config', '{}'::jsonb),
      coalesce(question -> 'behavior_config', '{}'::jsonb)
    );

    option_position := 0;
    for option_item in select value from jsonb_array_elements(coalesce(question -> 'options', '[]'::jsonb))
    loop
      insert into public.quiz_options (
        question_id, position, label, value, image_url, score
      ) values (
        question_id,
        option_position,
        option_item ->> 'label',
        coalesce(nullif(option_item ->> 'value', ''), option_item ->> 'label'),
        nullif(option_item ->> 'image_url', ''),
        coalesce((option_item ->> 'score')::integer, 0)
      );
      option_position := option_position + 1;
    end loop;

    question_position := question_position + 1;
  end loop;
end;
$$;

revoke all on function public.mcp_apply_quiz_design(uuid, uuid, text, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.mcp_apply_quiz_design(uuid, uuid, text, text, jsonb, jsonb, jsonb) to service_role;
