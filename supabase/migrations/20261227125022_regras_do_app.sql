create function app.exige_irmao() returns uuid language plpgsql stable set search_path='' as $$ declare i uuid:=app.eu(); begin if i is null then raise exception 'Acesso restrito aos irmãos cadastrados.' using errcode='42501'; end if; return i; end $$;
create function app.exige_adm() returns uuid language plpgsql stable set search_path='' as $$ begin if not app.e_adm() then raise exception 'Somente administradores.' using errcode='42501'; end if; return app.eu(); end $$;
create function app.valor_cota(e public.eventos) returns numeric language sql immutable set search_path='' as $$ select case when e.cobranca='gratuito' then 0 else coalesce(e.cota,e.valor) end $$;
create function app.cobravel(e public.eventos) returns boolean language sql immutable set search_path='' as $$ select e.cobranca<>'gratuito' and (e.status='fechado' or (e.status='aberto' and e.cobranca='fixo')) $$;
create function app.trava(p_evento uuid) returns public.eventos language plpgsql set search_path='' as $$ declare e public.eventos; begin select * into e from public.eventos where id=p_evento for update; if not found then raise exception 'Evento não encontrado.'; end if; return e; end $$;
create function app.confere_vaga(e public.eventos) returns void language plpgsql stable set search_path='' as $$ begin if (select count(*) from public.participacoes where evento_id=e.id and resposta in ('SA','A'))>=e.vagas then raise exception 'As vagas do ágape acabaram.'; end if; end $$;
create function app.confere_resposta(e public.eventos,r text) returns void language plpgsql immutable set search_path='' as $$ begin if r not in ('SA','S','A','N') then raise exception 'Resposta inválida.'; end if; if e.sessao_grau is null and r in ('SA','S') then raise exception 'Este evento não tem sessão.'; end if; end $$;

create function app.protege_evento() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if (new.cobranca,new.valor) is distinct from (old.cobranca,old.valor) and (old.status in ('fechado','encerrado') or exists(select 1 from public.participacoes p join public.participacoes_privado v on v.participacao_id=p.id where p.evento_id=old.id and v.pago_em is not null)) then raise exception 'Já há pagamentos ou a lista está fechada. A cobrança não pode mudar.'; end if;
 if old.sessao_grau is not null and new.sessao_grau is null and exists(select 1 from public.participacoes where evento_id=old.id and resposta in ('S','SA')) then raise exception 'Já há confirmados na sessão. Ela não pode ser retirada.'; end if;
 return new; end $$;
create trigger protege before update on public.eventos for each row execute function app.protege_evento();
create function app.protege_pagador() returns trigger language plpgsql security definer set search_path='' as $$ declare e public.eventos; hosp uuid; begin
 if new.pagador is distinct from old.pagador then
  select ev.*::public.eventos into e from public.participacoes p join public.eventos ev on ev.id=p.evento_id where p.id=new.participacao_id;
  select anfitriao_id into hosp from public.participacoes where id=new.participacao_id;
  if old.pago_em is not null or old.na_conta or e.reembolso_em is not null or e.status='encerrado' then raise exception 'O pagamento já foi tratado. O pagador não pode mudar.'; end if;
  if hosp is null and new.pagador<>'proprio' then raise exception 'Só o valor de convidado pode ter outro pagador.'; end if; end if; return new; end $$;
create trigger protege before update on public.participacoes_privado for each row execute function app.protege_pagador();

-- irmãos
create function public.ver_evento(p_evento uuid) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); begin
 insert into public.visualizacoes(evento_id,irmao_id) select id,i from public.eventos where id=p_evento and status='aberto' on conflict do nothing; end $$;

