-- O formulário grava estas colunas e faltava a permissão: criar evento dava 403.
grant insert (tem_agape,conta_presenca,certificado), update (tem_agape,conta_presenca,certificado) on public.eventos to authenticated;
