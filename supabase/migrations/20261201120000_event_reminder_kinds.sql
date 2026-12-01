-- Recordatorios antes del evento (pedido de la organización, 01/12/2026).
--
-- Los dos valores del enum van en SU PROPIA migración: `alter type ... add value`
-- no se puede USAR en la misma transacción en que se agrega, y cada migración
-- corre en una (la tabla que los usa está en la migración siguiente).
alter type public.scheduled_email_kind add value if not exists 'event_reminder_1';
alter type public.scheduled_email_kind add value if not exists 'event_reminder_2';
