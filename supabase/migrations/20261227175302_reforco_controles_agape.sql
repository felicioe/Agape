-- Revisão de controles do Ágape. Validar em homologação antes da produção.
-- Sem exclusão de registros financeiros ou de votos existentes.

-- Um JWT revogado não deve manter acesso aos dados do app até sua expiração.
create or replace function app.eu() returns uuid
language sql stable security definer set search_path='' as $$
  select i.id from public.irmaos i
  where i.user_id=auth.uid() and i.ativo
    and exists(select 1 from auth.sessions s
      where s.user_id=i.user_id and s.id::text=(auth.jwt()->>'session_id'))
$$;
create or replace function app.e_super() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.irmaos where id=app.eu() and super_adm)
$$;

-- Os códigos individuais existentes continuam válidos. Novas liberações coletivas são bloqueadas.
revoke execute on function public.liberar_senha_inicial(text),public.senha_provisoria(),public.redefinir_senha(uuid)
  from public, anon, authenticated;
grant execute on function public.gerar_codigo_acesso(uuid) to authenticated;
-- O código compartilhado deixa de ser aceito também nas funções internas.
create or replace function app.codigo_ok(p_irmao uuid,p_codigo text) returns boolean
language sql stable security definer set search_path='' as $$
  select coalesce(p_codigo ~ '^[0-9A-Fa-f]{10}$',false) and exists(
    select 1 from app.acesso where irmao_id=p_irmao and codigo_expira>now()
      and codigo_hash=encode(extensions.digest(upper(btrim(p_codigo)),'sha256'),'hex'))
$$;

-- Janela curta para as funções de autenticação. Não armazena endereço IP em claro.
create table app.limites_auth (
  rota text not null, chave text not null, janela timestamptz not null,
  quantidade integer not null, primary key(rota,chave,janela)
);
alter table app.limites_auth enable row level security;
create index limites_auth_janela on app.limites_auth(janela);
revoke all on app.limites_auth from public,anon,authenticated;
create function public.limitar_pedido_auth(p_rota text,p_origem text) returns boolean
language plpgsql security definer set search_path='' as $$
declare
  j timestamptz := date_trunc('minute',now());
  k text; n integer; global_n integer; origem_n integer;
begin
  if p_rota not in ('acesso','biometria') or p_rota is null then return false; end if;
  insert into app.limites_auth as l(rota,chave,janela,quantidade) values(p_rota,'global',j,1)
    on conflict(rota,chave,janela) do update set quantidade=least(l.quantidade+1,301)
    returning quantidade into global_n;
  if global_n>300 then return false; end if;
  if coalesce(p_origem,'')<>'' then
    k := encode(extensions.hmac(left(p_origem,200),(select valor from app.segredo),'sha256'),'hex');
    insert into app.limites_auth as l(rota,chave,janela,quantidade) values(p_rota,k,j,1)
      on conflict(rota,chave,janela) do update set quantidade=least(l.quantidade+1,41)
      returning quantidade into origem_n;
    if origem_n>40 then return false; end if;
  end if;
  -- Limpeza limitada às janelas antigas, sem dados de identidade.
  if random()<0.01 then delete from app.limites_auth where janela<j-interval '1 day'; end if;
  return true;
end $$;
revoke all on function public.limitar_pedido_auth(text,text) from public,anon,authenticated;
grant execute on function public.limitar_pedido_auth(text,text) to service_role;

-- A abertura e o encerramento passam pelas RPCs. As opções não são editadas após criação.
revoke insert,update,delete on public.votacoes,public.votacao_opcoes from authenticated;
revoke insert(aberta,ate,criado_em,id,multipla,tipo,titulo),
       update(aberta,ate,criado_em,id,multipla,tipo,titulo) on public.votacoes from authenticated;
revoke insert(icone,id,nome,ordem,pratos,votacao_id),
       update(icone,id,nome,ordem,pratos,votacao_id) on public.votacao_opcoes from authenticated;
