-- Cadastro de irmãos e histórico de graus. Aplicar primeiro em ambiente de teste.
-- A autorização de cadastro é do super administrador, pois CIM e situação afetam o acesso.
alter table public.irmaos_privado add column if not exists grau_desde date;

create table app.historico_graus (
  id bigint generated always as identity primary key,
  irmao_id uuid not null references public.irmaos(id),
  anterior text,
  atual text not null check (atual in ('Aprendiz','Companheiro','Mestre','Mestre Instalado')),
  data_efetiva date,
  quando timestamptz not null default now(),
  ator uuid references public.irmaos(id)
);
create index on app.historico_graus (irmao_id, quando desc);
alter table app.historico_graus enable row level security;
revoke all on app.historico_graus from public, anon, authenticated;

-- As funções abaixo são a única via de gravação do cadastro.
revoke insert, update, delete on public.irmaos, public.irmaos_privado from authenticated;
revoke insert(nome,aniv_dia,aniv_mes,adm,ativo,cargo,grau,filiado),
       update(nome,aniv_dia,aniv_mes,adm,ativo,cargo,grau,filiado)
       on public.irmaos from authenticated;
drop policy if exists adm_inclui on public.irmaos;
drop policy if exists adm_altera on public.irmaos;
drop policy if exists adm_exclui on public.irmaos;
drop policy if exists adm_inclui on public.irmaos_privado;
drop policy if exists adm_altera on public.irmaos_privado;
drop policy if exists adm_exclui on public.irmaos_privado;

create function public.ficha_irmao(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare i public.irmaos; c text; d date; h jsonb;
begin
  if not app.e_super() then
    raise exception 'Só o super administrador consulta este cadastro.' using errcode='42501';
  end if;
  select * into i from public.irmaos where id=p_id;
  if not found then raise exception 'Irmão não encontrado.'; end if;
  select cim,grau_desde into c,d from public.irmaos_privado where irmao_id=p_id;
  select coalesce(jsonb_agg(to_jsonb(x) order by x.quando desc, x.id desc),'[]'::jsonb)
    into h from (select id,anterior,atual,quando,ator,data_efetiva from app.historico_graus where irmao_id=p_id) x;
  return jsonb_build_object('irmao',to_jsonb(i),'cim',c,'grau_desde',d,'historico',h);
end $$;

create function public.gravar_irmao(
  p_id uuid, p_nome text, p_cim text, p_grau text, p_filiado boolean,
  p_ativo boolean, p_dia integer, p_mes integer, p_data_grau date default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  a uuid := app.eu();
  v_id uuid := p_id;
  anterior public.irmaos;
  cim_anterior text;
  data_anterior date;
  nome_limpo text := btrim(p_nome);
begin
  if not app.e_super() or a is null then
    raise exception 'Só o super administrador altera o cadastro.' using errcode='42501';
  end if;
  if nome_limpo is null or length(nome_limpo) not between 3 and 120 then
    raise exception 'Informe o nome completo, com 3 a 120 caracteres.';
  end if;
  if p_cim is null or p_cim !~ '^[0-9]{1,8}$' then
    raise exception 'Informe um CIM de até 8 números.';
  end if;
  if p_grau is null or p_grau not in ('Aprendiz','Companheiro','Mestre','Mestre Instalado')
      or p_ativo is null or p_filiado is null then
    raise exception 'Informe grau e situação válidos.';
  end if;
  if p_data_grau is not null and p_data_grau > app.hoje() then
    raise exception 'A data do grau não pode estar no futuro.';
  end if;
  if (p_dia is null) <> (p_mes is null) then
    raise exception 'Informe dia e mês do aniversário ou deixe ambos vazios.';
  end if;
  if p_mes is not null then
    if p_mes not between 1 and 12 or p_dia not between 1 and 31 then
      raise exception 'Aniversário inválido.';
    end if;
    if p_dia > extract(day from (make_date(2000,p_mes,1) + interval '1 month - 1 day')) then
      raise exception 'Dia inválido para o mês informado.';
    end if;
  end if;
  if p_id is null then
    insert into public.irmaos(nome,grau,filiado,ativo,aniv_dia,aniv_mes)
      values(nome_limpo,p_grau,p_filiado,p_ativo,p_dia,p_mes) returning id into v_id;
  else
    select * into anterior from public.irmaos where id=p_id for update;
    if not found then raise exception 'Irmão não encontrado.'; end if;
    if not p_ativo and (p_id=a or anterior.super_adm or app.irmao_adm(p_id)
      or exists(select 1 from public.gestoes where irmao_id=p_id and fim >= app.hoje())) then
      raise exception 'Não é possível inativar o próprio acesso ou alguém com cargo atual ou futuro.';
    end if;
    select cim,grau_desde into cim_anterior,data_anterior from public.irmaos_privado where irmao_id=p_id;
    update public.irmaos set nome=nome_limpo,grau=p_grau,filiado=p_filiado,
      ativo=p_ativo,aniv_dia=p_dia,aniv_mes=p_mes where id=p_id;
    if cim_anterior is distinct from p_cim or not p_ativo then
      delete from app.acesso where irmao_id=p_id;
    end if;
  end if;
  insert into public.irmaos_privado(irmao_id,cim,grau_desde) values(v_id,p_cim,p_data_grau)
    on conflict(irmao_id) do update set cim=excluded.cim,grau_desde=excluded.grau_desde;
  if p_id is null or anterior.grau is distinct from p_grau or data_anterior is distinct from p_data_grau then
    insert into app.historico_graus(irmao_id,anterior,atual,ator,data_efetiva)
      values(v_id,anterior.grau,p_grau,a,p_data_grau);
  end if;
  if p_id is not null and cim_anterior is distinct from p_cim then
    insert into public.auditoria(quem,tabela,acao,depois)
      values(a,'irmaos_privado','CIM_ALTERADO',jsonb_build_object('irmao_id',v_id));
  end if;
  return v_id;
exception when unique_violation then
  raise exception 'Este CIM já está cadastrado.';
end $$;

revoke all on function public.ficha_irmao(uuid),
  public.gravar_irmao(uuid,text,text,text,boolean,boolean,integer,integer,date) from public, anon, authenticated;
grant execute on function public.ficha_irmao(uuid),
  public.gravar_irmao(uuid,text,text,text,boolean,boolean,integer,integer,date) to authenticated;