create function public.responder(p_evento uuid,p_resposta text,p_restricao text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); e public.eventos:=app.trava(p_evento); p public.participacoes; v public.participacoes_privado; begin
 if e.status<>'aberto' or app.hoje()>e.prazo then raise exception 'A lista está fechada. Fale com o Mestre de Banquetes.'; end if;
 perform app.confere_resposta(e,p_resposta);
 select * into p from public.participacoes where evento_id=e.id and irmao_id=i;
 if p.id is not null then select * into v from public.participacoes_privado where participacao_id=p.id; end if;
 if p_resposta in ('S','N') and (v.pago_em is not null or v.na_conta) then raise exception 'Você já pagou o ágape. Fale com o Mestre de Banquetes.'; end if;
 if p_resposta in ('SA','A') and coalesce(p.resposta,'N') not in ('SA','A') then perform app.confere_vaga(e); end if;
 if p_resposta='N' then
  if exists(select 1 from public.participacoes g join public.participacoes_privado x on x.participacao_id=g.id where g.evento_id=e.id and g.anfitriao_id=i and x.pago_em is not null) then raise exception 'Há convidado já pago. Fale com o Mestre de Banquetes.'; end if;
  delete from public.participacoes where evento_id=e.id and anfitriao_id=i; end if;
 if p.id is null then insert into public.participacoes(evento_id,irmao_id,resposta) values (e.id,i,p_resposta) returning * into p;
 else update public.participacoes set resposta=p_resposta, criado_em=case when p.resposta='N' then clock_timestamp() else criado_em end where id=p.id; end if;
 if p_restricao is not null then update public.participacoes_privado set restricao=nullif(btrim(p_restricao),'') where participacao_id=p.id; end if;
 return p.id; end $$;

create function public.levar_convidado(p_evento uuid,p_nome text,p_grau text,p_loja text,p_resposta text,p_guardar boolean default false,p_visitante uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); e public.eventos:=app.trava(p_evento); vd uuid; r uuid; g text[]:=array['Aprendiz','Companheiro','Mestre','Mestre Instalado']; begin
 if e.status<>'aberto' or app.hoje()>e.prazo then raise exception 'A lista está fechada. Fale com o Mestre de Banquetes.'; end if;
 if not exists(select 1 from public.participacoes where evento_id=e.id and irmao_id=i and resposta<>'N') then raise exception 'Confirme a sua presença antes de levar convidado.'; end if;
 if coalesce(btrim(p_nome),'')='' then raise exception 'Informe o nome do convidado.'; end if;
 perform app.confere_resposta(e,p_resposta); if p_resposta='N' then raise exception 'Resposta inválida.'; end if;
 if p_resposta in ('S','SA') then
  if p_grau='Não maçom' then raise exception 'Quem não é maçom só pode participar do ágape.'; end if;
  if least(array_position(g,p_grau),3)<array_position(g,e.sessao_grau) then raise exception 'O grau do convidado não permite esta sessão.'; end if;
  if coalesce(btrim(p_loja),'')='' then raise exception 'Informe a Loja do convidado.'; end if; end if;
 if p_resposta in ('SA','A') then perform app.confere_vaga(e); end if;
 if p_visitante is not null then select visitante_id into vd from public.visitante_anfitrioes where visitante_id=p_visitante and irmao_id=i; if vd is null then raise exception 'Visitante não encontrado.'; end if;
  update public.visitantes set grau=p_grau, loja=nullif(btrim(p_loja),'') where id=vd;
 elsif p_guardar then insert into public.visitantes(nome,grau,loja) values (btrim(p_nome),p_grau,nullif(btrim(p_loja),'')) returning id into vd; insert into public.visitante_anfitrioes values (vd,i); end if;
 insert into public.participacoes(evento_id,visitante_id,convidado_nome,convidado_grau,convidado_loja,anfitriao_id,resposta) values (e.id,vd,btrim(p_nome),p_grau,nullif(btrim(p_loja),''),i,p_resposta) returning id into r;
 update public.participacoes_privado set pagador=e.visitante_paga where participacao_id=r; return r; end $$;

