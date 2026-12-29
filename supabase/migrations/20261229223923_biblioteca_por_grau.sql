-- Biblioteca: trabalho publicado (apresentado ou vindo do GOSC) é lido por irmão do quadro com grau igual ou maior. Vale também para administradores. O autor sempre lê o próprio.
create function app.nivel(p_grau text) returns int language sql immutable set search_path='' as $$ select case p_grau when 'Companheiro' then 2 when 'Mestre' then 3 when 'Mestre Instalado' then 3 else 1 end $$;
create function app.tem_grau(p_grau text) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.irmaos i where i.id=app.eu() and i.ativo and app.nivel(i.grau)>=app.nivel(p_grau)) $$;
create function app.apresentado(p_id uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.evento_trabalhos t join public.eventos e on e.id=t.evento_id where t.trabalho_id=p_id and e.status<>'rascunho' and e.data<app.hoje()) $$;
create function app.tem_trabalho(p_arquivo text) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.trabalhos where arquivo=p_arquivo) $$;
grant execute on function app.nivel(text), app.tem_grau(text), app.apresentado(uuid), app.tem_trabalho(text) to authenticated;
alter policy ler on public.trabalhos using (irmao_id=(select app.eu()) or (app.tem_grau(grau) and (gosc_em is not null or (select app.pode('eventos')) or apresentado_em<=(select app.hoje()) or app.apresentado(id))));
-- O arquivo segue a mesma regra da linha; sem linha, só quem está importando enxerga.
alter policy trabalho_ler on storage.objects using (bucket_id='trabalhos' and ((storage.foldername(name))[1]=(select app.eu())::text or exists(select 1 from public.trabalhos t where t.arquivo=objects.name) or ((select app.pode('eventos')) and not app.tem_trabalho(name))));
alter policy trabalho_limpar on storage.objects using (bucket_id='trabalhos' and (select app.pode('eventos')) and not app.tem_trabalho(name));
create index if not exists evento_trabalhos_trabalho on public.evento_trabalhos(trabalho_id);
notify pgrst,'reload schema';
