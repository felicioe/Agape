-- Executar após a migração em ambiente local ou de teste.
begin;
do $$
begin
  if has_table_privilege('authenticated','public.irmaos','INSERT')
     or has_table_privilege('authenticated','public.irmaos','UPDATE')
     or has_table_privilege('authenticated','public.irmaos','DELETE')
     or has_any_column_privilege('authenticated','public.irmaos','INSERT')
     or has_any_column_privilege('authenticated','public.irmaos','UPDATE')
     or has_any_column_privilege('authenticated','public.irmaos_privado','INSERT')
     or has_any_column_privilege('authenticated','public.irmaos_privado','UPDATE') then
    raise exception 'Escrita direta no cadastro ainda concedida';
  end if;
  if has_function_privilege('anon','public.ficha_irmao(uuid)','EXECUTE')
     or has_function_privilege('anon','public.gravar_irmao(uuid,text,text,text,boolean,boolean,integer,integer,date)','EXECUTE') then
    raise exception 'Função disponível para anon';
  end if;
  if not (select relrowsecurity from pg_class where oid='app.historico_graus'::regclass) then
    raise exception 'Histórico sem RLS';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{}',true);
do $$
begin
  begin
    perform public.ficha_irmao('00000000-0000-0000-0000-000000000000');
    raise exception 'Consulta sem identidade deveria falhar';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.gravar_irmao(null,'Teste','123','Aprendiz',false,true,null,null);
    raise exception 'Gravação sem identidade deveria falhar';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
