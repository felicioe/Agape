-- os parabéns saem em nome dos Irmãos da Loja
do $$ declare d text:=pg_get_functiondef('app.parabens(uuid,date)'::regprocedure); n text; begin
 n:=replace(d,'dos Irmãos da Cavaleiros de Adonhiram nº 204.','dos Irmãos da Loja Cavaleiros de Adonhiram 204.');
 if n=d then raise exception 'assinatura não encontrada'; end if; execute n; end $$;
