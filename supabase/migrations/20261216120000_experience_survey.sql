-- Encuesta de experiencia, el correo [9] del embudo (docs/COMUNICACIONES.md).
--
-- La organización la mandó el 16/12 (docs/entregas/2026-12-16-encuesta/) y dice
-- en su encabezado que es ANÓNIMA. Por eso son dos tablas que no se tocan:
--
-- * `survey_invites`: una invitación por solicitud, con el token que viaja en
--   el link del correo. Sabe a quién se le mandó y si ya respondió.
-- * `survey_responses`: las respuestas. Guardan el viaje (para leerlas por
--   experiencia) y NADA de la persona: ni usuario, ni solicitud, ni token.
--
-- El puente entre las dos es `submit_survey(token, ...)`, `security definer`:
-- marca la invitación como usada e inserta la respuesta, en una transacción, sin
-- dejar rastro de cuál invitación produjo cuál fila. Nadie más escribe en ellas:
-- ni anon ni authenticated tienen INSERT/UPDATE directo. El token es lo que
-- evita que el formulario sea un buzón abierto (una respuesta por invitación).

create table public.survey_invites (
  application_id uuid primary key references public.applications (id) on delete cascade,
  trip_id uuid not null references public.trips (id) on delete cascade,
  token text not null unique check (length(token) >= 20),
  locale text not null default 'es' check (locale in ('es', 'en')),
  created_at timestamptz not null default now(),
  used_at timestamptz
);

alter table public.survey_invites enable row level security;
-- Sin policies: la escribe el cron (service role) y la lee `submit_survey`.
revoke all on public.survey_invites from anon, authenticated;

create table public.survey_responses (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips (id) on delete set null,
  locale text not null default 'es' check (locale in ('es', 'en')),
  -- 1. ¿Es tu primera ceremonia con Cosmic Eagle?
  first_time boolean not null,
  -- 2. Satisfacción general, 5 = muy satisfecho.
  satisfaction smallint not null check (satisfaction between 1 and 5),
  -- 3. Avance en las intenciones. NULL = "No tenía intenciones específicas".
  intentions smallint check (intentions between 1 and 5),
  -- 4. Seguro, cuidado y acompañado.
  safety smallint not null check (safety between 1 and 5),
  -- 5. ¿Lo recomendarías?
  recommend boolean not null,
  -- 6. Aspectos a mejorar (claves de src/lib/survey.ts). Vacío = "Ninguno".
  improvements text[] not null default '{}' check (
    improvements <@ array[
      'lugar', 'sala', 'ambientacion', 'musica', 'alimentacion', 'preparacion',
      'explicaciones', 'logistica', 'seguridad', 'privacidad', 'vinculo_guia',
      'atencion_guia', 'equipo', 'integracion', 'otro'
    ]::text[]
  ),
  -- 7. Comentario libre, opcional.
  comment text check (comment is null or length(comment) <= 4000),
  created_at timestamptz not null default now()
);

create index survey_responses_trip_idx on public.survey_responses (trip_id, created_at desc);

alter table public.survey_responses enable row level security;

create policy survey_responses_admin_select on public.survey_responses
  for select to authenticated using ((select private.is_admin()));

revoke all on public.survey_responses from anon, authenticated;
grant select on public.survey_responses to authenticated;

-- Qué ve la página de la encuesta antes de responder: el nombre del viaje y si
-- la invitación ya se usó. Un token que no existe no devuelve filas (404).
create or replace function public.survey_invite(p_token text)
returns table (trip_title text, trip_title_en text, locale text, answered boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select t.title, t.title_en, i.locale, i.used_at is not null
  from public.survey_invites i
  join public.trips t on t.id = i.trip_id
  where i.token = p_token;
$$;

-- Devuelve 'ok', 'used' o 'invalid'. La validación de rangos la hacen los
-- CHECK de la tabla: un valor fuera de rango aborta la transacción entera y la
-- invitación no queda gastada.
create or replace function public.submit_survey(
  p_token text,
  p_first_time boolean,
  p_satisfaction smallint,
  p_intentions smallint,
  p_safety smallint,
  p_recommend boolean,
  p_improvements text[],
  p_comment text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_invite public.survey_invites;
begin
  select * into v_invite
  from public.survey_invites
  where token = p_token
  for update;

  if not found then
    return 'invalid';
  end if;
  if v_invite.used_at is not null then
    return 'used';
  end if;

  update public.survey_invites set used_at = now() where application_id = v_invite.application_id;

  insert into public.survey_responses (
    trip_id, locale, first_time, satisfaction, intentions, safety, recommend,
    improvements, comment
  ) values (
    v_invite.trip_id, v_invite.locale, p_first_time, p_satisfaction, p_intentions,
    p_safety, p_recommend, coalesce(p_improvements, '{}'),
    nullif(btrim(p_comment), '')
  );

  return 'ok';
end;
$$;

revoke all on function public.survey_invite(text) from public;
revoke all on function public.submit_survey(text, boolean, smallint, smallint, smallint, boolean, text[], text) from public;
grant execute on function public.survey_invite(text) to anon, authenticated;
grant execute on function public.submit_survey(text, boolean, smallint, smallint, smallint, boolean, text[], text) to anon, authenticated;
