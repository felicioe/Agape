-- Chamada do evento: presença na sessão e no ágape em uma tela. Quem aparece sem confirmar entra na lista, e entra_* lembra disso para poder desfazer.
alter table public.participacoes_privado add column entra_sessao boolean not null default false, add column entra_agape boolean not null default false;

-- Evento externo sem ágape: a resposta 'A' vale como presença no evento.
create function app.externo(e public.eventos) returns boolean language sql immutable set search_path='' as $$ select e.sessao_grau is null and not e.tem_agape $$;

create function public.chamada(p_evento uuid) returns table(participacao_id uuid,irmao_id uuid,nome text,grau text,loja text,anfitriao text,resposta text,veio_sessao boolean,veio_agape boolean,enviado_em timestamptz,situacao text)
language plpgsql stable security definer set search_path='' as $$ declare a boolean; begin
 perform app.exige_emissor(); a:=app.e_adm();
 return query select p.id,p.irmao_id,coalesce(m.nome,p.convidado_nome),coalesce(m.grau,p.convidado_grau),p.convidado_loja,h.nome,p.resposta,coalesce(v.veio_sessao,false),coalesce(v.veio_agape,false),c.enviado_em,
  case when not a or not e.tem_agape or p.resposta not in ('A','SA') then null when e.cobranca='gratuito' then 'gratuito' when v.pagador='loja' then 'loja' when v.pago_em is not null then 'pago' when v.na_conta then 'conta' else 'falta' end
 from public.participacoes p join public.eventos e on e.id=p.evento_id join public.participacoes_privado v on v.participacao_id=p.id left join public.irmaos m on m.id=p.irmao_id left join public.irmaos h on h.id=p.anfitriao_id left join public.certificados c on c.participacao_id=p.id where p.evento_id=p_evento; end $$;

create function public.marcar_chamada(p_evento uuid, p_irmao uuid, p_participacao uuid, p_lado text, p_veio boolean) returns void language plpgsql security definer set search_path='' as $$
declare e public.eventos; p public.participacoes; v public.participacoes_privado; x boolean; tem boolean; nova text; novo boolean:=false; begin
 if p_lado is null or p_lado not in ('sessao','agape') or p_veio is null then raise exception 'Informe a presença.'; end if;
 if p_lado='agape' then perform app.exige_adm(); else perform app.exige_emissor(); end if;
 e:=app.trava(p_evento); x:=app.externo(e);
 if e.data>app.hoje() then raise exception 'A presença só pode ser marcada a partir do dia do evento.'; end if; if e.status='rascunho' then raise exception 'Abra a lista do evento primeiro.'; end if;
 if p_lado='agape' and not e.tem_agape then raise exception 'Este evento não tem ágape.'; end if; if p_lado='agape' and e.status='encerrado' then raise exception 'O evento já foi encerrado.'; end if;
 if p_lado='sessao' and e.sessao_grau is null and not x then raise exception 'Este evento não tem sessão.'; end if;
 if p_participacao is not null then select * into p from public.participacoes where id=p_participacao and evento_id=e.id; if not found then raise exception 'Participante não encontrado.'; end if;
 else select * into p from public.participacoes where evento_id=e.id and irmao_id=p_irmao; end if;
 tem:=p.id is not null and case when p_lado='agape' then p.resposta in ('A','SA') when x then p.resposta='A' else p.resposta in ('S','SA') end;
 if not p_veio then
  if not tem then return; end if; select * into v from public.participacoes_privado where participacao_id=p.id for update;
  if p_lado='agape' and v.entra_agape then
   if v.pago_em is not null or v.na_conta then raise exception 'O ágape já foi pago ou lançado na conta. Estorne antes de desmarcar.'; end if; nova:=case p.resposta when 'SA' then 'S' else 'N' end;
  elsif p_lado='sessao' and v.entra_sessao then nova:=case p.resposta when 'SA' then 'A' else 'N' end; end if;
  update public.participacoes_privado set veio_agape=case when p_lado='agape' then false else veio_agape end,veio_sessao=case when p_lado='sessao' then false else veio_sessao end,entra_agape=entra_agape and p_lado<>'agape',entra_sessao=entra_sessao and p_lado<>'sessao' where participacao_id=p.id;
  if nova is not null then update public.participacoes set resposta=nova where id=p.id; end if; return; end if;
 if not tem then
  if e.status='encerrado' then raise exception 'O evento já foi encerrado.'; end if;
  nova:=case when x then 'A' when p.id is null or p.resposta='N' then case p_lado when 'agape' then 'A' else 'S' end else 'SA' end;
  if p.id is null then if not exists(select 1 from public.irmaos where id=p_irmao and ativo) then raise exception 'Irmão não encontrado.'; end if;
   insert into public.participacoes(evento_id,irmao_id,resposta) values (e.id,p_irmao,nova) returning * into p;
  else update public.participacoes set resposta=nova where id=p.id; end if; novo:=true; end if;
 update public.participacoes_privado set veio_agape=case when p_lado='agape' then true else veio_agape end,veio_sessao=case when p_lado='sessao' then true else veio_sessao end,entra_agape=entra_agape or (novo and p_lado='agape'),entra_sessao=entra_sessao or (novo and p_lado='sessao') where participacao_id=p.id; end $$;

create function public.marcar_confirmados(p_evento uuid, p_lado text) returns integer language plpgsql security definer set search_path='' as $$
declare x record; n int:=0; e public.eventos; begin if p_lado='agape' then perform app.exige_adm(); else perform app.exige_emissor(); end if; select * into e from public.eventos where id=p_evento;
 for x in select p.id from public.participacoes p join public.participacoes_privado v on v.participacao_id=p.id where p.evento_id=p_evento and case when p_lado='agape' then p.resposta in ('A','SA') and not coalesce(v.veio_agape,false) when app.externo(e) then p.resposta='A' and not coalesce(v.veio_sessao,false) else p.resposta in ('S','SA') and not coalesce(v.veio_sessao,false) end loop
  perform public.marcar_chamada(p_evento,null,x.id,p_lado,true); n:=n+1; end loop; return n; end $$;

-- Confirmou o ágape e não veio: o administrador decide não cobrar.
create function public.dispensar_agape(p_participacao uuid) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); p public.participacoes; e public.eventos; v public.participacoes_privado; begin
 select * into p from public.participacoes where id=p_participacao; if not found then raise exception 'Participante não encontrado.'; end if; e:=app.trava(p.evento_id); select * into v from public.participacoes_privado where participacao_id=p.id for update;
 if e.status='encerrado' then raise exception 'O evento já foi encerrado.'; end if; if e.data>app.hoje() then raise exception 'Aguarde o dia do evento.'; end if; if not e.tem_agape or p.resposta not in ('A','SA') then raise exception 'Este participante não está no ágape.'; end if;
 if coalesce(v.veio_agape,false) then raise exception 'Este participante está marcado como presente no ágape.'; end if; if v.pago_em is not null or v.na_conta then raise exception 'O ágape já foi pago ou lançado na conta.'; end if;
 update public.participacoes set resposta=case p.resposta when 'SA' then 'S' else 'N' end where id=p.id; end $$;
revoke all on function public.chamada(uuid), public.marcar_chamada(uuid,uuid,uuid,text,boolean), public.marcar_confirmados(uuid,text), public.dispensar_agape(uuid) from public, anon;
grant execute on function public.chamada(uuid), public.marcar_chamada(uuid,uuid,uuid,text,boolean), public.marcar_confirmados(uuid,text), public.dispensar_agape(uuid) to authenticated;
notify pgrst,'reload schema';
