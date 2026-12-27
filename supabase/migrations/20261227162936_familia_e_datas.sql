-- família, casamento e iniciação, vinculados ao irmão. Só dia e mês dos familiares; mostrar=false fica fora da lista e dos avisos.
create table public.familiares(id uuid primary key default gen_random_uuid(), irmao_id uuid not null references public.irmaos(id) on delete cascade, nome text not null check (length(btrim(nome)) between 2 and 120), tipo text not null check (tipo in ('esposa','filho','genitor','outro')), dia smallint, mes smallint, mostrar boolean not null default true,
 check ((dia is null)=(mes is null)), check (mes between 1 and 12), check (dia between 1 and case when mes=2 then 29 when mes in (4,6,9,11) then 30 else 31 end));
create index on public.familiares(irmao_id);
create table public.irmaos_datas(irmao_id uuid primary key references public.irmaos(id) on delete cascade, casamento date, iniciacao date, loja_iniciacao text check (length(loja_iniciacao)<=80));
alter table public.familiares enable row level security; alter table public.irmaos_datas enable row level security; revoke all on public.familiares, public.irmaos_datas from anon, authenticated;
grant select,insert,update,delete on public.familiares to authenticated; grant select,insert,update on public.irmaos_datas to authenticated;
-- os irmãos veem o que é para mostrar; o próprio irmão e os administradores veem e alteram tudo dele
create policy ler on public.familiares for select to authenticated using ((select app.eu()) is not null and (mostrar or irmao_id=(select app.eu()) or (select app.e_adm())));
create policy inclui on public.familiares for insert to authenticated with check (irmao_id=(select app.eu()) or (select app.e_adm()));
create policy altera on public.familiares for update to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm())) with check (irmao_id=(select app.eu()) or (select app.e_adm()));
create policy exclui on public.familiares for delete to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm()));
create policy ler on public.irmaos_datas for select to authenticated using ((select app.eu()) is not null);
create policy inclui on public.irmaos_datas for insert to authenticated with check (irmao_id=(select app.eu()) or (select app.e_adm()));
create policy altera on public.irmaos_datas for update to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm())) with check (irmao_id=(select app.eu()) or (select app.e_adm()));

create function app.cai_em(p_dia int,p_mes int,p_data date) returns boolean language sql immutable set search_path='' as $$
 select p_mes=extract(month from p_data) and (p_dia=extract(day from p_data) or (p_dia=29 and p_mes=2 and extract(day from p_data)=28 and extract(month from p_data+1)=3)) $$;
-- o que se comemora no dia. Filhos entram sem o nome, porque o aviso aparece na tela bloqueada
create function app.datas_do_dia(p_data date) returns table(irmao_id uuid,proprio boolean,ordem int,texto text) language sql stable set search_path='' as $$
 select i.id,true,1,'Ir∴ '||i.nome from public.irmaos i where i.ativo and app.cai_em(i.aniv_dia,i.aniv_mes,p_data)
 union all select i.id,false,case f.tipo when 'esposa' then 2 else 3 end,case f.tipo when 'esposa' then 'cunhada '||f.nome||' (Ir∴ '||i.nome||')' when 'filho' then 'sobrinho(a), família do Ir∴ '||i.nome else 'familiar do Ir∴ '||i.nome end from public.familiares f join public.irmaos i on i.id=f.irmao_id and i.ativo where f.mostrar and app.cai_em(f.dia,f.mes,p_data)
 union all select i.id,true,4,'casamento do Ir∴ '||i.nome from public.irmaos_datas d join public.irmaos i on i.id=d.irmao_id and i.ativo where app.cai_em(extract(day from d.casamento)::int,extract(month from d.casamento)::int,p_data) and d.casamento<p_data
 union all select i.id,true,5,'iniciação do Ir∴ '||i.nome from public.irmaos_datas d join public.irmaos i on i.id=d.irmao_id and i.ativo where app.cai_em(extract(day from d.iniciacao)::int,extract(month from d.iniciacao)::int,p_data) and d.iniciacao<p_data $$;
revoke all on function app.cai_em(int,int,date),app.datas_do_dia(date) from public;
create or replace function app.avisa_aniversarios() returns void language plpgsql security definer set search_path='' as $$ begin
 delete from app.avisos_dia where dia<app.hoje()-7; if exists(select 1 from app.datas_do_dia(app.hoje())) then perform app.dispara('aniversario',null); end if; end $$;

create or replace function public.avisos_pegar(p_token text,p_tipo text,p_alvo uuid) returns jsonb language plpgsql security definer set search_path='' as $$ declare c app.push; e public.eventos; ids uuid[]; m jsonb; t text; begin
 select * into c from app.push where token=p_token; if not found or c.privada is null then return null; end if;
 if p_tipo='teste' then ids:=array[p_alvo]; m:=jsonb_build_object('titulo','Ágapes 204','texto','Os alertas estão funcionando neste celular.','tag','teste');
 elsif p_tipo='aniversario' then
  select string_agg(distinct_t.texto,'; ' order by distinct_t.ordem,distinct_t.texto) into t from (select distinct ordem,texto from app.datas_do_dia(app.hoje())) distinct_t;
  if t is not null then
   -- quem só tem a própria data no dia não recebe o aviso
   with x as (insert into app.avisos_dia(dia,irmao_id) select app.hoje(),i.id from public.irmaos i where i.ativo and exists(select 1 from public.push_inscricoes s where s.irmao_id=i.id)
     and exists(select 1 from app.datas_do_dia(app.hoje()) a where not (a.proprio and a.irmao_id=i.id)) on conflict do nothing returning irmao_id) select array_agg(irmao_id) into ids from x;
   if length(t)>300 then t:=left(t,297)||'...'; end if;
   m:=jsonb_build_object('titulo','Hoje é dia de parabéns','texto',upper(left(t,1))||substr(t,2),'tag','aniversario','tela','aniv');
  end if;
 elsif p_tipo in ('abertura','prazo') then
  select * into e from public.eventos where id=p_alvo and status='aberto' and prazo>=app.hoje();
  if found then
   -- grava antes de enviar: cada irmão recebe cada aviso uma vez só
   with n as (insert into app.avisos(evento_id,irmao_id,tipo) select e.id,i.id,p_tipo from public.irmaos i where i.ativo and exists(select 1 from public.push_inscricoes s where s.irmao_id=i.id)
     and not exists(select 1 from public.participacoes p where p.evento_id=e.id and p.irmao_id=i.id)
     and not (p_tipo='prazo' and exists(select 1 from app.avisos a where a.evento_id=e.id and a.irmao_id=i.id and a.enviado_em>now()-interval '12 hours'))
    on conflict do nothing returning irmao_id) select array_agg(irmao_id) into ids from n;
   m:=jsonb_build_object('titulo',case p_tipo when 'abertura' then 'Lista aberta' else 'Amanhã é o último dia' end,'texto',e.nome||', '||to_char(e.data,'DD/MM')||'. Responda até '||to_char(e.prazo,'DD/MM')||'.','evento',e.id,'tag',e.id::text);
  end if;
 end if;
 return jsonb_build_object('mensagem',coalesce(m,'{}'::jsonb),'vapid',jsonb_build_object('publica',c.publica,'privada',c.privada),
  'destinos',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)),'[]'::jsonb) from public.push_inscricoes s join public.irmaos i on i.id=s.irmao_id and i.ativo where s.irmao_id=any(coalesce(ids,'{}'))));
end $$;
