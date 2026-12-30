-- Botón «Informar mi transferencia»: el postulante avisa que hizo la transferencia, tenga o no
-- el comprobante a mano. No toca el estado del pago: eso lo sigue marcando el
-- admin después de mirar el banco.
alter table public.applications add column transfer_notified_at timestamptz;

-- La función marca la hora y escribe el aviso del panel (el postulante no puede
-- hacer ninguna de las dos cosas). Devuelve false si no corresponde o si ya avisó
-- hace menos de 12 horas, para que un botón apretado diez veces no mande diez
-- correos; el saldo, días después, sí se puede volver a avisar.
create or replace function public.notify_transfer(p_application_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  app record;
  trip_title text;
begin
  update public.applications
  set transfer_notified_at = now()
  where id = p_application_id
    and user_id = (select auth.uid())
    and status = 'approved'::public.application_status
    and payment_status in ('pending'::public.payment_status, 'deposit_paid'::public.payment_status)
    and (transfer_notified_at is null or transfer_notified_at < now() - interval '12 hours')
  returning full_name, trip_id into app;

  if not found then
    return false;
  end if;

  select t.title into trip_title from public.trips t where t.id = app.trip_id;

  insert into public.admin_notifications (kind, title, body, href, trip_id, application_id)
  values (
    'payment_proof'::public.admin_notification_kind,
    app.full_name || ' avisa que transfirió por ' || coalesce(trip_title, 'un viaje'),
    'Revisa la cuenta del banco y registra el pago desde la solicitud.',
    '/admin/solicitudes/' || p_application_id,
    app.trip_id,
    p_application_id
  );

  return true;
end;
$$;

revoke execute on function public.notify_transfer(uuid) from public, anon;
grant execute on function public.notify_transfer(uuid) to authenticated;

create or replace view public.my_applications
with (security_invoker = false)
as
select
  a.id,
  a.trip_id,
  a.status,
  a.payment_status,
  a.previous_ceremonies = 0 as is_first_time,
  exists (select 1 from public.health_form_first_time h where h.application_id = a.id) as health_form_submitted,
  exists (select 1 from public.consents c where c.application_id = a.id) as consent_submitted,
  a.created_at,
  a.reviewed_at,
  exists (select 1 from public.payment_proofs p where p.application_id = a.id) as payment_proof_submitted,
  (select max(p.created_at) from public.payment_proofs p where p.application_id = a.id) as payment_proof_at,
  a.amount_paid,
  a.discount_amount,
  a.transfer_notified_at
from public.applications a
where a.user_id = (select auth.uid());
