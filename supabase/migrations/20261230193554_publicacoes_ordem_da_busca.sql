-- Busca: "lei 176" traz primeiro a Lei 176; "regulamento geral" traz primeiro o que tem esse título.
do $m$ declare f text:=pg_get_functiondef('public.buscar_publicacoes(text,text,text,text,date,date,text,int)'::regprocedure); a text:='p.busca,q,1) end r'; begin
 if strpos(f,a)=0 then raise exception 'Trecho não encontrado.'; end if;
 execute replace(f,a,'p.busca,q,1) end + case when t is null then 0 when p.numero::text=substring(t from ''([0-9]+)$'') and starts_with(lower(t),lower(p.tipo)) then 10 when starts_with(lower(app.sem_acento(p.titulo)),lower(t)) then 5 else 0 end r');
end $m$;
