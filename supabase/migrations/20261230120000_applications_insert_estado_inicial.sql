-- Una solicitud creada por alguien que no es admin nace siempre pendiente y sin
-- pagar. `applications_insert_own` sólo controla el dueño, así que sin esto
-- cualquier usuario podía insertar por la API una fila ya aprobada y pagada
-- (y el trigger de contenidos le abría el nivel «programa»). Auditoría 30/12.
create or replace function private.force_initial_application_state()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and not private.is_admin() then
    new.status := 'pending_review';
    new.payment_status := 'pending';
    new.amount_paid := 0;
    new.paid_at := null;
    new.payment_reference := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
  end if;
  return new;
end;
$$;

create trigger applications_force_initial_state
  before insert on public.applications
  for each row execute function private.force_initial_application_state();
