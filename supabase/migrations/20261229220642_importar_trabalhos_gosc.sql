-- Trabalhos trazidos da biblioteca do GOSC: guardam a data e o grau de lá e não entram na fila de apresentação.
alter table public.trabalhos add column gosc_em date;
create unique index trabalhos_gosc_unico on public.trabalhos(irmao_id,grau,lower(titulo)) where gosc_em is not null;
create or replace function app.grau_do_trabalho() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if new.gosc_em is null then select case when grau='Mestre Instalado' then 'Mestre' else coalesce(grau,'Aprendiz') end into new.grau from public.irmaos where id=new.irmao_id; end if;
 if new.arquivo<>new.irmao_id::text||'/'||new.id::text||'.pdf' then raise exception 'Arquivo inválido.'; end if; return new; end $$;
create function public.importar_trabalho(p_id uuid, p_irmao uuid, p_titulo text, p_grau text, p_data date) returns boolean language plpgsql security definer set search_path='' as $$
declare n int; begin
 perform app.exige('eventos');
 if not exists(select 1 from public.irmaos where id=p_irmao) then raise exception 'Irmão não encontrado.'; end if;
 if p_data is null or p_data>app.hoje() then raise exception 'Data inválida.'; end if;
 if not exists(select 1 from storage.objects where bucket_id='trabalhos' and name=p_irmao::text||'/'||p_id::text||'.pdf') then raise exception 'O arquivo não foi recebido.'; end if;
 insert into public.trabalhos(id,irmao_id,titulo,grau,arquivo,gosc_em) values (p_id,p_irmao,btrim(p_titulo),p_grau,p_irmao::text||'/'||p_id::text||'.pdf',p_data) on conflict do nothing;
 get diagnostics n=row_count; return n>0; end $$;
revoke all on function public.importar_trabalho(uuid,uuid,text,text,date) from public, anon; grant execute on function public.importar_trabalho(uuid,uuid,text,text,date) to authenticated;
-- O irmão não exclui o que veio do GOSC; quem cuida dos eventos pode desfazer a importação.
alter policy excluir on public.trabalhos using ((irmao_id=(select app.eu()) and apresentado_em is null and gosc_em is null and not exists(select 1 from public.evento_trabalhos t where t.trabalho_id=trabalhos.id)) or (gosc_em is not null and (select app.pode('eventos'))));
create policy trabalho_importar on storage.objects for insert to authenticated with check (bucket_id='trabalhos' and (select app.pode('eventos')) and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.pdf$');
create policy trabalho_limpar on storage.objects for delete to authenticated using (bucket_id='trabalhos' and (select app.pode('eventos')) and not exists(select 1 from public.trabalhos t where t.arquivo=objects.name));
notify pgrst,'reload schema';
