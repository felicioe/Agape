-- no dia, o próprio irmão recebe uma mensagem de parabéns; os demais recebem só o lembrete
alter table app.avisos_dia add column tipo text not null default 'lembrete' check (tipo in ('lembrete','parabens'));
alter table app.avisos_dia drop constraint avisos_dia_pkey, add primary key (dia,irmao_id,tipo);

create function app.parabens(p_irmao uuid,p_data date) returns jsonb language sql stable set search_path='' as $$
 with b as (select 'Ir∴ '||split_part(btrim(i.nome),' ',1) nome, app.cai_em(i.aniv_dia,i.aniv_mes,p_data) aniv,
   case when d.casamento<p_data and app.cai_em(extract(day from d.casamento)::int,extract(month from d.casamento)::int,p_data) then (extract(year from p_data)-extract(year from d.casamento))::int end cas,
   case when d.iniciacao<p_data and app.cai_em(extract(day from d.iniciacao)::int,extract(month from d.iniciacao)::int,p_data) then (extract(year from p_data)-extract(year from d.iniciacao))::int end ini
  from public.irmaos i left join public.irmaos_datas d on d.irmao_id=i.id where i.id=p_irmao and i.ativo)
 select jsonb_build_object('titulo',case when aniv then 'Feliz aniversário, ' else 'Parabéns, ' end||nome||'!',
  'texto',concat_ws(' ',case when aniv then 'A Loja celebra o seu dia e deseja saúde, paz e muitas alegrias.' end,
    case when cas is not null then 'Hoje são '||cas||case cas when 1 then ' ano' else ' anos' end||' de casamento. Felicidades ao casal!' end,
    case when ini is not null then 'Hoje são '||ini||case ini when 1 then ' ano' else ' anos' end||' da sua iniciação. É uma alegria caminhar ao seu lado.' end,
    'T∴F∴A∴ dos Irmãos da Cavaleiros de Adonhiram nº 204.'),'tag','parabens','tela','aniv')
 from b where aniv or cas is not null or ini is not null $$;
revoke all on function app.parabens(uuid,date) from public;

create or replace function app.avisa_aniversarios() returns void language plpgsql security definer set search_path='' as $$ declare r record; begin
 delete from app.avisos_dia where dia<app.hoje()-7;
 for r in select distinct a.irmao_id from app.datas_do_dia(app.hoje()) a where a.proprio loop perform app.dispara('parabens',r.irmao_id); end loop;
 if exists(select 1 from app.datas_do_dia(app.hoje())) then perform app.dispara('aniversario',null); end if; end $$;

create or replace function public.avisos_pegar(p_token text,p_tipo text,p_alvo uuid) returns jsonb language plpgsql security definer set search_path='' as $$ declare c app.push; e public.eventos; ids uuid[]; m jsonb; t text; begin
 select * into c from app.push where token=p_token; if not found or c.privada is null then return null; end if;
 if p_tipo='teste' then ids:=array[p_alvo]; m:=jsonb_build_object('titulo','Ágapes 204','texto','Os alertas estão funcionando neste celular.','tag','teste');
 elsif p_tipo='parabens' then
  m:=app.parabens(p_alvo,app.hoje());
  if m is not null then
   with x as (insert into app.avisos_dia(dia,irmao_id,tipo) select app.hoje(),p_alvo,'parabens' where exists(select 1 from public.push_inscricoes s where s.irmao_id=p_alvo) on conflict do nothing returning irmao_id) select array_agg(irmao_id) into ids from x;
  end if;
 elsif p_tipo='aniversario' then
  select string_agg(distinct_t.texto,'; ' order by distinct_t.ordem,distinct_t.texto) into t from (select distinct ordem,texto from app.datas_do_dia(app.hoje())) distinct_t;
  if t is not null then
   -- quem só tem a própria data no dia recebe os parabéns, não o lembrete
   with x as (insert into app.avisos_dia(dia,irmao_id) select app.hoje(),i.id from public.irmaos i where i.ativo and exists(select 1 from public.push_inscricoes s where s.irmao_id=i.id)
     and exists(select 1 from app.datas_do_dia(app.hoje()) a where not (a.proprio and a.irmao_id=i.id)) on conflict do nothing returning irmao_id) select array_agg(irmao_id) into ids from x;
   if length(t)>300 then t:=left(t,297)||'...'; end if;
   m:=jsonb_build_object('titulo','Lembrete: hoje é dia de parabéns','texto',upper(left(t,1))||substr(t,2),'tag','aniversario','tela','aniv');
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
