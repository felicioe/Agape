create function public.gravar_gestao(p_antigo date,p_inicio date,p_fim date,p_vm uuid,p_chanceler uuid,p_banquetes uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 if not app.e_super() then raise exception 'Só o super administrador cadastra gestões.' using errcode='42501'; end if;
 if p_inicio is null or p_fim is null or p_fim<=p_inicio then raise exception 'O fim precisa ser depois do início.'; end if;
 if p_vm is null or p_chanceler is null or p_banquetes is null or (select count(*) from public.irmaos where ativo and id in (p_vm,p_chanceler,p_banquetes))<>(select count(distinct x) from unnest(array[p_vm,p_chanceler,p_banquetes]) x) then raise exception 'Informe os três cargos.'; end if;
 if exists(select 1 from public.gestoes where inicio is distinct from p_antigo and daterange(inicio,fim,'[]') && daterange(p_inicio,p_fim,'[]')) then raise exception 'Este período já pertence a outra gestão.'; end if;
 delete from public.gestoes where inicio=p_antigo;
 insert into public.gestoes(cargo,irmao_id,inicio,fim) values ('Venerável Mestre',p_vm,p_inicio,p_fim),('Chanceler',p_chanceler,p_inicio,p_fim),('Mestre de Banquetes',p_banquetes,p_inicio,p_fim); end $$;
revoke all on function public.gravar_gestao(date,date,date,uuid,uuid,uuid) from public, anon; grant execute on function public.gravar_gestao(date,date,date,uuid,uuid,uuid) to authenticated;

create table public.trabalhos(id uuid primary key default gen_random_uuid(), irmao_id uuid not null default app.eu() references public.irmaos(id), titulo text not null check (btrim(titulo)<>'' and length(titulo)<=160), grau text not null default 'Aprendiz' check (grau in ('Aprendiz','Companheiro','Mestre')), arquivo text not null, apresentado_em date, criado_em timestamptz not null default now());
create index on public.trabalhos(irmao_id);
alter table public.evento_trabalhos add trabalho_id uuid references public.trabalhos(id) on delete set null; create index on public.evento_trabalhos(trabalho_id);
alter table public.trabalhos enable row level security; revoke all on public.trabalhos from anon, authenticated;
grant select, delete, insert(id,titulo,arquivo), update(titulo,grau,apresentado_em) on public.trabalhos to authenticated;
create function app.grau_do_trabalho() returns trigger language plpgsql security definer set search_path='' as $$ begin
 select case when grau='Mestre Instalado' then 'Mestre' else coalesce(grau,'Aprendiz') end into new.grau from public.irmaos where id=new.irmao_id;
 if new.arquivo<>new.irmao_id::text||'/'||new.id::text||'.pdf' then raise exception 'Arquivo inválido.'; end if; return new; end $$;
create trigger grau before insert on public.trabalhos for each row execute function app.grau_do_trabalho(); revoke all on function app.grau_do_trabalho() from public;
create policy ler on public.trabalhos for select to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm()));
create policy incluir on public.trabalhos for insert to authenticated with check (irmao_id=(select app.eu()));
create policy adm_altera on public.trabalhos for update to authenticated using ((select app.e_adm())) with check ((select app.e_adm()));
create policy excluir on public.trabalhos for delete to authenticated using (irmao_id=(select app.eu()) and apresentado_em is null and not exists(select 1 from public.evento_trabalhos t where t.trabalho_id=trabalhos.id));
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('trabalhos','trabalhos',false,15728640,array['application/pdf']);
create policy trabalho_ler on storage.objects for select to authenticated using (bucket_id='trabalhos' and ((storage.foldername(name))[1]=(select app.eu())::text or (select app.e_adm())));
create policy trabalho_incluir on storage.objects for insert to authenticated with check (bucket_id='trabalhos' and (storage.foldername(name))[1]=(select app.eu())::text);
create policy trabalho_excluir on storage.objects for delete to authenticated using (bucket_id='trabalhos' and (storage.foldername(name))[1]=(select app.eu())::text and not exists(select 1 from public.trabalhos t where t.arquivo=name));
