-- Dos recordatorios configurables antes del evento (10 y 2 días por defecto).
--
-- Una fila por "casilla" (1 y 2). Se EDITAN, no se crean ni se borran: por eso
-- no hay policy de insert/delete. Los textos de fábrica son un punto de partida
-- neutro; la organización los reescribe en /admin/recordatorios.
-- Los envía el cron diario (`runScheduledEmails`) con la service role key, y el
-- registro de "ya se mandó" es `scheduled_email_log` (kind event_reminder_1/2).
create table public.event_reminders (
  slot smallint primary key check (slot in (1, 2)),
  enabled boolean not null default true,
  days_before smallint not null check (days_before between 1 and 90),
  subject text not null check (length(subject) between 1 and 200),
  body text not null check (length(body) between 1 and 4000),
  subject_en text check (subject_en is null or length(subject_en) <= 200),
  body_en text check (body_en is null or length(body_en) <= 4000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

alter table public.event_reminders enable row level security;

create policy event_reminders_admin_select on public.event_reminders
  for select to authenticated using ((select private.is_admin()));
create policy event_reminders_admin_update on public.event_reminders
  for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- Revoke a nivel tabla y grant por columna (un revoke por columna no hace nada
-- si el rol tiene UPDATE a nivel tabla).
revoke all on public.event_reminders from anon;
revoke insert, delete, update on public.event_reminders from authenticated;
grant update (enabled, days_before, subject, body, subject_en, body_en, updated_at, updated_by)
  on public.event_reminders to authenticated;

insert into public.event_reminders (slot, days_before, subject, body, subject_en, body_en) values
  (1, 10, 'Faltan {dias} días para {viaje}',
   E'Hola {nombre},\n\nTe escribimos para recordarte que **{viaje}** ({fechas}) está cada vez más cerca: faltan {dias} días.\n\nSi tienes alguna duda o algo cambió de tu lado, responde este correo.',
   '{dias} days until {viaje}',
   E'Hi {nombre},\n\nA quick reminder that **{viaje}** ({fechas}) is getting closer: {dias} days to go.\n\nIf you have any questions or something has changed on your side, just reply to this email.'),
  (2, 2, 'Ya casi: {viaje} es en {dias} días',
   E'Hola {nombre},\n\n**{viaje}** ({fechas}) es en {dias} días.\n\nSi necesitas algo antes de llegar, responde este correo.',
   'Almost there: {viaje} is in {dias} days',
   E'Hi {nombre},\n\n**{viaje}** ({fechas}) is in {dias} days.\n\nIf you need anything before you arrive, just reply to this email.');
