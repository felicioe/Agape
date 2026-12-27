-- Relatório de interstício do GOSC lido no aparelho do administrador. O banco confere de novo se o detalhe soma o resumo.
create function public.gravar_intersticio(p_ref date, p_itens jsonb) returns integer language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); j jsonb; m uuid; n int:=0; g text; begin
 if p_ref is null or p_ref>app.hoje() then raise exception 'Data do relatório inválida.'; end if;
 if coalesce(jsonb_array_length(p_itens),0) not between 1 and 200 then raise exception 'O relatório não tem irmãos.'; end if;
 for j in select x from jsonb_array_elements(p_itens) x loop
  select p.irmao_id into m from public.irmaos_privado p join public.irmaos i on i.id=p.irmao_id and i.ativo where p.cim=j->>'cim'; if not found then continue; end if; g:=j->>'grau';
  if exists(select 1 from public.intersticio where irmao_id=m and referencia>p_ref) then raise exception 'Já existe um relatório mais novo que este.'; end if;
  if (select count(*) filter(where (e->>'p')::boolean and not (e->>'c')::boolean and e->>'g'=g) from jsonb_array_elements(j->'detalhe') e)<>(j->>'sessoes')::int or (select count(*) filter(where (e->>'p')::boolean and (e->>'c')::boolean) from jsonb_array_elements(j->'detalhe') e)<>(j->>'camara')::int then raise exception 'As sessões do CIM % não batem com o resumo.',j->>'cim'; end if;
  insert into public.intersticio(irmao_id,grau,desde,referencia,qtd,presencas,sessoes,camara,meta_freq,meta_sessoes,meta_meses,detalhe)
  values (m,g,(j->>'desde')::date,p_ref,(j->>'qtd')::int,(j->>'presencas')::int,(j->>'sessoes')::int,(j->>'camara')::int,(j->>'meta_freq')::int,(j->>'meta_sessoes')::int,(j->>'meta_meses')::int,
   (select jsonb_agg(jsonb_build_object('d',e->>'d','h',left(e->>'h',5),'n',left(e->>'n',200),'g',e->>'g','c',(e->>'c')::boolean,'p',(e->>'p')::boolean)) from jsonb_array_elements(j->'detalhe') e))
  on conflict (irmao_id) do update set grau=excluded.grau,desde=excluded.desde,referencia=excluded.referencia,qtd=excluded.qtd,presencas=excluded.presencas,sessoes=excluded.sessoes,camara=excluded.camara,meta_freq=excluded.meta_freq,meta_sessoes=excluded.meta_sessoes,meta_meses=excluded.meta_meses,detalhe=excluded.detalhe;
  n:=n+1; end loop;
 if n=0 then raise exception 'Nenhum CIM do relatório está no cadastro.'; end if; return n; end $$;
revoke all on function public.gravar_intersticio(date,jsonb) from public, anon; grant execute on function public.gravar_intersticio(date,jsonb) to authenticated;
notify pgrst,'reload schema';
