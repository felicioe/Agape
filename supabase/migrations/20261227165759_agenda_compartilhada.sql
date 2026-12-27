-- data do GOSC marcada para aparecer também na agenda da Loja
alter table public.agenda add column compartilhar boolean not null default false, add constraint agenda_compartilhar_gosc check (not compartilhar or origem='gosc');
-- incluir de novo a mesma data nunca desfaz o compartilhamento; para isso existe compartilhar_agenda
create or replace function public.importar_agenda(p_origem text,p_itens jsonb) returns int language plpgsql security definer set search_path='' as $$ declare n int; begin
 perform app.exige_adm(); if p_origem not in ('gosc','loja') then raise exception 'Escolha a agenda.'; end if;
 if jsonb_array_length(p_itens) not between 1 and 500 then raise exception 'Informe de 1 a 500 datas.'; end if;
 insert into public.agenda as a(origem,data,hora,titulo,local,compartilhar) select distinct on ((o->>'data')::date,btrim(o->>'titulo')) p_origem,(o->>'data')::date,nullif(o->>'hora','')::time,btrim(o->>'titulo'),nullif(btrim(o->>'local'),''),p_origem='gosc' and coalesce((o->>'compartilhar')::boolean,false) from jsonb_array_elements(p_itens) o
 on conflict(origem,data,titulo) do update set hora=excluded.hora,local=excluded.local,compartilhar=a.compartilhar or excluded.compartilhar; get diagnostics n=row_count; return n; end $$;
create function public.compartilhar_agenda(p_id uuid,p_sim boolean) returns void language plpgsql security definer set search_path='' as $$ begin
 perform app.exige_adm(); update public.agenda set compartilhar=coalesce(p_sim,false) where id=p_id and origem='gosc';
 if not found then raise exception 'Data do GOSC não encontrada.'; end if; end $$;
revoke all on function public.compartilhar_agenda(uuid,boolean) from public,anon; grant execute on function public.compartilhar_agenda(uuid,boolean) to authenticated;