create function public.retirar_convidado(p_participacao uuid) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); p public.participacoes; e public.eventos; begin
 select * into p from public.participacoes where id=p_participacao and anfitriao_id is not null and (anfitriao_id=i or app.e_adm()); if not found then raise exception 'Convidado não encontrado.'; end if;
 e:=app.trava(p.evento_id); if e.status<>'aberto' then raise exception 'A lista está fechada.'; end if;
 if exists(select 1 from public.participacoes_privado where participacao_id=p.id and pago_em is not null) then raise exception 'O convidado já foi pago.'; end if;
 delete from public.participacoes where id=p.id; end $$;

create function public.consumir(p_itens jsonb,p_visitante boolean default false,p_irmao uuid default null) returns uuid[] language plpgsql security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); alvo uuid:=coalesce(p_irmao,i); x record; b public.bebidas; c numeric; l uuid; r uuid[]:='{}'; begin
 if alvo<>i then perform app.exige_adm(); if not exists(select 1 from public.irmaos where id=alvo and ativo) then raise exception 'Irmão não encontrado.'; end if; end if;
 for x in select (j->>'bebida')::uuid as id, sum((j->>'qtd')::int)::int as q, min((j->>'qtd')::int) as m from jsonb_array_elements(p_itens) j group by 1 order by 1 loop
  if x.m is null or x.m<1 or x.q>50 then raise exception 'Quantidade inválida.'; end if;
  select * into b from public.bebidas where id=x.id and ativa for update; if not found then raise exception 'Bebida não encontrada.'; end if;
  if b.estoque<x.q then raise exception 'Estoque insuficiente de %.',b.nome; end if;
  select custo into c from public.bebidas_custo where bebida_id=b.id;
  update public.bebidas set estoque=estoque-x.q where id=b.id;
  insert into public.lancamentos(irmao_id,tipo,bebida_id,quantidade,descricao,valor,para_visitante,criado_por) values (alvo,'bebida',b.id,x.q,x.q||' × '||b.nome,b.preco*x.q,p_visitante,i) returning id into l;
  insert into public.estoque_movimentos(bebida_id,tipo,quantidade,custo_unitario,lancamento_id,criado_por) values (b.id,'consumo',-x.q,c,l,i); r:=r||l; end loop;
 if cardinality(r)=0 then raise exception 'Escolha ao menos uma bebida.'; end if; return r; end $$;

create function public.estornar(p_lancamento uuid) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); a boolean:=app.e_adm(); l public.lancamentos; n uuid; begin
 select * into l from public.lancamentos where id=p_lancamento and (irmao_id=i or a) for update; if not found then raise exception 'Lançamento não encontrado.'; end if;
 if l.tipo='estorno' or exists(select 1 from public.lancamentos where estorna_id=l.id) then raise exception 'Este lançamento já foi estornado.'; end if;
 if not a and (l.tipo<>'bebida' or l.criado_em<now()-interval '5 minutes') then raise exception 'O prazo para desfazer acabou. Fale com o Mestre de Banquetes.'; end if;
 if l.tipo='agape' and l.fatura_id is not null then raise exception 'Este ágape já foi faturado.'; end if;
 insert into public.lancamentos(irmao_id,tipo,bebida_id,participacao_id,quantidade,descricao,valor,para_visitante,estorna_id,criado_por) values (l.irmao_id,'estorno',l.bebida_id,l.participacao_id,-l.quantidade,'Estorno: '||l.descricao,-l.valor,l.para_visitante,l.id,i) returning id into n;
 if l.tipo='bebida' then update public.bebidas set estoque=estoque+l.quantidade where id=l.bebida_id;
  insert into public.estoque_movimentos(bebida_id,tipo,quantidade,custo_unitario,lancamento_id,criado_por) select l.bebida_id,'estorno',l.quantidade,custo_unitario,n,i from public.estoque_movimentos where lancamento_id=l.id;
 else update public.participacoes_privado set na_conta=false where participacao_id=l.participacao_id; end if; end $$;

