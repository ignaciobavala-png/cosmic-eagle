-- Memoria del asistente de IA entre conversaciones (pedido de la organización,
-- 16/12). Notas cortas que el asistente guarda cuando el equipo se lo pide
-- ("acordate de que…") y que se cargan en sus instrucciones en CADA charla.
--
-- Es del EQUIPO, no de una persona: lo que Estela le enseña lo sabe también
-- cuando le escribe Sofía. Cada nota guarda quién la dejó.
--
-- Sólo admins (RLS con private.is_admin()). Se crean y se borran; no se
-- editan (corregir = olvidar + recordar), así que no hay UPDATE.

create table public.ai_memories (
  id uuid primary key default gen_random_uuid(),
  content text not null check (length(btrim(content)) between 3 and 500),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index ai_memories_created_idx on public.ai_memories (created_at desc);

alter table public.ai_memories enable row level security;

create policy ai_memories_admin_select on public.ai_memories
  for select to authenticated using ((select private.is_admin()));
create policy ai_memories_admin_insert on public.ai_memories
  for insert to authenticated with check ((select private.is_admin()));
create policy ai_memories_admin_delete on public.ai_memories
  for delete to authenticated using ((select private.is_admin()));

revoke all on public.ai_memories from anon, authenticated;
grant select, insert, delete on public.ai_memories to authenticated;
