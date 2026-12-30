-- Publicações do GOSC (leis, decretos, atos, atas, ensino, ritualística), nas mesmas seções do site, com busca no texto inteiro.
-- 1 caractere vira 1 caractere: o trecho achado no texto sem acento está na mesma posição do texto original.
create function app.sem_acento(t text) returns text language sql immutable strict parallel safe set search_path='' as $$ select translate(t,'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑºª°','aaaaaeeeeiiiiooooouuuucnAAAAAEEEEIIIIOOOOOUUUUCN   ') $$;
create table public.publicacoes(id uuid primary key default gen_random_uuid(), secao text not null check(btrim(secao)<>''), tipo text not null, numero int, titulo text not null check(length(titulo) between 1 and 400), ementa text not null default '', tema text not null default 'Outros', publicado_em date, grau text not null default 'Aprendiz' check(grau in ('Aprendiz','Companheiro','Mestre')), arquivo text not null unique, tamanho int, paginas int, texto text not null default '', criado_em timestamptz not null default now(), criado_por uuid references public.irmaos(id),
 busca tsvector generated always as (setweight(to_tsvector('pg_catalog.portuguese'::regconfig,app.sem_acento(titulo)),'A')||setweight(to_tsvector('pg_catalog.portuguese'::regconfig,app.sem_acento(tema||' '||ementa)),'B')||to_tsvector('pg_catalog.portuguese'::regconfig,app.sem_acento(left(texto,600000)))) stored);
create index on public.publicacoes using gin(busca); create index on public.publicacoes(secao,tipo); create index on public.publicacoes(publicado_em desc); create index on public.publicacoes(criado_por);
alter table public.publicacoes enable row level security; revoke all on public.publicacoes from anon,authenticated; grant select on public.publicacoes to authenticated;
create policy ler on public.publicacoes for select to authenticated using ((select app.eu()) is not null and app.tem_grau(grau));

create function public.buscar_publicacoes(p_texto text default null,p_secao text default null,p_tipo text default null,p_tema text default null,p_de date default null,p_ate date default null,p_ordem text default 'relevancia',p_pagina int default 0)
returns table(id uuid,secao text,tipo text,numero int,titulo text,ementa text,tema text,publicado_em date,grau text,tamanho int,arquivo text,trecho text,marcas text,total bigint) language plpgsql stable security invoker set search_path='' as $$
#variable_conflict use_column
declare t text:=nullif(btrim(app.sem_acento(left(p_texto,200))),''); q tsquery; pre text; begin
 if t is not null then q:=websearch_to_tsquery('pg_catalog.portuguese',t);
  -- Nada com a palavra inteira: tenta o começo das palavras.
  if numnode(q)=0 or not exists(select 1 from public.publicacoes p where p.busca @@ q) then
   select string_agg(w||':*',' & ') into pre from regexp_split_to_table(lower(regexp_replace(t,'[^[:alnum:]]+',' ','g')),' +') w where length(w)>1; if pre is not null then q:=to_tsquery('pg_catalog.simple',pre); end if; end if; end if;
 return query with a as (select p.id i,p.publicado_em d,p.numero m,case when q is null then 0 else ts_rank('{0.02,0.1,0.5,1}'::real[],p.busca,q,1) end r,count(*) over() n from public.publicacoes p
   where (t is null or p.busca @@ q) and (p_secao is null or p.secao=p_secao) and (p_tipo is null or p.tipo=p_tipo) and (p_tema is null or p.tema=p_tema) and (p_de is null or p.publicado_em>=p_de) and (p_ate is null or p.publicado_em<=p_ate)),
  b as (select a.*,row_number() over(order by case when p_ordem='relevancia' and t is not null then -a.r end nulls last,case when p_ordem='antigas' then a.d end asc nulls last,a.d desc nulls last,a.m desc nulls last,a.i) o from a),
  h as (select b.*,p.*,case when q is null then null else ts_headline('pg_catalog.portuguese'::regconfig,app.sem_acento(left(p.texto,200000)),q,'StartSel='||chr(1)||',StopSel='||chr(2)||',MaxWords=32,MinWords=18,MaxFragments=1') end hl from b join public.publicacoes p on p.id=b.i where b.o between 20*greatest(p_pagina,0)+1 and 20*greatest(p_pagina,0)+20)
 select h.id,h.secao,h.tipo,h.numero,h.titulo,h.ementa,h.tema,h.publicado_em,h.grau,h.tamanho,h.arquivo,
  case when strpos(h.hl,chr(1))>0 then coalesce(nullif(substring(h.texto from nullif(strpos(app.sem_acento(h.texto),translate(h.hl,chr(1)||chr(2),'')),0) for length(translate(h.hl,chr(1)||chr(2),''))),''),translate(h.hl,chr(1)||chr(2),'')) end,
  case when strpos(h.hl,chr(1))>0 then h.hl end,h.n from h order by h.o; end $$;