create function public.pendencias(p_irmao uuid default null) returns table(tipo text,id uuid,titulo text,data date,pessoas int,valor numeric,informado boolean) language plpgsql stable security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); begin if p_irmao is not null and p_irmao<>i then perform app.exige_adm(); i:=p_irmao; end if;
 return query select 'evento'::text,e.id,e.nome,e.data,count(*)::int,count(*)*app.valor_cota(e),bool_and(v.informado_em is not null) from public.eventos e join public.participacoes p on p.evento_id=e.id join public.participacoes_privado v on v.participacao_id=p.id
  where app.cobravel(e) and p.resposta in ('SA','A') and v.pago_em is null and not v.na_conta and (p.irmao_id=i or (p.anfitriao_id=i and v.pagador='anfitriao')) group by e.id
 union all select 'fatura'::text,f.id,'Fatura de '||to_char(f.competencia,'MM/YYYY'),f.vencimento,1,f.valor,f.informado_em is not null from public.faturas f where f.irmao_id=i and f.pago_em is null order by 4; end $$;

create function public.informar_pagamento(p_tipo text,p_id uuid) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); begin
 if p_tipo='fatura' then update public.faturas set informado_em=now() where id=p_id and irmao_id=i and pago_em is null;
 elsif p_tipo='evento' then update public.participacoes_privado v set informado_em=now() from public.participacoes p, public.eventos e where p.id=v.participacao_id and e.id=p.evento_id and e.id=p_id and app.cobravel(e) and p.resposta in ('SA','A') and v.pago_em is null and not v.na_conta and (p.irmao_id=i or (p.anfitriao_id=i and v.pagador='anfitriao'));
 else raise exception 'Tipo inválido.'; end if; if not found then raise exception 'Não há valor em aberto.'; end if; end $$;

create function public.votar(p_opcao uuid) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); v uuid; begin
 select t.id into v from public.votacoes t join public.votacao_opcoes o on o.votacao_id=t.id where o.id=p_opcao and t.aberta and t.ate>=app.hoje(); if v is null then raise exception 'Esta votação está encerrada.'; end if;
 insert into public.votos(votacao_id,irmao_id,opcao_id) values (v,i,p_opcao) on conflict(votacao_id,irmao_id) do update set opcao_id=excluded.opcao_id; end $$;
create function public.resultado_votacao(p_votacao uuid) returns table(opcao_id uuid,votos int) language plpgsql stable security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); begin
 if not app.e_adm() and exists(select 1 from public.votacoes t where t.id=p_votacao and t.aberta and t.ate>=app.hoje()) and not exists(select 1 from public.votos x where x.votacao_id=p_votacao and x.irmao_id=i) then raise exception 'O resultado aparece depois do seu voto.'; end if;
 return query select o.id,count(x.irmao_id)::int from public.votacao_opcoes o left join public.votos x on x.opcao_id=o.id where o.votacao_id=p_votacao group by o.id; end $$;
create function public.avaliar(p_evento uuid,p_nota int) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); begin
 if not exists(select 1 from public.eventos e join public.participacoes p on p.evento_id=e.id join public.participacoes_privado v on v.participacao_id=p.id where e.id=p_evento and e.status in ('fechado','encerrado') and p.irmao_id=i and v.veio_agape) then raise exception 'A avaliação é para quem participou do ágape.'; end if;
 insert into public.avaliacoes_feitas values (p_evento,i) on conflict do nothing; if not found then raise exception 'Você já avaliou este ágape.'; end if;
 insert into public.avaliacoes_notas(evento_id,nota) values (p_evento,p_nota); end $$;
