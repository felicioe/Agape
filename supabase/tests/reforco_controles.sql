-- Executar somente depois da migração, em homologação.
-- Verifica permissões sem alterar dados de negócio.
begin;
do $$
begin
  if has_function_privilege('authenticated','public.liberar_senha_inicial(text)','EXECUTE')
    or has_function_privilege('authenticated','public.senha_provisoria()','EXECUTE')
    or has_function_privilege('authenticated','public.redefinir_senha(uuid)','EXECUTE') then
    raise exception 'Senha coletiva ainda disponível';
  end if;
  if has_function_privilege('anon','public.limitar_pedido_auth(text,text)','EXECUTE')
    or has_function_privilege('authenticated','public.limitar_pedido_auth(text,text)','EXECUTE') then
    raise exception 'Limitador exposto ao cliente';
  end if;
  if has_any_column_privilege('authenticated','public.votacoes','UPDATE')
    or has_any_column_privilege('authenticated','public.votacao_opcoes','UPDATE')
    or has_table_privilege('authenticated','public.votacoes','DELETE')
    or has_table_privilege('authenticated','public.votacao_opcoes','DELETE') then
    raise exception 'Enquete editável diretamente';
  end if;
  if has_column_privilege('authenticated','public.participacoes_privado','veio_agape','UPDATE')
    or has_column_privilege('authenticated','public.participacoes_privado','veio_sessao','UPDATE') then
    raise exception 'Presença editável diretamente';
  end if;
  if not has_function_privilege('authenticated','public.marcar_presenca_agape(uuid,boolean)','EXECUTE')
    or not has_function_privilege('authenticated','public.encerrar_enquete(uuid)','EXECUTE') then
    raise exception 'RPC de operação indisponível';
  end if;
  if not exists(select 1 from pg_indexes where schemaname='public' and indexname='caixa_saldo_inicial_unico') then
    raise exception 'Índice de saldo inicial ausente';
  end if;
  if not (select relrowsecurity from pg_class where oid='app.limites_auth'::regclass) then
    raise exception 'RLS do limitador desativada';
  end if;
end $$;
rollback;
