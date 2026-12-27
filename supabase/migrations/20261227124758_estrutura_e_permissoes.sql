create schema app;
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

create table public.irmaos(
 id uuid primary key default gen_random_uuid(), user_id uuid unique references auth.users(id) on delete set null,
 nome text not null check (btrim(nome)<>''), aniv_dia smallint check (aniv_dia between 1 and 31), aniv_mes smallint check (aniv_mes between 1 and 12),
 adm boolean not null default false, ativo boolean not null default true, criado_em timestamptz not null default now());
create table public.irmaos_privado(irmao_id uuid primary key references public.irmaos(id) on delete cascade, telefone text unique);

create function app.hoje() returns date language sql stable set search_path='' as $$ select (now() at time zone 'America/Sao_Paulo')::date $$;
create function app.eu() returns uuid language sql stable security definer set search_path='' as $$ select id from public.irmaos where user_id=auth.uid() and ativo $$;
create function app.e_adm() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.irmaos where user_id=auth.uid() and ativo and adm) $$;

create table public.configuracao(id smallint primary key default 1 check (id=1), nome_loja text not null, pix_chave text, pix_nome text, pix_cidade text, dia_vencimento smallint not null default 10 check (dia_vencimento between 1 and 28));
insert into public.configuracao(nome_loja) values ('Loja Cavaleiros de Adonhiram 204');

create table public.eventos(
 id uuid primary key default gen_random_uuid(), nome text not null, tipo text not null default 'Ágape', data date not null, hora time not null, local text,
 prazo date not null, vagas int not null default 40 check (vagas>0), cardapio text[] not null default '{}',
 cobranca text not null default 'fixo' check (cobranca in ('fixo','rateado','gratuito')), valor numeric(10,2) not null default 0 check (valor>=0), cota numeric(10,2),
 visitante_paga text not null default 'loja' check (visitante_paga in ('loja','anfitriao','proprio')), bebidas_inclusas boolean not null default false,
 sessao_grau text check (sessao_grau in ('Aprendiz','Companheiro','Mestre')), sessao_hora time,
 status text not null default 'rascunho' check (status in ('rascunho','aberto','fechado','encerrado')), reembolso_em timestamptz, criado_em timestamptz not null default now(),
 check (prazo<=data), check (cobranca<>'fixo' or valor>0), check ((sessao_grau is null)=(sessao_hora is null)));
create table public.evento_compras(id uuid primary key default gen_random_uuid(), evento_id uuid not null references public.eventos(id) on delete cascade, item text not null, qtd_pessoa numeric(10,3) not null default 0 check (qtd_pessoa>=0), unidade text not null default 'un');
create table public.evento_despesas(id uuid primary key default gen_random_uuid(), evento_id uuid not null references public.eventos(id), descricao text not null, valor numeric(10,2) not null check (valor>0), criado_em timestamptz not null default now());

create table public.visitantes(id uuid primary key default gen_random_uuid(), nome text not null, grau text not null, loja text, autorizou_em timestamptz not null default now());
create table public.visitante_anfitrioes(visitante_id uuid references public.visitantes(id) on delete cascade, irmao_id uuid references public.irmaos(id) on delete cascade, primary key(visitante_id,irmao_id));

create table public.participacoes(
 id uuid primary key default gen_random_uuid(), evento_id uuid not null references public.eventos(id), irmao_id uuid references public.irmaos(id),
 visitante_id uuid references public.visitantes(id) on delete set null, convidado_nome text, convidado_grau text check (convidado_grau in ('Aprendiz','Companheiro','Mestre','Mestre Instalado','Não maçom')), convidado_loja text, anfitriao_id uuid references public.irmaos(id),
 resposta text not null check (resposta in ('SA','S','A','N')), criado_em timestamptz not null default clock_timestamp(),
 unique(evento_id,irmao_id), check ((irmao_id is not null and anfitriao_id is null and convidado_nome is null) or (irmao_id is null and anfitriao_id is not null and convidado_nome is not null and convidado_grau is not null and resposta<>'N')));
