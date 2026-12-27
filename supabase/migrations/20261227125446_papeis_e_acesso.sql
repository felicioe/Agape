alter table public.irmaos add cargo text, add super_adm boolean not null default false, add check (not super_adm or adm);
grant insert(cargo), update(cargo) on public.irmaos to authenticated;
create function app.e_super() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.irmaos where user_id=auth.uid() and ativo and super_adm) $$;
create function app.protege_papel() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if auth.uid() is null or app.e_super() then if tg_op='DELETE' then return old; end if; return new; end if;
 if tg_op='INSERT' then if new.adm or new.super_adm then raise exception 'Só o super administrador define administradores.' using errcode='42501'; end if; return new; end if;
 if old.super_adm or (tg_op='UPDATE' and (new.adm,new.super_adm) is distinct from (old.adm,old.super_adm)) or (old.adm and (tg_op='DELETE' or new.ativo is distinct from old.ativo)) then raise exception 'Só o super administrador altera administradores.' using errcode='42501'; end if;
 if tg_op='DELETE' then return old; end if; return new; end $$;
create trigger protege_papel before insert or update or delete on public.irmaos for each row execute function app.protege_papel();
-- (carga dos administradores feita direto no banco)


create table app.acesso(irmao_id uuid primary key references public.irmaos(id) on delete cascade, codigo_hash text, codigo_expira timestamptz, falhas int not null default 0, bloqueado_ate timestamptz);
create table app.segredo(id smallint primary key default 1 check (id=1), valor text not null default encode(extensions.gen_random_bytes(32),'hex'));
insert into app.segredo default values;
alter table app.acesso enable row level security; alter table app.segredo enable row level security;
revoke all on app.acesso, app.segredo from public, anon, authenticated;

create function app.novo_codigo(p_irmao uuid) returns text language plpgsql security definer set search_path='' as $$ declare c text:=upper(encode(extensions.gen_random_bytes(5),'hex')); begin
 insert into app.acesso(irmao_id,codigo_hash,codigo_expira) values (p_irmao,encode(extensions.digest(c,'sha256'),'hex'),now()+interval '7 days')
 on conflict(irmao_id) do update set codigo_hash=excluded.codigo_hash,codigo_expira=excluded.codigo_expira,falhas=0,bloqueado_ate=null; return c; end $$;
create function public.gerar_codigo_acesso(p_irmao uuid) returns text language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); m public.irmaos; begin
 select * into m from public.irmaos where id=p_irmao and ativo; if not found then raise exception 'Irmão não encontrado.'; end if;
 if m.adm and not app.e_super() then raise exception 'Só o super administrador libera o acesso de administradores.' using errcode='42501'; end if;
 return app.novo_codigo(p_irmao); end $$;
-- usadas somente pela função de login (service_role)
create function public.acesso_tentar(p_cim text) returns jsonb language plpgsql security definer set search_path='' as $$ declare m record; begin
 select i.id,i.user_id into m from public.irmaos i join public.irmaos_privado p on p.irmao_id=i.id where p.cim=p_cim and i.ativo; if not found then return null; end if;
 insert into app.acesso(irmao_id) values (m.id) on conflict do nothing;
 update app.acesso set falhas=case when bloqueado_ate<=now() then 1 else falhas+1 end, bloqueado_ate=case when bloqueado_ate>now() then bloqueado_ate when (case when bloqueado_ate<=now() then 1 else falhas+1 end)>=5 then now()+interval '15 minutes' end where irmao_id=m.id and (bloqueado_ate is null or bloqueado_ate<=now());
 if not found then return jsonb_build_object('bloqueado',true); end if;
 return jsonb_build_object('irmao',m.id,'usuario',m.user_id,'segredo',(select valor from app.segredo)); end $$;
create function public.acesso_usar_codigo(p_irmao uuid,p_codigo text) returns boolean language plpgsql security definer set search_path='' as $$ begin
 update app.acesso set codigo_hash=null,codigo_expira=null where irmao_id=p_irmao and codigo_expira>now() and codigo_hash=encode(extensions.digest(upper(btrim(p_codigo)),'sha256'),'hex'); return found; end $$;
create function public.acesso_concluir(p_irmao uuid,p_usuario uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 update public.irmaos set user_id=p_usuario where id=p_irmao and user_id is distinct from p_usuario; update app.acesso set falhas=0,bloqueado_ate=null where irmao_id=p_irmao; end $$;
revoke all on function app.novo_codigo(uuid), app.e_super(), app.protege_papel() from public;
revoke all on function public.acesso_tentar(text), public.acesso_usar_codigo(uuid,text), public.acesso_concluir(uuid,uuid), public.gerar_codigo_acesso(uuid) from public, anon, authenticated;
grant execute on function public.acesso_tentar(text), public.acesso_usar_codigo(uuid,text), public.acesso_concluir(uuid,uuid) to service_role;
grant execute on function public.gerar_codigo_acesso(uuid) to authenticated; grant execute on function app.e_super() to authenticated;