create function public.media_avaliacoes() returns table(evento_id uuid,media numeric,quantidade int) language plpgsql stable security definer set search_path='' as $$ begin perform app.exige_adm();
 return query select n.evento_id,round(avg(n.nota),1),count(*)::int from public.avaliacoes_notas n group by n.evento_id having count(*)>=3; end $$;
create function public.frequencia(p_ano int default null) returns table(irmao_id uuid,sessoes int,total_sessoes int,agapes int,total_agapes int) language plpgsql stable security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); a boolean:=app.e_adm(); y int:=coalesce(p_ano,extract(year from app.hoje())::int); begin
 return query with ev as (select e.id,e.sessao_grau is not null s from public.eventos e where e.status in ('fechado','encerrado') and e.data<=app.hoje() and extract(year from e.data)=y)
 select m.id,count(*) filter(where v.veio_sessao)::int,count(*) filter(where ev.s)::int,count(*) filter(where v.veio_agape)::int,count(ev.id)::int from public.irmaos m left join ev on true left join public.participacoes p on p.evento_id=ev.id and p.irmao_id=m.id left join public.participacoes_privado v on v.participacao_id=p.id where m.ativo and (a or m.id=i) group by m.id; end $$;

-- administradores
create function public.abrir_evento(p_evento uuid) returns void language plpgsql security definer set search_path='' as $$ begin perform app.exige_adm(); update public.eventos set status='aberto' where id=p_evento and status='rascunho'; if not found then raise exception 'O evento não está em rascunho.'; end if; end $$;
create function public.fechar_lista(p_evento uuid) returns numeric language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); e public.eventos:=app.trava(p_evento); n int; t numeric; q numeric; begin
 if e.status<>'aberto' then raise exception 'A lista não está aberta.'; end if;
 select count(*) into n from public.participacoes where evento_id=e.id and resposta in ('SA','A'); q:=app.valor_cota(e);
 if e.cobranca='rateado' then select coalesce(sum(valor),0) into t from public.evento_despesas where evento_id=e.id; if n=0 then raise exception 'Ninguém confirmou o ágape.'; end if; if t=0 then raise exception 'Lance as despesas antes de fechar o rateio.'; end if; q:=ceil(t*100/n)/100; end if;
 update public.eventos set status='fechado',cota=q where id=e.id; return q; end $$;
create function public.incluir_irmao(p_evento uuid,p_irmao uuid,p_resposta text) returns uuid language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); e public.eventos:=app.trava(p_evento); r uuid; begin
 if e.status not in ('aberto','fechado') then raise exception 'O evento não aceita inclusões.'; end if; perform app.confere_resposta(e,p_resposta);
 if exists(select 1 from public.participacoes where evento_id=e.id and irmao_id=p_irmao and resposta<>'N') then raise exception 'O irmão já está na lista.'; end if;
 if e.status='aberto' and p_resposta in ('SA','A') then perform app.confere_vaga(e); end if;
 insert into public.participacoes(evento_id,irmao_id,resposta) values (e.id,p_irmao,p_resposta) on conflict(evento_id,irmao_id) do update set resposta=excluded.resposta,criado_em=clock_timestamp() returning id into r;
 if e.status='fechado' then update public.participacoes_privado set veio_sessao=p_resposta in ('S','SA'),veio_agape=p_resposta in ('A','SA') where participacao_id=r; end if; return r; end $$;
create function public.baixar_participacoes(p_ids uuid[]) returns numeric language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); x record; t numeric:=0; q numeric; begin
 for x in select v.participacao_id id,e as ev,coalesce(m.nome,p.convidado_nome) nome from public.participacoes_privado v join public.participacoes p on p.id=v.participacao_id join public.eventos e on e.id=p.evento_id left join public.irmaos m on m.id=p.irmao_id where v.participacao_id=any(p_ids) and v.pago_em is null and not v.na_conta and v.pagador<>'loja' and p.resposta in ('SA','A') and app.cobravel(e) for update of v loop
  q:=app.valor_cota(x.ev); update public.participacoes_privado set pago_em=now(),valor_pago=q where participacao_id=x.id;
  insert into public.caixa(descricao,valor,categoria,evento_id,criado_por) values ('Pix '||(x.ev).nome||': '||x.nome,q,'refeicoes',(x.ev).id,a); t:=t+q; end loop;
 if t=0 then raise exception 'Não há valor em aberto.'; end if; return t; end $$;