create table public.participacoes_privado(
 participacao_id uuid primary key references public.participacoes(id) on delete cascade, restricao text, pagador text not null default 'proprio' check (pagador in ('proprio','anfitriao','loja')),
 veio_sessao boolean not null default false, veio_agape boolean not null default false, informado_em timestamptz, pago_em timestamptz, valor_pago numeric(10,2), na_conta boolean not null default false);
create table public.visualizacoes(evento_id uuid references public.eventos(id) on delete cascade, irmao_id uuid references public.irmaos(id) on delete cascade, visto_em timestamptz not null default now(), primary key(evento_id,irmao_id));

create table public.bebidas(id uuid primary key default gen_random_uuid(), nome text not null, volume text, preco numeric(10,2) not null check (preco>0), estoque int not null default 0 check (estoque>=0), minimo int not null default 6 check (minimo>=0), foto_path text, ativa boolean not null default true);
create table public.bebidas_custo(bebida_id uuid primary key references public.bebidas(id) on delete cascade, custo numeric(10,2) not null default 0 check (custo>=0));
create table public.faturas(id uuid primary key default gen_random_uuid(), irmao_id uuid not null references public.irmaos(id), competencia date not null, valor numeric(10,2) not null check (valor>0), vencimento date not null, informado_em timestamptz, pago_em timestamptz, criado_em timestamptz not null default now());
create table public.lancamentos(
 id uuid primary key default gen_random_uuid(), irmao_id uuid not null references public.irmaos(id), tipo text not null check (tipo in ('bebida','agape','estorno')),
 bebida_id uuid references public.bebidas(id), participacao_id uuid references public.participacoes(id), quantidade int, descricao text not null, valor numeric(10,2) not null, para_visitante boolean not null default false,
 fatura_id uuid references public.faturas(id), estorna_id uuid unique references public.lancamentos(id), criado_em timestamptz not null default now(), criado_por uuid references public.irmaos(id));
create table public.estoque_movimentos(id uuid primary key default gen_random_uuid(), bebida_id uuid not null references public.bebidas(id), tipo text not null check (tipo in ('consumo','estorno','compra','contagem')), quantidade int not null, custo_unitario numeric(10,2) not null default 0, lancamento_id uuid references public.lancamentos(id), criado_em timestamptz not null default now(), criado_por uuid references public.irmaos(id));
create table public.caixa(id uuid primary key default gen_random_uuid(), data date not null default app.hoje(), descricao text not null, valor numeric(10,2) not null check (valor<>0), categoria text not null check (categoria in ('saldo','refeicoes','geladeira')), evento_id uuid references public.eventos(id), fatura_id uuid references public.faturas(id), criado_em timestamptz not null default now(), criado_por uuid references public.irmaos(id));

create table public.votacoes(id uuid primary key default gen_random_uuid(), titulo text not null, ate date not null, aberta boolean not null default true, criado_em timestamptz not null default now());
create table public.votacao_opcoes(id uuid primary key default gen_random_uuid(), votacao_id uuid not null references public.votacoes(id) on delete cascade, nome text not null, pratos text[] not null default '{}', ordem smallint not null default 0, unique(id,votacao_id));
create table public.votos(votacao_id uuid not null, irmao_id uuid not null references public.irmaos(id) on delete cascade, opcao_id uuid not null, primary key(votacao_id,irmao_id), foreign key(opcao_id,votacao_id) references public.votacao_opcoes(id,votacao_id) on delete cascade);
create table public.avaliacoes_feitas(evento_id uuid references public.eventos(id) on delete cascade, irmao_id uuid references public.irmaos(id) on delete cascade, primary key(evento_id,irmao_id));
create table public.avaliacoes_notas(id uuid primary key default gen_random_uuid(), evento_id uuid not null references public.eventos(id) on delete cascade, nota smallint not null check (nota between 1 and 5));
create table public.push_inscricoes(id uuid primary key default gen_random_uuid(), irmao_id uuid not null default app.eu() references public.irmaos(id) on delete cascade, endpoint text not null unique, p256dh text not null, auth text not null, criado_em timestamptz not null default now());
create table public.auditoria(id bigint generated always as identity primary key, quando timestamptz not null default now(), quem uuid, tabela text not null, acao text not null, antes jsonb, depois jsonb);

