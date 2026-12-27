alter table public.eventos add descricao text check (length(descricao)<=1000), add convite_arquivo text;
grant insert(descricao,convite_arquivo), update(descricao,convite_arquivo) on public.eventos to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('convites','convites',false,10485760,array['image/jpeg','application/pdf']);
create policy convite_ler on storage.objects for select to authenticated using (bucket_id='convites' and (select app.eu()) is not null);
create policy convite_incluir on storage.objects for insert to authenticated with check (bucket_id='convites' and (select app.e_adm()));
create policy convite_excluir on storage.objects for delete to authenticated using (bucket_id='convites' and (select app.e_adm()));
