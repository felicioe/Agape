-- senha inicial comum: só para quem nunca entrou, vale 7 dias e exige criar o PIN; administradores usam código individual
create function public.liberar_senha_inicial(p_senha text) returns int language plpgsql security definer set search_path='' as $$ declare n int; begin
 perform app.exige_adm(); if p_senha is null or p_senha !~ '^\d{6}$' then raise exception 'A senha inicial tem 6 números.'; end if;
 insert into app.acesso(irmao_id,codigo_hash,codigo_expira) select i.id,encode(extensions.digest(p_senha,'sha256'),'hex'),now()+interval '7 days' from public.irmaos i join public.irmaos_privado p on p.irmao_id=i.id
  where i.ativo and i.user_id is null and p.cim is not null and not app.irmao_adm(i.id)
 on conflict(irmao_id) do update set codigo_hash=excluded.codigo_hash,codigo_expira=excluded.codigo_expira,falhas=0,bloqueado_ate=null;
 get diagnostics n=row_count; return n; end $$;
create function public.acesso_confere_codigo(p_irmao uuid,p_codigo text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from app.acesso where irmao_id=p_irmao and codigo_expira>now() and codigo_hash=encode(extensions.digest(upper(btrim(p_codigo)),'sha256'),'hex')) $$;

-- biometria (passkey): o banco guarda só a chave pública; rosto e digital nunca saem do celular
create table app.chaves(id text primary key, irmao_id uuid not null references public.irmaos(id) on delete cascade, publica text not null, contador bigint not null default 0, criado_em timestamptz not null default now(), usado_em timestamptz);
create index on app.chaves(irmao_id);
create table app.desafios(valor text primary key, irmao_id uuid references public.irmaos(id) on delete cascade, expira timestamptz not null default now()+interval '5 minutes');
create index on app.desafios(irmao_id);
alter table app.chaves enable row level security; alter table app.desafios enable row level security; revoke all on app.chaves, app.desafios from public,anon,authenticated;

-- código novo encerra as sessões e as biometrias antigas
create or replace function public.acesso_usar_codigo(p_irmao uuid,p_codigo text) returns boolean language plpgsql security definer set search_path='' as $$ begin
 update app.acesso set codigo_hash=null,codigo_expira=null where irmao_id=p_irmao and codigo_expira>now() and codigo_hash=encode(extensions.digest(upper(btrim(p_codigo)),'sha256'),'hex'); if not found then return false; end if;
 delete from app.chaves where irmao_id=p_irmao; delete from public.push_inscricoes where irmao_id=p_irmao;
 delete from auth.sessions where user_id=(select user_id from public.irmaos where id=p_irmao); return true; end $$;

create function public.bio_desafio(p_valor text,p_usuario uuid) returns jsonb language plpgsql security definer set search_path='' as $$ declare m public.irmaos; begin
 delete from app.desafios where expira<now();
 if p_usuario is not null then select * into m from public.irmaos where user_id=p_usuario and ativo; if not found then return null; end if; end if;
 insert into app.desafios(valor,irmao_id) values (p_valor,m.id);
 return jsonb_build_object('irmao',m.id,'nome',m.nome,'chaves',(select coalesce(jsonb_agg(id),'[]'::jsonb) from app.chaves where irmao_id=m.id)); end $$;
create function public.bio_usar_desafio(p_valor text,p_usuario uuid) returns boolean language plpgsql security definer set search_path='' as $$ begin
 delete from app.desafios where valor=p_valor and expira>now() and irmao_id is not distinct from (select id from public.irmaos where user_id=p_usuario and ativo); return found; end $$;
create function public.bio_gravar(p_usuario uuid,p_id text,p_publica text,p_contador bigint) returns boolean language plpgsql security definer set search_path='' as $$ declare i uuid; begin
 select id into i from public.irmaos where user_id=p_usuario and ativo; if not found then return false; end if;
 insert into app.chaves(id,irmao_id,publica,contador) values (p_id,i,p_publica,p_contador);
 delete from app.chaves where irmao_id=i and id not in (select id from app.chaves where irmao_id=i order by criado_em desc limit 5); return true; end $$;
create function public.bio_chave(p_id text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('irmao',i.id,'usuario',i.user_id,'publica',c.publica,'contador',c.contador) from app.chaves c join public.irmaos i on i.id=c.irmao_id and i.ativo and i.user_id is not null where c.id=p_id $$;
create function public.bio_usada(p_id text,p_contador bigint) returns void language sql security definer set search_path='' as $$ update app.chaves set contador=p_contador,usado_em=now() where id=p_id $$;
create function public.minha_biometria(p_id text) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from app.chaves where id=p_id and irmao_id=app.eu()) $$;
create function public.remover_biometria() returns void language plpgsql security definer set search_path='' as $$ begin delete from app.chaves where irmao_id=app.exige_irmao(); end $$;

revoke all on function public.liberar_senha_inicial(text),public.minha_biometria(text),public.remover_biometria() from public,anon;
grant execute on function public.liberar_senha_inicial(text),public.minha_biometria(text),public.remover_biometria() to authenticated;
revoke all on function public.acesso_confere_codigo(uuid,text),public.bio_desafio(text,uuid),public.bio_usar_desafio(text,uuid),public.bio_gravar(uuid,text,text,bigint),public.bio_chave(text),public.bio_usada(text,bigint) from public,anon,authenticated;
grant execute on function public.acesso_confere_codigo(uuid,text),public.bio_desafio(text,uuid),public.bio_usar_desafio(text,uuid),public.bio_gravar(uuid,text,text,bigint),public.bio_chave(text),public.bio_usada(text,bigint) to service_role;
