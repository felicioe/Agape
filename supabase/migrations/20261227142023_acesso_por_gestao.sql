create extension if not exists btree_gist with schema extensions;
alter table public.gestoes alter column fim set not null, add constraint cargo_sem_sobreposicao exclude using gist (cargo with =, daterange(inicio,fim,'[]') with &&);
create function app.tem_cargo(p_irmao uuid,p_cargos text[]) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.gestoes where irmao_id=p_irmao and cargo=any(p_cargos) and app.hoje() between inicio and fim) $$;
create function app.irmao_adm(p_irmao uuid) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.irmaos where id=p_irmao and ativo and (adm or app.tem_cargo(id,array['Venerável Mestre','Mestre de Banquetes']))) $$;
revoke all on function app.tem_cargo(uuid,text[]), app.irmao_adm(uuid) from public;
create or replace function app.e_adm() returns boolean language sql stable security definer set search_path='' as $$ select app.irmao_adm(app.eu()) $$;
create or replace function app.e_chanceler() returns boolean language sql stable security definer set search_path='' as $$ select app.tem_cargo(app.eu(),array['Chanceler']) $$;
create or replace function public.gerar_codigo_acesso(p_irmao uuid) returns text language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); begin
 if not exists(select 1 from public.irmaos where id=p_irmao and ativo) then raise exception 'Irmão não encontrado.'; end if;
 if app.irmao_adm(p_irmao) and not app.e_super() then raise exception 'Só o super administrador libera o acesso de administradores.' using errcode='42501'; end if;
 return app.novo_codigo(p_irmao); end $$;
create or replace function app.protege_papel() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if auth.uid() is null or app.e_super() then if tg_op='DELETE' then return old; end if; return new; end if;
 if tg_op='INSERT' then if new.adm or new.super_adm then raise exception 'Só o super administrador define administradores.' using errcode='42501'; end if; return new; end if;
 if old.super_adm or (tg_op='UPDATE' and (new.adm,new.super_adm) is distinct from (old.adm,old.super_adm)) or (app.irmao_adm(old.id) and (tg_op='DELETE' or new.ativo is distinct from old.ativo)) then raise exception 'Só o super administrador altera administradores.' using errcode='42501'; end if;
 if tg_op='DELETE' then return old; end if; return new; end $$;
-- cargo dá acesso: só o super administrador cadastra gestão
alter policy adm_inclui on public.gestoes with check ((select app.e_super()));
alter policy adm_altera on public.gestoes using ((select app.e_super())) with check ((select app.e_super()));
alter policy adm_exclui on public.gestoes using ((select app.e_super()));
create function public.salvar_gestao(p_antigo date,p_inicio date,p_fim date,p_venerавel uuid,p_chanceler uuid,p_banquetes uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 if not app.e_super() then raise exception 'Só o super administrador cadastra gestões.' using errcode='42501'; end if;
 if p_inicio is null or p_fim is null or p_fim<=p_inicio then raise exception 'O fim precisa ser depois do início.'; end if;
 if exists(select 1 from public.gestoes where inicio is distinct from p_antigo and daterange(inicio,fim,'[]') && daterange(p_inicio,p_fim,'[]')) then raise exception 'Este período já pertence a outra gestão.'; end if;
 if (select count(*) from public.irmaos where ativo and id in (p_venerавel,p_chanceler,p_banquetes))<>(select count(distinct x) from unnest(array[p_venerавel,p_chanceler,p_banquetes]) x) or p_venerавel is null or p_chanceler is null or p_banquetes is null then raise exception 'Informe os três cargos.'; end if;
 delete from public.gestoes where inicio=p_antigo;
 insert into public.gestoes(cargo,irmao_id,inicio,fim) values ('Venerável Mestre',p_venerавel,p_inicio,p_fim),('Chanceler',p_chanceler,p_inicio,p_fim),('Mestre de Banquetes',p_banquetes,p_inicio,p_fim); end $$;
revoke all on function public.salvar_gestao(date,date,date,uuid,uuid,uuid) from public, anon;
grant execute on function public.salvar_gestao(date,date,date,uuid,uuid,uuid) to authenticated;
-- o acesso do Venerável e do Mestre de Banquetes passa a vir da gestão
update public.irmaos i set adm=false where not super_adm and adm and app.tem_cargo(i.id,array['Venerável Mestre','Mestre de Banquetes']);
do $$ declare n int; begin select count(*) into n from public.irmaos i where app.irmao_adm(i.id); if n<>3 then raise exception 'adm efetivos=%',n; end if; end $$;
