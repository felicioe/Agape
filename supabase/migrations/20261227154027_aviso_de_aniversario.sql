create table app.avisos_dia(dia date not null, irmao_id uuid not null references public.irmaos(id) on delete cascade, primary key(dia,irmao_id));
create index on app.avisos_dia(irmao_id); alter table app.avisos_dia enable row level security; revoke all on app.avisos_dia from public,anon,authenticated;
-- aniversariantes do dia; quem nasceu em 29/02 é lembrado em 28/02 nos anos comuns
create function app.aniversariantes(p_dia date) returns setof public.irmaos language sql stable set search_path='' as $$
 select i.* from public.irmaos i where i.ativo and i.aniv_mes=extract(month from p_dia) and (i.aniv_dia=extract(day from p_dia) or (i.aniv_dia=29 and i.aniv_mes=2 and extract(day from p_dia)=28 and extract(month from p_dia+1)=3)) $$;
create function app.avisa_aniversarios() returns void language plpgsql security definer set search_path='' as $$ begin
 delete from app.avisos_dia where dia<app.hoje()-7;
 if exists(select 1 from app.aniversariantes(app.hoje())) then perform app.dispara('aniversario',null); end if; end $$;
revoke all on function app.aniversariantes(date),app.avisa_aniversarios() from public;

create or replace function public.avisos_pegar(p_token text,p_tipo text,p_alvo uuid) returns jsonb language plpgsql security definer set search_path='' as $$ declare c app.push; e public.eventos; ids uuid[]; m jsonb; nomes text; n int; begin
 select * into c from app.push where token=p_token; if not found or c.privada is null then return null; end if;
 if p_tipo='teste' then ids:=array[p_alvo]; m:=jsonb_build_object('titulo','Ágapes 204','texto','Os alertas estão funcionando neste celular.','tag','teste');
 elsif p_tipo='aniversario' then
  select string_agg('Ir∴ '||nome,', ' order by nome),count(*) into nomes,n from app.aniversariantes(app.hoje());
  if n>0 then
   -- o aniversariante único não recebe o aviso do próprio aniversário
   with x as (insert into app.avisos_dia(dia,irmao_id) select app.hoje(),i.id from public.irmaos i where i.ativo and exists(select 1 from public.push_inscricoes s where s.irmao_id=i.id)
     and exists(select 1 from app.aniversariantes(app.hoje()) a where a.id<>i.id) on conflict do nothing returning irmao_id) select array_agg(irmao_id) into ids from x;
   m:=jsonb_build_object('titulo',case when n=1 then 'Aniversário hoje' else 'Aniversários hoje' end,'texto',nomes||'. Mande os parabéns!','tag','aniversario');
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
select cron.schedule('avisa-aniversarios','0 12 * * *','select app.avisa_aniversarios()');