create function public.resumo_publicacoes() returns table(secao text,tipo text,tema text,ano int,n bigint) language sql stable security invoker set search_path='' as $$ select secao,tipo,tema,extract(year from publicado_em)::int,count(*) from public.publicacoes group by 1,2,3,4 $$;

create function public.importar_publicacao(p jsonb) returns boolean language plpgsql security definer set search_path='' as $$ declare a uuid:=app.exige_adm(); n int; begin
 if coalesce(p->>'arquivo','') !~ '^[0-9a-f-]{32,36}\.pdf$' then raise exception 'Arquivo inválido.'; end if;
 if not exists(select 1 from storage.objects where bucket_id='publicacoes' and name=p->>'arquivo') then raise exception 'O arquivo não foi recebido.'; end if;
 insert into public.publicacoes(secao,tipo,numero,titulo,ementa,tema,publicado_em,grau,arquivo,tamanho,paginas,texto,criado_por) values (p->>'secao',coalesce(nullif(p->>'tipo',''),'Documento'),(p->>'numero')::int,btrim(p->>'titulo'),coalesce(p->>'ementa',''),coalesce(nullif(p->>'tema',''),'Outros'),nullif(p->>'data','')::date,coalesce(nullif(p->>'grau',''),'Aprendiz'),p->>'arquivo',(p->>'tamanho')::int,(p->>'paginas')::int,left(coalesce(p->>'texto',''),900000),a) on conflict (arquivo) do nothing;
 get diagnostics n=row_count; return n>0; end $$;
create function public.editar_publicacao(p_id uuid,p_titulo text,p_secao text,p_tema text,p_data date,p_grau text) returns void language plpgsql security definer set search_path='' as $$ begin perform app.exige_adm(); if not app.tem_grau(p_grau) then raise exception 'Você não pode usar um grau acima do seu.'; end if;
 update public.publicacoes set titulo=btrim(p_titulo),secao=btrim(p_secao),tema=btrim(p_tema),publicado_em=p_data,grau=p_grau where id=p_id and app.tem_grau(grau); if not found then raise exception 'Publicação não encontrada.'; end if; end $$;
create function public.excluir_publicacao(p_id uuid) returns text language plpgsql security definer set search_path='' as $$ declare f text; begin perform app.exige_adm(); delete from public.publicacoes where id=p_id and app.tem_grau(grau) returning arquivo into f; if f is null then raise exception 'Publicação não encontrada.'; end if; return f; end $$;
create function app.tem_publicacao(p_arquivo text) returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.publicacoes where arquivo=p_arquivo) $$;
grant execute on function app.sem_acento(text), app.tem_publicacao(text) to authenticated;
revoke all on function public.buscar_publicacoes(text,text,text,text,date,date,text,int), public.resumo_publicacoes(), public.importar_publicacao(jsonb), public.editar_publicacao(uuid,text,text,text,date,text), public.excluir_publicacao(uuid) from public,anon;
grant execute on function public.buscar_publicacoes(text,text,text,text,date,date,text,int), public.resumo_publicacoes(), public.importar_publicacao(jsonb), public.editar_publicacao(uuid,text,text,text,date,text), public.excluir_publicacao(uuid) to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('publicacoes','publicacoes',false,26214400,array['application/pdf']);
create policy publicacao_ler on storage.objects for select to authenticated using (bucket_id='publicacoes' and (exists(select 1 from public.publicacoes p where p.arquivo=objects.name) or ((select app.e_adm()) and not app.tem_publicacao(name))));
create policy publicacao_incluir on storage.objects for insert to authenticated with check (bucket_id='publicacoes' and (select app.e_adm()) and name ~ '^[0-9a-f-]{32,36}\.pdf$');
create policy publicacao_limpar on storage.objects for delete to authenticated using (bucket_id='publicacoes' and (select app.e_adm()) and not app.tem_publicacao(name));
notify pgrst,'reload schema';
