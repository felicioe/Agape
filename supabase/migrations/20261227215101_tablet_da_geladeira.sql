-- Tablet da geladeira: aparelho autorizado por um administrador, sem ninguém logado. O irmão escolhe a bebida, o nome e digita o PIN.
create table public.tablets(id uuid primary key default gen_random_uuid(), nome text not null check (length(btrim(nome)) between 2 and 60), ativo boolean not null default true, criado_em timestamptz not null default now(), criado_por uuid references public.irmaos(id), usado_em timestamptz);
create index on public.tablets(criado_por);
alter table public.tablets enable row level security; revoke all on public.tablets from anon, authenticated; grant select on public.tablets to authenticated;
create policy ler on public.tablets for select to authenticated using ((select app.e_adm()));
create table app.tablet_chaves(tablet_id uuid primary key references public.tablets(id) on delete cascade, hash text not null unique);
alter table app.tablet_chaves enable row level security; revoke all on app.tablet_chaves from anon, authenticated;

-- Mesmo consumo para o app e para o tablet.
create function app.consumir_de(p_autor uuid, p_alvo uuid, p_itens jsonb, p_visitante boolean) returns uuid[] language plpgsql set search_path='' as $$
declare x record; b public.bebidas; c numeric; l uuid; r uuid[]:='{}'; begin
 for x in select (j->>'bebida')::uuid as id, sum((j->>'qtd')::int)::int as q, min((j->>'qtd')::int) as m from jsonb_array_elements(p_itens) j group by 1 order by 1 loop
  if x.m is null or x.m<1 or x.q>50 then raise exception 'Quantidade inválida.'; end if;
  select * into b from public.bebidas where id=x.id and ativa for update; if not found then raise exception 'Bebida não encontrada.'; end if;
  if b.estoque<x.q then raise exception 'Estoque insuficiente de %.',b.nome; end if;
  select custo into c from public.bebidas_custo where bebida_id=b.id;
  update public.bebidas set estoque=estoque-x.q where id=b.id;
  insert into public.lancamentos(irmao_id,tipo,bebida_id,quantidade,descricao,valor,para_visitante,criado_por) values (p_alvo,'bebida',b.id,x.q,x.q||' × '||b.nome,b.preco*x.q,coalesce(p_visitante,false),p_autor) returning id into l;
  insert into public.estoque_movimentos(bebida_id,tipo,quantidade,custo_unitario,lancamento_id,criado_por) values (b.id,'consumo',-x.q,c,l,p_autor); r:=r||l; end loop;
 if cardinality(r)=0 then raise exception 'Escolha ao menos uma bebida.'; end if; return r; end $$;
create or replace function public.consumir(p_itens jsonb, p_visitante boolean default false, p_irmao uuid default null) returns uuid[] language plpgsql security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); alvo uuid:=coalesce(p_irmao,i); begin
 if alvo<>i then perform app.exige_adm(); if not exists(select 1 from public.irmaos where id=alvo and ativo) then raise exception 'Irmão não encontrado.'; end if; end if;
 return app.consumir_de(i,alvo,p_itens,p_visitante); end $$;

create function public.criar_tablet(p_nome text) returns text language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); t uuid; k text:=encode(extensions.gen_random_bytes(32),'hex'); begin
 if length(btrim(coalesce(p_nome,''))) not between 2 and 60 then raise exception 'Dê um nome ao aparelho.'; end if;
 insert into public.tablets(nome,criado_por) values (btrim(p_nome),a) returning id into t; insert into app.tablet_chaves values (t,encode(extensions.digest(k,'sha256'),'hex')); return k; end $$;
create function public.desligar_tablet(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); begin update public.tablets set ativo=false where id=p_id; if not found then raise exception 'Aparelho não encontrado.'; end if; delete from app.tablet_chaves where tablet_id=p_id; end $$;
create function app.tablet(p_chave text) returns uuid language sql stable set search_path='' as $$ select k.tablet_id from app.tablet_chaves k join public.tablets t on t.id=k.tablet_id and t.ativo where p_chave ~ '^[0-9a-f]{64}$' and k.hash=encode(extensions.digest(p_chave,'sha256'),'hex') $$;

create function public.tablet_dados(p_chave text) returns jsonb language plpgsql stable security definer set search_path='' as $$ begin
 if app.tablet(p_chave) is null then return null; end if;
 return jsonb_build_object('irmaos',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'nome',nome,'pin',user_id is not null) order by nome),'[]'::jsonb) from public.irmaos where ativo),
  'bebidas',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'nome',nome,'volume',volume,'preco',preco,'estoque',estoque,'foto_path',foto_path) order by nome),'[]'::jsonb) from public.bebidas where ativa)); end $$;

-- Erro de PIN volta como resposta, e não como exceção, para a contagem de tentativas ficar gravada (5 erros bloqueiam por 15 minutos, junto com a entrada do app).
create function public.tablet_consumir(p_chave text, p_irmao uuid, p_pin text, p_itens jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare t uuid:=app.tablet(p_chave); c text; m record; ok boolean; begin
 if t is null then return jsonb_build_object('desligado',true); end if;
 select i.id,i.nome,i.user_id,p.cim into m from public.irmaos i join public.irmaos_privado p on p.irmao_id=i.id where i.id=p_irmao and i.ativo;
 if not found or m.user_id is null or m.cim is null then return jsonb_build_object('erro','Este irmão ainda não criou o PIN. Entre no app pelo celular primeiro.'); end if;
 if p_pin !~ '^\d{6}$' then return jsonb_build_object('erro','O PIN tem 6 números.'); end if;
 if (public.acesso_tentar(m.cim)->>'bloqueado')::boolean then return jsonb_build_object('erro','Muitas tentativas. Aguarde 15 minutos.'); end if;
 select u.encrypted_password=extensions.crypt(encode(extensions.hmac(m.id::text||':'||p_pin,(select valor from app.segredo),'sha256'),'hex'),u.encrypted_password) into ok from auth.users u where u.id=m.user_id;
 if not coalesce(ok,false) then return jsonb_build_object('erro','PIN incorreto.'); end if;
 update app.acesso set falhas=0,bloqueado_ate=null where irmao_id=m.id; update public.tablets set usado_em=now() where id=t;
 perform app.consumir_de(m.id,m.id,p_itens,false); return jsonb_build_object('ok',true); end $$;
revoke all on function public.criar_tablet(text), public.desligar_tablet(uuid), public.tablet_dados(text), public.tablet_consumir(text,uuid,text,jsonb) from public, anon;
grant execute on function public.criar_tablet(text), public.desligar_tablet(uuid) to authenticated; grant execute on function public.tablet_dados(text), public.tablet_consumir(text,uuid,text,jsonb) to anon, authenticated;
notify pgrst,'reload schema';
