create function public.meu_perfil() returns table(id uuid,nome text,grau text,adm boolean,super_adm boolean,chanceler boolean) language sql stable security definer set search_path='' as $$ select i.id,i.nome,i.grau,app.e_adm(),i.super_adm,app.e_chanceler() from public.irmaos i where i.id=app.eu() $$;
revoke all on function public.meu_perfil() from public, anon;
grant execute on function public.meu_perfil() to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('arte','arte',false,3145728,array['image/jpeg','image/png']);
create policy arte_ler on storage.objects for select to authenticated using (bucket_id='arte' and (select app.emite_certificado()));
create policy arte_incluir on storage.objects for insert to authenticated with check (bucket_id='arte' and (select app.e_adm()));
create policy arte_alterar on storage.objects for update to authenticated using (bucket_id='arte' and (select app.e_adm())) with check (bucket_id='arte' and (select app.e_adm()));