create index on public.evento_compras(evento_id); create index on public.evento_despesas(evento_id);
create index on public.participacoes(irmao_id); create index on public.participacoes(anfitriao_id); create index on public.participacoes(visitante_id);
create index on public.visitante_anfitrioes(irmao_id); create index on public.visualizacoes(irmao_id);
create index on public.lancamentos(irmao_id) where fatura_id is null; create index on public.lancamentos(fatura_id); create index on public.lancamentos(bebida_id); create index on public.lancamentos(participacao_id);
create index on public.faturas(irmao_id); create index on public.estoque_movimentos(bebida_id); create index on public.estoque_movimentos(lancamento_id);
create index on public.caixa(evento_id); create index on public.caixa(fatura_id); create index on public.votacao_opcoes(votacao_id); create index on public.votos(opcao_id); create index on public.votos(irmao_id);
create index on public.avaliacoes_feitas(irmao_id); create index on public.avaliacoes_notas(evento_id); create index on public.push_inscricoes(irmao_id);

create function app.cria_privado() returns trigger language plpgsql security definer set search_path='' as $$ begin insert into public.participacoes_privado(participacao_id) values (new.id); return null; end $$;
create trigger participacao_privado after insert on public.participacoes for each row execute function app.cria_privado();
create function app.cria_custo() returns trigger language plpgsql security definer set search_path='' as $$ begin insert into public.bebidas_custo(bebida_id) values (new.id); return null; end $$;
create trigger bebida_custo after insert on public.bebidas for each row execute function app.cria_custo();
create function app.mantem_adm() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if exists(select 1 from public.irmaos) and not exists(select 1 from public.irmaos where adm and ativo) and exists(select 1 from public.irmaos where user_id is not null) then raise exception 'É preciso manter ao menos um administrador ativo.'; end if; return null; end $$;
create trigger mantem_adm after update or delete on public.irmaos for each statement execute function app.mantem_adm();
create function app.audita() returns trigger language plpgsql security definer set search_path='' as $$ begin
 insert into public.auditoria(quem,tabela,acao,antes,depois) values (app.eu(),tg_table_name,tg_op,
 case when tg_op<>'INSERT' then to_jsonb(old)-'restricao' end, case when tg_op<>'DELETE' then to_jsonb(new)-'restricao' end); return null; end $$;
do $$ declare t text; begin foreach t in array array['irmaos','configuracao','eventos','evento_despesas','participacoes_privado','bebidas','bebidas_custo','faturas','lancamentos','estoque_movimentos','caixa'] loop
 execute format('create trigger audita after insert or update or delete on public.%I for each row execute function app.audita()',t); end loop; end $$;

do $$ declare t text; begin for t in select tablename from pg_tables where schemaname='public' loop
 execute format('alter table public.%I enable row level security',t); execute format('revoke all on public.%I from anon, authenticated',t); execute format('grant select on public.%I to authenticated',t); end loop; end $$;
revoke select on public.avaliacoes_notas from authenticated;

