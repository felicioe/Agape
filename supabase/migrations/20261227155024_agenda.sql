-- datas do GOSC e datas da Loja que ainda não têm evento com lista
create table public.agenda(id uuid primary key default gen_random_uuid(), origem text not null check (origem in ('gosc','loja')), data date not null, hora time, titulo text not null check (length(titulo) between 2 and 200), local text check (length(local)<=200), criado_em timestamptz not null default now(), unique(origem,data,titulo));
alter table public.agenda enable row level security; revoke all on public.agenda from anon, authenticated; grant select, delete on public.agenda to authenticated;
create policy ler on public.agenda for select to authenticated using ((select app.eu()) is not null);
create policy adm_exclui on public.agenda for delete to authenticated using ((select app.e_adm()));
create trigger audita after insert or update or delete on public.agenda for each row execute function app.audita();
create function public.importar_agenda(p_origem text,p_itens jsonb) returns int language plpgsql security definer set search_path='' as $$ declare n int; begin
 perform app.exige_adm(); if p_origem not in ('gosc','loja') then raise exception 'Escolha a agenda.'; end if;
 if jsonb_array_length(p_itens) not between 1 and 500 then raise exception 'Informe de 1 a 500 datas.'; end if;
 insert into public.agenda(origem,data,hora,titulo,local) select distinct on ((o->>'data')::date,btrim(o->>'titulo')) p_origem,(o->>'data')::date,nullif(o->>'hora','')::time,btrim(o->>'titulo'),nullif(btrim(o->>'local'),'') from jsonb_array_elements(p_itens) o
 on conflict(origem,data,titulo) do update set hora=excluded.hora,local=excluded.local; get diagnostics n=row_count; return n; end $$;
revoke all on function public.importar_agenda(text,jsonb) from public,anon; grant execute on function public.importar_agenda(text,jsonb) to authenticated;
