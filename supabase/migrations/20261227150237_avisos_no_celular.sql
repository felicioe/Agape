create extension if not exists pg_net; create extension if not exists pg_cron;
create table app.push(id smallint primary key default 1 check (id=1), token text not null default encode(extensions.gen_random_bytes(32),'hex'), publica text, privada jsonb, url text not null);
insert into app.push(url) values ('https://bernpxewrmyedfyvobvq.supabase.co/functions/v1/avisos');
create table app.avisos(evento_id uuid not null references public.eventos(id) on delete cascade, irmao_id uuid not null references public.irmaos(id) on delete cascade, tipo text not null check (tipo in ('abertura','prazo')), enviado_em timestamptz not null default now(), primary key(evento_id,irmao_id,tipo));
create index on app.avisos(irmao_id);
alter table app.push enable row level security; alter table app.avisos enable row level security;
alter table public.push_inscricoes add teste_em timestamptz;
revoke insert on public.push_inscricoes from authenticated;

create function app.dispara(p_tipo text,p_alvo uuid) returns void language plpgsql security definer set search_path='' as $$ declare c app.push; begin
 select * into c from app.push;
 perform net.http_post(url:=c.url, body:=jsonb_build_object('tipo',p_tipo,'alvo',p_alvo), headers:=jsonb_build_object('Content-Type','application/json','x-aviso',c.token), timeout_milliseconds:=30000);
exception when others then raise warning 'aviso não enviado: %',sqlerrm; end $$;

create function app.avisa_abertura() returns trigger language plpgsql security definer set search_path='' as $$ begin perform app.dispara('abertura',new.id); return null; end $$;
create trigger avisa_abertura after update of status on public.eventos for each row when (old.status='rascunho' and new.status='aberto') execute function app.avisa_abertura();
create function app.avisa_prazos() returns void language plpgsql security definer set search_path='' as $$ declare e record; begin
 for e in select id from public.eventos where status='aberto' and prazo=app.hoje()+1 loop perform app.dispara('prazo',e.id); end loop; end $$;

create function public.avisos_chaves(p_token text,p_publica text,p_privada jsonb) returns boolean language plpgsql security definer set search_path='' as $$ begin
 if not exists(select 1 from app.push where token=p_token) then return false; end if;
 update app.push set publica=p_publica,privada=p_privada where publica is null; return true; end $$;

create function public.avisos_pegar(p_token text,p_tipo text,p_alvo uuid) returns jsonb language plpgsql security definer set search_path='' as $$ declare c app.push; e public.eventos; ids uuid[]; m jsonb; begin
 select * into c from app.push where token=p_token; if not found or c.privada is null then return null; end if;
 if p_tipo='teste' then ids:=array[p_alvo]; m:=jsonb_build_object('titulo','Ágapes 204','texto','Os alertas estão funcionando neste celular.','tag','teste');
 elsif p_tipo in ('abertura','prazo') then
  select * into e from public.eventos where id=p_alvo and status='aberto' and prazo>=app.hoje();
  if found then
   -- grava antes de enviar: cada irmão recebe cada aviso uma vez só
   with n as (insert into app.avisos(evento_id,irmao_id,tipo) select e.id,i.id,p_tipo from public.irmaos i where i.ativo and exists(select 1 from public.push_inscricoes s where s.irmao_id=i.id)
     and not exists(select 1 from public.participacoes p where p.evento_id=e.id and p.irmao_id=i.id)
     and not (p_tipo='prazo' and exists(select 1 from app.avisos a where a.evento_id=e.id and a.irmao_id=i.id and a.enviado_em>now()-interval '12 hours'))
    on conflict do nothing returning irmao_id) select array_agg(irmao_id) into ids from n;
   m:=jsonb_build_object('titulo',case p_tipo when 'abertura' then 'Lista aberta' else 'Amanhã é o último dia' end,'texto',e.nome||', '||to_char(e.data,'DD/MM')||'. Responda até '||to_char(e.prazo,'DD/MM')||'.','evento',e.id,'tag',e.id::text);
  end if;
 end if;
 return jsonb_build_object('mensagem',coalesce(m,'{}'::jsonb),'vapid',jsonb_build_object('publica',c.publica,'privada',c.privada),
  'destinos',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)),'[]'::jsonb) from public.push_inscricoes s join public.irmaos i on i.id=s.irmao_id and i.ativo where s.irmao_id=any(coalesce(ids,'{}'))));
end $$;

create function public.push_chave() returns text language plpgsql stable security definer set search_path='' as $$ begin perform app.exige_irmao(); return (select publica from app.push); end $$;
create function public.push_ligar(p_endpoint text,p_p256dh text,p_auth text) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); begin
 if length(p_endpoint)>1000 or p_endpoint !~ '^https://(fcm\.googleapis\.com|jmt17\.google\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*push\.services\.mozilla\.com|([a-z0-9-]+\.)*notify\.windows\.com)/' then raise exception 'Este navegador não é aceito para alertas.'; end if;
 if p_p256dh !~ '^[A-Za-z0-9_-]{87}$' or p_auth !~ '^[A-Za-z0-9_-]{22}$' then raise exception 'Dados do aparelho inválidos.'; end if;
 delete from public.push_inscricoes where endpoint=p_endpoint;
 insert into public.push_inscricoes(irmao_id,endpoint,p256dh,auth) values (i,p_endpoint,p_p256dh,p_auth);
 delete from public.push_inscricoes where irmao_id=i and id not in (select id from public.push_inscricoes where irmao_id=i order by criado_em desc limit 5);
end $$;
create function public.push_testar() returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); begin
 if not exists(select 1 from public.push_inscricoes where irmao_id=i) then raise exception 'Ligue os alertas primeiro.'; end if;
 if exists(select 1 from public.push_inscricoes where irmao_id=i and teste_em>now()-interval '30 seconds') then raise exception 'Aguarde 30 segundos para testar de novo.'; end if;
 update public.push_inscricoes set teste_em=now() where irmao_id=i; perform app.dispara('teste',i); end $$;

revoke all on function app.dispara(text,uuid),app.avisa_abertura(),app.avisa_prazos() from public;
revoke all on function public.avisos_chaves(text,text,jsonb),public.avisos_pegar(text,text,uuid) from public,anon,authenticated;
grant execute on function public.avisos_chaves(text,text,jsonb),public.avisos_pegar(text,text,uuid) to service_role;
revoke all on function public.push_chave(),public.push_ligar(text,text,text),public.push_testar() from public,anon;
grant execute on function public.push_chave(),public.push_ligar(text,text,text),public.push_testar() to authenticated;
select cron.schedule('avisa-prazos','0 13 * * *','select app.avisa_prazos()');
