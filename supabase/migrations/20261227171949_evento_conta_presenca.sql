-- evento externo em que a Loja comparece: conta como sessão na frequência, sem certificado da Loja
alter table public.eventos add column conta_presenca boolean not null default false, add constraint conta_presenca_externo check (not conta_presenca or (sessao_grau is null and not tem_agape));

create or replace function public.presencas_sessao(p_evento uuid) returns table(participacao_id uuid,nome text,visitante boolean,grau text,loja text,veio boolean,enviado_em timestamptz) language plpgsql stable security definer set search_path='' as $$ begin perform app.exige_emissor();
 return query select p.id,coalesce(m.nome,p.convidado_nome),p.irmao_id is null,coalesce(m.grau,p.convidado_grau),p.convidado_loja,v.veio_sessao,c.enviado_em from public.participacoes p join public.eventos e on e.id=p.evento_id join public.participacoes_privado v on v.participacao_id=p.id left join public.irmaos m on m.id=p.irmao_id left join public.certificados c on c.participacao_id=p.id where p.evento_id=p_evento and (p.resposta in ('S','SA') or (e.conta_presenca and p.resposta='A')) order by p.criado_em; end $$;

create or replace function public.marcar_presenca_sessao(p_participacao uuid,p_veio boolean) returns void language plpgsql security definer set search_path='' as $$ begin perform app.exige_emissor();
 update public.participacoes_privado v set veio_sessao=p_veio from public.participacoes p join public.eventos e on e.id=p.evento_id where p.id=v.participacao_id and p.id=p_participacao and (p.resposta in ('S','SA') or (e.conta_presenca and p.resposta='A')) and e.data<=app.hoje(); if not found then raise exception 'A presença só pode ser marcada a partir do dia da sessão.'; end if; end $$;

-- irmão incluído depois de fechada a lista já entra como presente
do $$ declare d text:=pg_get_functiondef('public.incluir_irmao(uuid,uuid,text)'::regprocedure); n text; begin
 n:=replace(d,'veio_sessao=p_resposta in (''S'',''SA'')','veio_sessao=(p_resposta in (''S'',''SA'') or (e.conta_presenca and p_resposta=''A''))'); if n=d then raise exception 'trecho não encontrado'; end if; execute n; end $$;

create or replace function public.frequencia(p_ano integer default null) returns table(irmao_id uuid,sessoes integer,total_sessoes integer,agapes integer,total_agapes integer) language plpgsql stable security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); a boolean:=app.e_adm(); y int:=coalesce(p_ano,extract(year from app.hoje())::int); begin
 return query with ev as (select e.id,(e.sessao_grau is not null or e.conta_presenca) s,e.tem_agape g from public.eventos e where e.status in ('fechado','encerrado') and e.data<=app.hoje() and extract(year from e.data)=y)
 select m.id,count(*) filter(where v.veio_sessao and ev.s)::int,count(*) filter(where ev.s)::int,count(*) filter(where v.veio_agape and ev.g)::int,count(*) filter(where ev.g)::int from public.irmaos m left join ev on true left join public.participacoes p on p.evento_id=ev.id and p.irmao_id=m.id left join public.participacoes_privado v on v.participacao_id=p.id where m.ativo and (a or m.id=i) group by m.id; end $$;

update public.eventos set conta_presenca=true where data='2027-03-04' and sessao_grau is null and not tem_agape;
