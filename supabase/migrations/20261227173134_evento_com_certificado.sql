-- o cadastro do evento diz se a Loja vai dar certificado de presença aos visitantes
alter table public.eventos add column certificado boolean not null default false;
update public.eventos set certificado=true where sessao_grau is not null;
alter table public.eventos add constraint certificado_com_presenca check (not certificado or sessao_grau is not null or not tem_agape);

-- quem entra na marcação de presença: S e S + A na sessão; no evento externo, quem confirmou, se ele conta presença ou dá certificado
create function app.marca_presenca(e public.eventos,r text) returns boolean language sql immutable set search_path='' as $$
 select r in ('S','SA') or (r='A' and e.sessao_grau is null and not e.tem_agape and (e.conta_presenca or e.certificado)) $$;
revoke all on function app.marca_presenca(public.eventos,text) from public;

create or replace function public.presencas_sessao(p_evento uuid) returns table(participacao_id uuid,nome text,visitante boolean,grau text,loja text,veio boolean,enviado_em timestamptz) language plpgsql stable security definer set search_path='' as $$ begin perform app.exige_emissor();
 return query select p.id,coalesce(m.nome,p.convidado_nome),p.irmao_id is null,coalesce(m.grau,p.convidado_grau),p.convidado_loja,v.veio_sessao,c.enviado_em from public.participacoes p join public.eventos e on e.id=p.evento_id join public.participacoes_privado v on v.participacao_id=p.id left join public.irmaos m on m.id=p.irmao_id left join public.certificados c on c.participacao_id=p.id where p.evento_id=p_evento and app.marca_presenca(e,p.resposta) order by p.criado_em; end $$;

create or replace function public.marcar_presenca_sessao(p_participacao uuid,p_veio boolean) returns void language plpgsql security definer set search_path='' as $$ begin perform app.exige_emissor();
 update public.participacoes_privado v set veio_sessao=p_veio from public.participacoes p join public.eventos e on e.id=p.evento_id where p.id=v.participacao_id and p.id=p_participacao and app.marca_presenca(e,p.resposta) and e.data<=app.hoje(); if not found then raise exception 'A presença só pode ser marcada a partir do dia da sessão.'; end if; end $$;

create or replace function public.registrar_envio_certificado(p_participacao uuid) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_emissor(); begin
 if exists(select 1 from public.participacoes p join public.eventos e on e.id=p.evento_id where p.id=p_participacao and not e.certificado) then raise exception 'Este evento não dá certificado. Para mudar, edite o evento.'; end if;
 insert into public.certificados(participacao_id,enviado_por) select p.id,i from public.participacoes p join public.eventos e on e.id=p.evento_id join public.participacoes_privado v on v.participacao_id=p.id where p.id=p_participacao and p.irmao_id is null and app.marca_presenca(e,p.resposta) and v.veio_sessao on conflict(participacao_id) do update set enviado_em=now(),enviado_por=excluded.enviado_por; if not found then raise exception 'O certificado é para visitante com presença marcada na sessão.'; end if; end $$;

do $$ declare d text:=pg_get_functiondef('public.incluir_irmao(uuid,uuid,text)'::regprocedure); n text; begin
 n:=replace(d,'veio_sessao=(p_resposta in (''S'',''SA'') or (e.conta_presenca and p_resposta=''A''))','veio_sessao=app.marca_presenca(e,p_resposta)'); if n=d then raise exception 'trecho não encontrado'; end if; execute n; end $$;

update public.eventos set vagas=26 where data='2027-03-04' and nome='Abertura Ano Maçônico 2027';
