-- Alerta para quem entrou na divisão de uma garrafa. O texto é editável em mensagens_push.
insert into public.mensagens_push(chave,ordem,titulo,texto,padrao_titulo,padrao_texto,variaveis) values ('divisao',8,'Bebida dividida com você','{quem} dividiu {bebida}. A sua parte, de {valor}, foi para a sua conta.','Bebida dividida com você','{quem} dividiu {bebida}. A sua parte, de {valor}, foi para a sua conta.',array['quem','bebida','valor']);

create function app.aviso_divisao(p_rateio uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('ids',(select jsonb_agg(l.irmao_id) from public.lancamentos l where l.rateio=p_rateio and l.tipo='bebida' and l.irmao_id<>l.criado_por),
  'm',(select jsonb_build_object('titulo',app.preenche(g.titulo,x.v),'texto',app.preenche(g.texto,x.v),'tag',p_rateio::text,'tela','conta') from public.mensagens_push g where g.chave='divisao'))
 from (select jsonb_build_object('quem','Ir∴ '||min(i.nome),'bebida',min(b.nome),'valor','R$ '||replace(to_char(min(l.valor),'FM999990.00'),'.',',')) v from public.lancamentos l join public.irmaos i on i.id=l.criado_por join public.bebidas b on b.id=l.bebida_id where l.rateio=p_rateio and l.tipo='bebida' having count(*)>0) x
 where not exists(select 1 from public.lancamentos e where e.rateio=p_rateio and e.tipo='estorno') $$;

do $$ declare f text; n text; begin
 f:=pg_get_functiondef('public.avisos_pegar(text,text,uuid)'::regprocedure);
 n:=replace(f,' elsif p_tipo=''parabens'' then',' elsif p_tipo=''divisao'' then
  v:=app.aviso_divisao(p_alvo); m:=v->''m''; select array_agg(x::uuid) into ids from jsonb_array_elements_text(case when jsonb_typeof(v->''ids'')=''array'' then v->''ids'' else ''[]'' end) x;
 elsif p_tipo=''parabens'' then'); if n=f then raise exception 'avisos_pegar mudou: divisao'; end if; f:=n;
 n:=replace(f,'''evento'',''Sessão e ágape'',','''evento'',''Sessão e ágape'',''quem'',''Ir∴ ''||nome,''bebida'',''Refrigerante 2 L'',''valor'',''R$ 5,00'','); if n=f then raise exception 'avisos_pegar mudou: teste'; end if; execute n;
 f:=pg_get_functiondef('public.dividir_bebida(uuid,uuid[])'::regprocedure); n:=replace(f,' end loop; return r; end',' end loop; perform app.dispara(''divisao'',r); return r; end'); if n=f then raise exception 'dividir_bebida mudou'; end if; execute n;
end $$;
