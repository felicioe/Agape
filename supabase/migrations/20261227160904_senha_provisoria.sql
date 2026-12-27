-- CIM + senha provisória para quem nunca entrou ou teve a senha redefinida; sempre exige criar o PIN. O valor é gravado direto no banco.
alter table app.segredo add provisoria text check (provisoria ~ '^\d{6}$');
create function app.codigo_ok(p_irmao uuid,p_codigo text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from app.acesso where irmao_id=p_irmao and codigo_expira>now() and codigo_hash=encode(extensions.digest(upper(btrim(p_codigo)),'sha256'),'hex'))
  or exists(select 1 from public.irmaos i, app.segredo s where i.id=p_irmao and i.ativo and i.user_id is null and s.provisoria=btrim(p_codigo)) $$;
revoke all on function app.codigo_ok(uuid,text) from public;
create or replace function public.acesso_confere_codigo(p_irmao uuid,p_codigo text) returns boolean language sql stable security definer set search_path='' as $$ select app.codigo_ok(p_irmao,p_codigo) $$;
create or replace function public.acesso_usar_codigo(p_irmao uuid,p_codigo text) returns boolean language plpgsql security definer set search_path='' as $$ begin
 perform 1 from app.acesso where irmao_id=p_irmao for update; if not app.codigo_ok(p_irmao,p_codigo) then return false; end if;
 update app.acesso set codigo_hash=null,codigo_expira=null where irmao_id=p_irmao; delete from app.chaves where irmao_id=p_irmao; delete from public.push_inscricoes where irmao_id=p_irmao;
 delete from auth.sessions where user_id=(select user_id from public.irmaos where id=p_irmao); return true; end $$;
create or replace function public.acesso_tentar(p_cim text) returns jsonb language plpgsql security definer set search_path='' as $$ declare m record; begin
 select i.id,i.user_id into m from public.irmaos i join public.irmaos_privado p on p.irmao_id=i.id where p.cim=p_cim and i.ativo; if not found then return null; end if;
 insert into app.acesso(irmao_id) values (m.id) on conflict do nothing;
 update app.acesso set falhas=case when bloqueado_ate<=now() then 1 else falhas+1 end, bloqueado_ate=case when bloqueado_ate>now() then bloqueado_ate when (case when bloqueado_ate<=now() then 1 else falhas+1 end)>=5 then now()+interval '15 minutes' end where irmao_id=m.id and (bloqueado_ate is null or bloqueado_ate<=now());
 if not found then return jsonb_build_object('bloqueado',true); end if;
 return jsonb_build_object('irmao',m.id,'usuario',m.user_id,'segredo',(select valor from app.segredo),'pendente',m.user_id is null or exists(select 1 from app.acesso where irmao_id=m.id and codigo_hash is not null and codigo_expira>now())); end $$;
create function public.senha_provisoria() returns text language plpgsql stable security definer set search_path='' as $$ begin perform app.exige_adm(); return (select provisoria from app.segredo); end $$;
-- volta o irmão para a provisória: o PIN antigo, as sessões, a biometria e os alertas deixam de valer na hora
create function public.redefinir_senha(p_irmao uuid) returns void language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); p text; begin
 if p_irmao=a then raise exception 'Você não pode redefinir a própria senha por aqui.'; end if;
 if not exists(select 1 from public.irmaos where id=p_irmao and ativo) then raise exception 'Irmão não encontrado.'; end if;
 if app.irmao_adm(p_irmao) and not app.e_super() then raise exception 'Só o super administrador redefine a senha de administradores.' using errcode='42501'; end if;
 select provisoria into p from app.segredo; if p is null then raise exception 'A senha provisória não está definida.'; end if;
 insert into app.acesso(irmao_id,codigo_hash,codigo_expira) values (p_irmao,encode(extensions.digest(p,'sha256'),'hex'),'infinity') on conflict(irmao_id) do update set codigo_hash=excluded.codigo_hash,codigo_expira=excluded.codigo_expira,falhas=0,bloqueado_ate=null;
 delete from app.chaves where irmao_id=p_irmao; delete from public.push_inscricoes where irmao_id=p_irmao; delete from auth.sessions where user_id=(select user_id from public.irmaos where id=p_irmao); end $$;
revoke all on function public.senha_provisoria(),public.redefinir_senha(uuid) from public,anon; grant execute on function public.senha_provisoria(),public.redefinir_senha(uuid) to authenticated;
revoke execute on function public.gerar_codigo_acesso(uuid),public.liberar_senha_inicial(text) from authenticated;