create function public.encerrar_enquete(p_votacao uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform app.exige_adm();
  update public.votacoes set aberta=false where id=p_votacao and aberta;
  if not found then raise exception 'Enquete não encontrada ou já encerrada.'; end if;
end $$;
revoke all on function public.encerrar_enquete(uuid) from public,anon,authenticated;
grant execute on function public.encerrar_enquete(uuid) to authenticated;
create or replace function public.resultado_votacao(p_votacao uuid)
returns table(opcao_id uuid,votos integer)
language plpgsql stable security definer set search_path='' as $$
begin
  perform app.exige_irmao();
  if exists(select 1 from public.votacoes where id=p_votacao and aberta and ate>=app.hoje()) then
    raise exception 'O resultado será divulgado após o encerramento.';
  end if;
  return query select o.id,count(v.irmao_id)::int from public.votacao_opcoes o
    left join public.votos v on v.opcao_id=o.id and v.votacao_id=o.votacao_id
    where o.votacao_id=p_votacao group by o.id;
end $$;
-- Mantém o registro de alterações da configuração, sem copiar votos individuais.
create trigger audita after insert or update or delete on public.votacoes
  for each row execute function app.audita();
create trigger audita after insert or update or delete on public.votacao_opcoes
  for each row execute function app.audita();

-- Presença só por funções com autorização e validação da data.
revoke insert,delete,update on public.participacoes_privado from authenticated;
revoke update(pagador,restricao,veio_agape,veio_sessao) on public.participacoes_privado from authenticated;
grant update(pagador,restricao) on public.participacoes_privado to authenticated;
create function public.marcar_presenca_agape(p_participacao uuid,p_veio boolean) returns void
language plpgsql security definer set search_path='' as $$
begin
  perform app.exige_adm();
  if p_veio is null then raise exception 'Informe a presença.'; end if;
  update public.participacoes_privado v set veio_agape=p_veio
    from public.participacoes p join public.eventos e on e.id=p.evento_id
    where v.participacao_id=p.id and p.id=p_participacao
      and p.resposta in ('A','SA') and e.tem_agape and e.data<=app.hoje();
  if not found then raise exception 'A presença só pode ser marcada para participantes a partir do dia do evento.'; end if;
end $$;
revoke all on function public.marcar_presenca_agape(uuid,boolean) from public,anon,authenticated;
grant execute on function public.marcar_presenca_agape(uuid,boolean) to authenticated;
create or replace function app.confere_grau() returns trigger
language plpgsql security definer set search_path='' as $$
declare g text[]:=array['Aprendiz','Companheiro','Mestre','Mestre Instalado']; m text; s text;
begin
  if new.irmao_id is not null and new.resposta in ('S','SA') then
    select grau into m from public.irmaos where id=new.irmao_id and ativo;
    select sessao_grau into s from public.eventos where id=new.evento_id;
    if m is null or s is null or array_position(g,m) is null or array_position(g,s) is null
      or least(array_position(g,m),3)<array_position(g,s) then
      raise exception 'O grau informado não permite participar desta sessão.';
    end if;
  end if;
  return new;
end $$;

-- O índice falha sem apagar dados caso já exista mais de um saldo inicial.
create unique index caixa_saldo_inicial_unico on public.caixa(categoria) where categoria='saldo';
create or replace function public.registrar_saldo_inicial(p_valor numeric) returns void
language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm();
begin
  if p_valor is null or p_valor=0 then raise exception 'Informe um saldo diferente de zero.'; end if;
  insert into public.caixa(descricao,valor,categoria,criado_por) values ('Saldo inicial',p_valor,'saldo',a);
exception when unique_violation then raise exception 'O saldo inicial já foi informado.';
end $$;

-- Registra quais dados privados mudaram, sem copiar CIM ou telefone para a auditoria.
create function app.audita_cadastro_privado() returns trigger
language plpgsql security definer set search_path='' as $$
declare campos text[]:='{}';
begin
  if tg_op='INSERT' then
    campos:=array['cadastro'];
  else
    if new.cim is distinct from old.cim then campos:=array_append(campos,'cim'); end if;
    if new.telefone is distinct from old.telefone then campos:=array_append(campos,'telefone'); end if;
    if new.grau_desde is distinct from old.grau_desde then campos:=array_append(campos,'grau_desde'); end if;
    if cardinality(campos)=0 then return null; end if;
  end if;
  insert into public.auditoria(quem,tabela,acao,depois)
    values(app.eu(),'irmaos_privado',tg_op,jsonb_build_object('irmao_id',new.irmao_id,'campos',campos,'grau_desde',new.grau_desde));
  return null;
end $$;
revoke all on function app.audita_cadastro_privado() from public,anon,authenticated;
create trigger audita_cadastro_privado after insert or update on public.irmaos_privado
  for each row execute function app.audita_cadastro_privado();
