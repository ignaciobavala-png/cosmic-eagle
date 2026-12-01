-- Los privilegios por defecto de Supabase dejaban TRUNCATE, REFERENCES y TRIGGER
-- a `authenticated` sobre la tabla nueva. La RLS no frena un TRUNCATE: cualquier
-- persona con sesión habría podido vaciar `event_reminders`. Se cierra acá.
revoke truncate, references, trigger on public.event_reminders from authenticated;
