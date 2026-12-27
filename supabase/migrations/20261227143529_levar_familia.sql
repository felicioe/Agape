create function public.levar_familia(p_evento uuid,p_nomes text[],p_resposta text) returns int language plpgsql security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); l text[]; x text; begin
 select array_agg(btrim(n) order by o) into l from unnest(p_nomes) with ordinality t(n,o) where btrim(n)<>'';
 if l is null then raise exception 'Informe ao menos um nome.'; end if;
 if cardinality(l)>15 then raise exception 'Inclua no máximo 15 pessoas por vez.'; end if;
 if exists(select 1 from unnest(l) n where length(n)>120) then raise exception 'Há um nome longo demais. Escreva um nome por linha.'; end if;
 if (select count(distinct lower(n)) from unnest(l) n)<cardinality(l) then raise exception 'Há nomes repetidos.'; end if;
 select convidado_nome into x from public.participacoes where evento_id=p_evento and anfitriao_id=i and lower(convidado_nome) in (select lower(n) from unnest(l) n) limit 1;
 if x is not null then raise exception '% já está na lista.',x; end if;
 foreach x in array l loop perform public.levar_convidado(p_evento,x,'Não maçom',null,p_resposta); end loop; return cardinality(l); end $$;
revoke all on function public.levar_familia(uuid,text[],text) from public, anon; grant execute on function public.levar_familia(uuid,text[],text) to authenticated;