-- todos os irmãos leem
create policy ler on public.irmaos for select to authenticated using ((select app.eu()) is not null);
create policy ler on public.configuracao for select to authenticated using ((select app.eu()) is not null);
create policy ler on public.eventos for select to authenticated using ((select app.e_adm()) or (status<>'rascunho' and (select app.eu()) is not null));
create policy ler on public.participacoes for select to authenticated using ((select app.eu()) is not null);
create policy ler on public.bebidas for select to authenticated using ((select app.e_adm()) or (ativa and (select app.eu()) is not null));
create policy ler on public.votacoes for select to authenticated using ((select app.eu()) is not null);
create policy ler on public.votacao_opcoes for select to authenticated using ((select app.eu()) is not null);
-- só o próprio ou adm
create policy ler on public.irmaos_privado for select to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm()));
create policy ler on public.participacoes_privado for select to authenticated using ((select app.e_adm()) or exists(select 1 from public.participacoes p where p.id=participacao_id and (select app.eu()) in (p.irmao_id,p.anfitriao_id)));
create policy ler on public.lancamentos for select to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm()));
create policy ler on public.faturas for select to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm()));
create policy ler on public.visitante_anfitrioes for select to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm()));
create policy ler on public.visitantes for select to authenticated using ((select app.e_adm()) or exists(select 1 from public.visitante_anfitrioes a where a.visitante_id=id and a.irmao_id=(select app.eu())));
-- só o próprio
create policy ler on public.votos for select to authenticated using (irmao_id=(select app.eu()));
create policy ler on public.avaliacoes_feitas for select to authenticated using (irmao_id=(select app.eu()));
create policy tudo on public.push_inscricoes for all to authenticated using (irmao_id=(select app.eu())) with check (irmao_id=(select app.eu()));
grant insert, delete on public.push_inscricoes to authenticated;
-- só adm
do $$ declare t text; begin foreach t in array array['evento_compras','evento_despesas','visualizacoes','bebidas_custo','estoque_movimentos','caixa','auditoria'] loop
 execute format('create policy ler on public.%I for select to authenticated using ((select app.e_adm()))',t); end loop;
 foreach t in array array['irmaos','irmaos_privado','configuracao','eventos','evento_compras','bebidas','bebidas_custo','participacoes_privado','votacoes','votacao_opcoes','visitantes'] loop
 execute format('create policy adm_inclui on public.%I for insert to authenticated with check ((select app.e_adm()))',t);
 execute format('create policy adm_altera on public.%I for update to authenticated using ((select app.e_adm())) with check ((select app.e_adm()))',t);
 execute format('create policy adm_exclui on public.%I for delete to authenticated using ((select app.e_adm()))',t); end loop; end $$;
grant insert(nome,aniv_dia,aniv_mes,adm,ativo), update(nome,aniv_dia,aniv_mes,adm,ativo) on public.irmaos to authenticated;
grant insert, update on public.irmaos_privado to authenticated;
grant update(nome_loja,pix_chave,pix_nome,pix_cidade,dia_vencimento) on public.configuracao to authenticated;
grant insert(nome,tipo,data,hora,local,prazo,vagas,cardapio,cobranca,valor,visitante_paga,bebidas_inclusas,sessao_grau,sessao_hora), update(nome,tipo,data,hora,local,prazo,vagas,cardapio,cobranca,valor,visitante_paga,bebidas_inclusas,sessao_grau,sessao_hora) on public.eventos to authenticated;
grant insert, update, delete on public.evento_compras, public.votacoes, public.votacao_opcoes to authenticated;
grant insert(nome,volume,preco,minimo,foto_path,ativa), update(nome,volume,preco,minimo,foto_path,ativa) on public.bebidas to authenticated;
grant update(custo) on public.bebidas_custo to authenticated;
grant update(restricao,pagador,veio_sessao,veio_agape) on public.participacoes_privado to authenticated;
grant update(nome,grau,loja), delete on public.visitantes to authenticated;

-- fotos das bebidas
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('bebidas','bebidas',true,2097152,array['image/jpeg','image/png','image/webp']);
create policy bebidas_adm_ler on storage.objects for select to authenticated using (bucket_id='bebidas' and (select app.e_adm()));
create policy bebidas_adm_incluir on storage.objects for insert to authenticated with check (bucket_id='bebidas' and (select app.e_adm()));
create policy bebidas_adm_alterar on storage.objects for update to authenticated using (bucket_id='bebidas' and (select app.e_adm())) with check (bucket_id='bebidas' and (select app.e_adm()));
create policy bebidas_adm_excluir on storage.objects for delete to authenticated using (bucket_id='bebidas' and (select app.e_adm()));
revoke execute on all functions in schema app from public;
grant execute on function app.hoje(), app.eu(), app.e_adm() to authenticated, service_role;