create function public.lancar_agape_na_conta(p_participacao uuid) returns uuid language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); p public.participacoes; v public.participacoes_privado; e public.eventos; l uuid; dono uuid; begin
 select * into p from public.participacoes where id=p_participacao; if not found then raise exception 'Participação não encontrada.'; end if; e:=app.trava(p.evento_id); select * into v from public.participacoes_privado where participacao_id=p.id for update;
 dono:=case when p.irmao_id is not null then p.irmao_id when v.pagador='anfitriao' then p.anfitriao_id end;
 if e.status<>'fechado' or e.cobranca='gratuito' or p.resposta not in ('SA','A') or v.pago_em is not null or v.na_conta or dono is null then raise exception 'Este valor não pode ir para a conta corrente.'; end if;
 update public.participacoes_privado set na_conta=true where participacao_id=p.id;
 insert into public.lancamentos(irmao_id,tipo,participacao_id,quantidade,descricao,valor,criado_por) values (dono,'agape',p.id,1,e.nome||' de '||to_char(e.data,'DD/MM')||coalesce(' ('||p.convidado_nome||')',''),app.valor_cota(e),a) returning id into l; return l; end $$;
create function public.registrar_reembolso(p_evento uuid) returns numeric language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); e public.eventos:=app.trava(p_evento); t numeric; begin
 select count(*)*app.valor_cota(e) into t from public.participacoes p join public.participacoes_privado v on v.participacao_id=p.id where p.evento_id=e.id and v.pagador='loja' and p.resposta in ('SA','A');
 if e.status<>'fechado' or e.reembolso_em is not null or t=0 then raise exception 'Não há reembolso a registrar.'; end if;
 update public.eventos set reembolso_em=now() where id=e.id; insert into public.caixa(descricao,valor,categoria,evento_id,criado_por) values ('Reembolso da Loja: '||e.nome,t,'refeicoes',e.id,a); return t; end $$;
create function public.encerrar_evento(p_evento uuid) returns void language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); e public.eventos:=app.trava(p_evento); begin
 if e.status<>'fechado' then raise exception 'Feche a lista antes de encerrar.'; end if;
 if e.cobranca<>'gratuito' then
  if exists(select 1 from public.participacoes p join public.participacoes_privado v on v.participacao_id=p.id where p.evento_id=e.id and p.resposta in ('SA','A') and v.pagador<>'loja' and v.pago_em is null and not v.na_conta) then raise exception 'Há pendentes: dê baixa ou lance na conta corrente.'; end if;
  if e.reembolso_em is null and exists(select 1 from public.participacoes p join public.participacoes_privado v on v.participacao_id=p.id where p.evento_id=e.id and p.resposta in ('SA','A') and v.pagador='loja') then raise exception 'Registre antes o reembolso da Loja.'; end if; end if;
 update public.eventos set status='encerrado' where id=e.id; end $$;
create function public.registrar_despesa(p_evento uuid,p_descricao text,p_valor numeric) returns uuid language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); e public.eventos:=app.trava(p_evento); r uuid; begin
 if e.status='encerrado' then raise exception 'O evento já foi encerrado.'; end if;
 insert into public.evento_despesas(evento_id,descricao,valor) values (e.id,p_descricao,p_valor) returning id into r; insert into public.caixa(descricao,valor,categoria,evento_id,criado_por) values (p_descricao||': '||e.nome,-p_valor,'refeicoes',e.id,a); return r; end $$;
