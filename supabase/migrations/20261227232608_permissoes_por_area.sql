-- Permissões por área: o super adm concede funções a um irmão sem torná-lo administrador. Administrador continua com todas as áreas comuns.
-- 'simular' e 'gestoes' são funções do super adm que podem ser delegadas. Cadastro, senhas, Pix e as próprias permissões não são delegáveis por área.
create table public.permissoes(irmao_id uuid not null references public.irmaos(id) on delete cascade, area text not null check (area in ('eventos','presenca','geladeira','caixa','agenda','enquetes','intersticio','mensagens','loja','contatos','relatorios','simular','gestoes')),
 concedido_em timestamptz not null default now(), concedido_por uuid references public.irmaos(id), primary key(irmao_id,area));
create index on public.permissoes(concedido_por);
alter table public.permissoes enable row level security; revoke all on public.permissoes from anon, authenticated; grant select on public.permissoes to authenticated;
create policy ler on public.permissoes for select to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm()));
create trigger audita after insert or update or delete on public.permissoes for each row execute function app.audita();

create function app.pode(variadic p_areas text[]) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.permissoes p join public.irmaos i on i.id=p.irmao_id and i.ativo where p.irmao_id=app.eu() and p.area=any(p_areas))
  or (p_areas && array['simular','gestoes'] and app.e_super()) or (exists(select 1 from unnest(p_areas) a where a not in ('simular','gestoes')) and app.e_adm()) $$;
create function app.exige(variadic p_areas text[]) returns uuid language plpgsql stable set search_path='' as $$ begin if not app.pode(variadic p_areas) then raise exception 'Você não tem permissão para esta função.' using errcode='42501'; end if; return app.eu(); end $$;
grant execute on function app.pode(text[]) to authenticated;

create or replace function app.emite_certificado() returns boolean language sql stable security definer set search_path='' as $$ select app.pode('presenca','eventos') or app.e_chanceler() $$;
create or replace function app.exige_emissor() returns uuid language plpgsql stable set search_path='' as $$ begin if not app.emite_certificado() then raise exception 'Você não tem permissão para esta função.' using errcode='42501'; end if; return app.eu(); end $$;

do $$ declare r record; f text; n text; q text; w text; begin
 for r in select * from (values
  ('abrir_evento','''eventos'''),('fechar_lista','''eventos'''),('encerrar_evento','''eventos'''),('incluir_irmao','''eventos'''),('retirar_convidado','''eventos'''),('registrar_despesa','''eventos'''),('registrar_reembolso','''eventos'''),('marcar_presenca_agape','''eventos'''),('marcar_chamada','''eventos'''),('marcar_confirmados','''eventos'''),('dispensar_agape','''eventos'''),('chamada','''eventos'''),('lancar_agape_na_conta','''eventos'',''caixa'''),('baixar_participacoes','''eventos'',''caixa'''),
  ('contar_bebida','''geladeira'''),('repor_bebida','''geladeira'''),('criar_tablet','''geladeira'''),('desligar_tablet','''geladeira'''),('consumir','''geladeira'''),('dividir_bebida','''geladeira'''),
  ('baixar_fatura','''caixa'''),('conferir_caixa','''caixa'''),('conferir_saldo','''caixa'''),('estornar','''caixa'''),('excluir_caixa','''caixa'''),('gerar_faturas','''caixa'''),('ignorar_extrato','''caixa'''),('importar_extrato','''caixa'''),('lancar_caixa','''caixa'''),('lancar_extrato','''caixa'''),('ligar_extrato','''caixa'''),('mudar_data_caixa','''caixa'''),('pendencias','''caixa'''),('pendencias_todas','''caixa'''),('registrar_saldo_inicial','''caixa'''),
  ('compartilhar_agenda','''agenda'''),('editar_agenda','''agenda'''),('importar_agenda','''agenda'''),('vincular_agenda','''agenda'',''eventos'''),('criar_enquete','''enquetes'''),('encerrar_enquete','''enquetes'''),('gravar_intersticio','''intersticio'''),
  ('salvar_mensagem','''mensagens'''),('testar_mensagem','''mensagens'''),('gravar_nominata','''loja'''),('contatos','''contatos'''),('salvar_contato','''contatos'''),('frequencia','''relatorios'''),('media_avaliacoes','''relatorios''')) t(fn,ar) loop
  select pg_get_functiondef(p.oid) into strict f from pg_proc p where p.pronamespace='public'::regnamespace and p.proname=r.fn;
  n:=replace(replace(f,'app.exige_adm()','app.exige('||r.ar||')'),'app.e_adm()','app.pode('||r.ar||')'); if n=f then raise exception 'sem troca em %',r.fn; end if; execute n;
 end loop;
 select pg_get_functiondef('public.gravar_gestao'::regproc) into f; n:=replace(f,'app.e_super()','app.pode(''gestoes'')'); if n=f then raise exception 'gravar_gestao'; end if; execute n;
 for r in select p.*,m.ar from pg_policies p join (values
  ('public','eventos','''eventos'''),('public','evento_compras','''eventos'''),('public','evento_trabalhos','''eventos'''),('public','evento_despesas','''eventos'',''caixa'''),('public','participacoes_privado','''eventos'',''caixa'''),('public','visualizacoes','''eventos'''),('public','visitantes','''eventos'''),('public','visitante_anfitrioes','''eventos'''),('public','trabalhos','''eventos'''),
  ('public','bebidas','''geladeira'''),('public','bebidas_custo','''geladeira'''),('public','estoque_movimentos','''geladeira'''),('public','tablets','''geladeira'''),
  ('public','caixa','''caixa'''),('public','caixa_conferencias','''caixa'''),('public','caixa_extrato','''caixa'''),('public','faturas','''caixa'''),('public','lancamentos','''caixa'''),
  ('public','agenda','''agenda'''),('public','votacoes','''enquetes'''),('public','votacao_opcoes','''enquetes'''),('public','intersticio','''intersticio'''),('public','mensagens_push','''mensagens'''),('public','loja','''loja''')) m(s,t,ar) on p.schemaname=m.s and p.tablename=m.t
  where coalesce(p.qual,'')||coalesce(p.with_check,'') like '%app.e_adm()%' loop
  q:=replace(r.qual,'app.e_adm()','app.pode('||r.ar||')'); w:=replace(r.with_check,'app.e_adm()','app.pode('||r.ar||')');
  execute format('alter policy %I on %I.%I',r.policyname,r.schemaname,r.tablename)||coalesce(' using ('||q||')','')||coalesce(' with check ('||w||')','');
 end loop;
 for r in select p.*,case when p.policyname like 'bebidas%' then '''geladeira''' else '''eventos''' end ar from pg_policies p where p.schemaname='storage' and p.tablename='objects' and (p.policyname like 'bebidas_adm%' or p.policyname in ('convite_incluir','convite_excluir','trabalho_ler')) loop
  q:=replace(r.qual,'app.e_adm()','app.pode('||r.ar||')'); w:=replace(r.with_check,'app.e_adm()','app.pode('||r.ar||')');
  execute format('alter policy %I on storage.objects',r.policyname)||coalesce(' using ('||q||')','')||coalesce(' with check ('||w||')','');
 end loop;
