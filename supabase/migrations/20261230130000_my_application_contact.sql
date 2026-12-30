-- Los correos que salen de una acción del postulante necesitan nombre, correo y
-- montos de SU solicitud, pero `applications` no tiene policy de SELECT propio
-- (lee por `my_applications`, que no expone esos datos). Sin esto, el acuse del
-- comprobante, la inscripción completada y los avisos a booking@ no salían.
create or replace function public.my_application_contact(p_trip_id uuid)
returns table (
  id uuid,
  full_name text,
  email text,
  locale text,
  status public.application_status,
  payment_status public.payment_status,
  amount_paid numeric,
  discount_amount numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.full_name::text, a.email::text, a.locale::text, a.status,
         a.payment_status, a.amount_paid::numeric, a.discount_amount::numeric
  from public.applications a
  where a.user_id = (select auth.uid()) and a.trip_id = p_trip_id
  order by a.created_at desc;
$$;

revoke execute on function public.my_application_contact(uuid) from public, anon;
grant execute on function public.my_application_contact(uuid) to authenticated;