create function public.registrar_saldo_inicial(p_valor numeric) returns void language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); begin if exists(select 1 from public.caixa where categoria='saldo') then raise exception 'O saldo inicial já foi informado.'; end if; insert into public.caixa(descricao,valor,categoria,criado_por) values ('Saldo inicial',p_valor,'saldo',a); end $$;
create function public.repor_bebida(p_bebida uuid,p_quantidade int,p_custo numeric) returns void language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); n text; begin
 if p_quantidade is null or p_quantidade<1 or p_custo is null or p_custo<0 then raise exception 'Quantidade ou custo inválido.'; end if;
 update public.bebidas set estoque=estoque+p_quantidade where id=p_bebida returning nome into n; if n is null then raise exception 'Bebida não encontrada.'; end if;
 update public.bebidas_custo set custo=p_custo where bebida_id=p_bebida; insert into public.estoque_movimentos(bebida_id,tipo,quantidade,custo_unitario,criado_por) values (p_bebida,'compra',p_quantidade,p_custo,a);
 if round(p_quantidade*p_custo,2)>0 then insert into public.caixa(descricao,valor,categoria,criado_por) values ('Compra: '||p_quantidade||' × '||n,-p_quantidade*p_custo,'geladeira',a); end if; end $$;
create function public.contar_bebida(p_bebida uuid,p_contado int) returns int language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); d int; begin
 select p_contado-estoque into d from public.bebidas where id=p_bebida for update; if d is null then raise exception 'Bebida ou quantidade inválida.'; end if;
 update public.bebidas set estoque=p_contado where id=p_bebida; insert into public.estoque_movimentos(bebida_id,tipo,quantidade,custo_unitario,criado_por) select p_bebida,'contagem',d,custo,a from public.bebidas_custo where bebida_id=p_bebida; return d; end $$;
create function public.gerar_faturas(p_competencia date default null) returns int language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); c date:=date_trunc('month',coalesce(p_competencia,app.hoje()))::date; x record; f uuid; n int:=0; dv int; begin
 lock table public.lancamentos in share row exclusive mode; select dia_vencimento into dv from public.configuracao;
 for x in select irmao_id,sum(valor) t from public.lancamentos where fatura_id is null and (criado_em at time zone 'America/Sao_Paulo')<c+interval '1 month' group by irmao_id having sum(valor)>0 loop
  insert into public.faturas(irmao_id,competencia,valor,vencimento) values (x.irmao_id,c,x.t,(c+interval '1 month')::date+dv-1) returning id into f;
  update public.lancamentos set fatura_id=f where irmao_id=x.irmao_id and fatura_id is null and (criado_em at time zone 'America/Sao_Paulo')<c+interval '1 month'; n:=n+1; end loop; return n; end $$;
create function public.baixar_fatura(p_fatura uuid) returns void language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); f public.faturas; g numeric; n text; begin
 select * into f from public.faturas where id=p_fatura and pago_em is null for update; if not found then raise exception 'Fatura não encontrada ou já paga.'; end if;
 update public.faturas set pago_em=now() where id=f.id; select nome into n from public.irmaos where id=f.irmao_id;
 select coalesce(sum(valor),0) into g from public.lancamentos where fatura_id=f.id and participacao_id is not null;
 if g<>0 then insert into public.caixa(descricao,valor,categoria,fatura_id,criado_por) values ('Ágape via fatura: '||n,g,'refeicoes',f.id,a); end if;
 if f.valor-g<>0 then insert into public.caixa(descricao,valor,categoria,fatura_id,criado_por) values ('Fatura de bebidas: '||n,f.valor-g,'geladeira',f.id,a); end if; end $$;

do $$ declare f regprocedure; begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prokind='f' and pg_get_userbyid(p.proowner)=current_user loop
  execute format('revoke all on function %s from public, anon',f); execute format('grant execute on function %s to authenticated',f); end loop; end $$;
revoke execute on all functions in schema app from public;