end $$;

-- Quem edita gestões por permissão não pode nomear a si mesmo para um cargo que dá acesso de administrador.
create function app.protege_gestao() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if new.cargo<>'Chanceler' and new.irmao_id=app.eu() and not app.e_super() then raise exception 'Só o super administrador pode colocar você neste cargo.' using errcode='42501'; end if; return new; end $$;
create trigger protege_gestao before insert or update on public.gestoes for each row execute function app.protege_gestao();

-- Quem recebeu 'simular' não simula administradores; o super adm simula qualquer um.
create or replace function app.eu() returns uuid language plpgsql stable security definer set search_path='' as $$
declare r uuid; s boolean; v text; d boolean; begin
 select i.id,i.super_adm into r,s from public.irmaos i where i.user_id=auth.uid() and i.ativo
  and exists(select 1 from auth.sessions x where x.user_id=i.user_id and x.id::text=(auth.jwt()->>'session_id'));
 if not app.simulando() then return r; end if;
 d:=not coalesce(s,false) and exists(select 1 from public.permissoes where irmao_id=r and area='simular');
 if r is null or not (s or d) then raise exception 'Você não tem permissão para simular um irmão.' using errcode='42501'; end if;
 if current_setting('transaction_read_only')<>'on' then raise exception 'Você está simulando um irmão. Saia da simulação para alterar algo.' using errcode='P0001'; end if;
 v:=current_setting('request.headers',true)::json->>'x-ver-como';
 if d and exists(select 1 from public.irmaos i where i.id::text=v and app.irmao_adm(i.id)) then raise exception 'Só o super administrador simula um administrador.' using errcode='42501'; end if;
 return (select id from public.irmaos where id::text=v and ativo); end $$;
create or replace function public.registrar_simulacao(p_irmao uuid) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige('simular'); begin
 if not exists(select 1 from public.irmaos where id=p_irmao and ativo) then raise exception 'Irmão não encontrado.'; end if;
 if not app.e_super() and app.irmao_adm(p_irmao) then raise exception 'Só o super administrador simula um administrador.' using errcode='42501'; end if;
 insert into public.auditoria(quem,tabela,acao,depois) values (a,'simulacao','VER',jsonb_build_object('irmao_id',p_irmao)); end $$;

create function public.salvar_permissoes(p_irmao uuid, p_areas text[], p_adm boolean) returns void language plpgsql security definer set search_path='' as $$
declare a uuid; m public.irmaos; begin
 if not app.e_super() then raise exception 'Só o super administrador define permissões.' using errcode='42501'; end if; a:=app.eu();
 select * into m from public.irmaos where id=p_irmao and ativo for update; if not found then raise exception 'Irmão não encontrado.'; end if; if m.super_adm then raise exception 'O super administrador já tem todas as funções.'; end if; if p_adm is null then raise exception 'Informe o papel.'; end if;
 if m.adm<>p_adm then update public.irmaos set adm=p_adm where id=p_irmao; end if;
 delete from public.permissoes where irmao_id=p_irmao and area<>all(coalesce(p_areas,'{}'));
 insert into public.permissoes(irmao_id,area,concedido_por) select p_irmao,x,a from unnest(coalesce(p_areas,'{}')) x on conflict do nothing; end $$;

create function public.cims() returns table(irmao_id uuid,cim text) language plpgsql stable security definer set search_path='' as $$ begin perform app.exige('intersticio'); return query select p.irmao_id,p.cim from public.irmaos_privado p where p.cim is not null; end $$;

drop function public.meu_perfil();
create function public.meu_perfil() returns table(id uuid,nome text,grau text,adm boolean,super_adm boolean,chanceler boolean,areas text[]) language sql stable security definer set search_path='' as $$ select i.id,i.nome,i.grau,app.e_adm(),i.super_adm,app.e_chanceler(),coalesce((select array_agg(p.area order by p.area) from public.permissoes p where p.irmao_id=i.id),'{}') from public.irmaos i where i.id=app.eu() $$;
revoke all on function public.salvar_permissoes(uuid,text[],boolean), public.cims(), public.meu_perfil() from public, anon; grant execute on function public.salvar_permissoes(uuid,text[],boolean), public.cims(), public.meu_perfil() to authenticated;
notify pgrst,'reload schema';
