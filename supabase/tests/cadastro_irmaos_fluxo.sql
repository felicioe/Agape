-- Somente em homologação. Requer um super administrador ativo com login.
-- Todas as alterações desta transação são revertidas ao final.
begin;
do $$
declare u uuid; c text;
begin
  select user_id into u from public.irmaos where super_adm and ativo and user_id is not null limit 1;
  if u is null then raise exception 'Homologação requer super administrador com login'; end if;
  select n::text into c from generate_series(90000000,90001000) n
    where not exists(select 1 from public.irmaos_privado p where p.cim=n::text) limit 1;
  if c is null then raise exception 'Não há CIM de teste disponível'; end if;
  perform set_config('agape.teste_cim',c,true);
  perform set_config('request.jwt.claim.sub',u::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',u,'role','authenticated')::text,true);
end $$;
set local role authenticated;
do $$
declare id_teste uuid; ficha jsonb; c text := current_setting('agape.teste_cim');
begin
  id_teste := public.gravar_irmao(null,'Cadastro de teste',c,'Aprendiz',false,true,29,2);
  ficha := public.ficha_irmao(id_teste);
  if ficha->>'cim' <> c or jsonb_array_length(ficha->'historico') <> 1 then
    raise exception 'Cadastro ou histórico inicial incorreto';
  end if;
  begin
    perform public.gravar_irmao(null,'Duplicidade de teste',c,'Mestre',false,true,null,null);
    raise exception 'CIM duplicado aceito';
  exception when raise_exception then
    if sqlerrm <> 'Este CIM já está cadastrado.' then raise; end if;
  end;
  begin
    perform public.gravar_irmao(id_teste,'Cadastro de teste',c,'Mestre',false,true,31,2);
    raise exception 'Aniversário inválido aceito';
  exception when raise_exception then
    if sqlerrm <> 'Dia inválido para o mês informado.' then raise; end if;
  end;
  perform public.gravar_irmao(id_teste,'Cadastro de teste',c,'Companheiro',false,true,29,2);
  ficha := public.ficha_irmao(id_teste);
  if ficha->'irmao'->>'grau' <> 'Companheiro' or jsonb_array_length(ficha->'historico') <> 2
    or ficha->'historico'->0->>'anterior' <> 'Aprendiz' then
    raise exception 'Alteração de grau ou histórico incorreto';
  end if;
  perform public.gravar_irmao(id_teste,'Cadastro de teste',c,'Companheiro',false,false,29,2);
  ficha := public.ficha_irmao(id_teste);
  if (ficha->'irmao'->>'ativo')::boolean then raise exception 'Inativação falhou'; end if;
end $$;
rollback;
