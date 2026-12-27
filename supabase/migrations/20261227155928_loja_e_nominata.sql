-- dados da Loja e nominata da gestão, só para leitura dos irmãos; as permissões continuam em gestoes
create table public.loja(id smallint primary key default 1 check (id=1), rito text, fundacao date, reuniao text, endereco text check (length(endereco)<=200), email text check (length(email)<=120));
insert into public.loja default values;
create table public.nominata(id uuid primary key default gen_random_uuid(), inicio date not null, fim date not null, cargo text not null check (length(cargo) between 2 and 80), nome text not null check (length(nome) between 2 and 120), irmao_id uuid references public.irmaos(id) on delete set null, ordem smallint not null, check (fim>inicio), unique(inicio,ordem));
create index on public.nominata(irmao_id);
alter table public.loja enable row level security; alter table public.nominata enable row level security; revoke all on public.loja, public.nominata from anon, authenticated;
grant select on public.loja, public.nominata to authenticated; grant update(rito,fundacao,reuniao,endereco,email) on public.loja to authenticated;
create policy ler on public.loja for select to authenticated using ((select app.eu()) is not null);
create policy ler on public.nominata for select to authenticated using ((select app.eu()) is not null);
create policy adm_altera on public.loja for update to authenticated using ((select app.e_adm())) with check ((select app.e_adm()));
create function public.gravar_nominata(p_inicio date,p_fim date,p_itens jsonb) returns int language plpgsql security definer set search_path='' as $$ declare n int; begin
 perform app.exige_adm(); if p_inicio is null or p_fim is null or p_fim<=p_inicio then raise exception 'Confira o período da gestão.'; end if;
 if jsonb_array_length(p_itens) not between 1 and 60 then raise exception 'Informe de 1 a 60 cargos.'; end if;
 if exists(select 1 from public.nominata where inicio<>p_inicio and daterange(inicio,fim,'[]') && daterange(p_inicio,p_fim,'[]')) then raise exception 'O período se sobrepõe ao de outra gestão.'; end if;
 delete from public.nominata where inicio=p_inicio;
 insert into public.nominata(inicio,fim,cargo,nome,irmao_id,ordem) select p_inicio,p_fim,btrim(o->>'cargo'),btrim(o->>'nome'),(o->>'irmao')::uuid,k from jsonb_array_elements(p_itens) with ordinality t(o,k);
 get diagnostics n=row_count; return n; end $$;
revoke all on function public.gravar_nominata(date,date,jsonb) from public,anon; grant execute on function public.gravar_nominata(date,date,jsonb) to authenticated;
