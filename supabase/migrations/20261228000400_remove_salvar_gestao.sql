-- Substituída por gravar_gestao e já sem uso no app.
drop function public.salvar_gestao(date,date,date,uuid,uuid,uuid);
notify pgrst,'reload schema';
