-- evento sem ágape: só lista de confirmação, sem custo e sem rateio
alter table public.eventos add column tem_agape boolean not null default true, add constraint sem_agape_gratuito check (tem_agape or cobranca='gratuito');

create or replace function app.confere_resposta(e public.eventos,r text) returns void language plpgsql immutable set search_path='' as $$ begin
 if r not in ('SA','S','A','N') then raise exception 'Resposta inválida.'; end if;
 if e.sessao_grau is null and r in ('SA','S') then raise exception 'Este evento não tem sessão.'; end if;
 if not e.tem_agape and e.sessao_grau is not null and r in ('SA','A') then raise exception 'Este evento não tem ágape.'; end if; end $$;

create or replace function app.confere_vaga(e public.eventos) returns void language plpgsql stable set search_path='' as $$ begin
 if (select count(*) from public.participacoes where evento_id=e.id and resposta in ('SA','A'))>=e.vagas then raise exception '%',case when e.tem_agape then 'As vagas do ágape acabaram.' else 'As vagas acabaram.' end; end if; end $$;

create function app.protege_agape() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if exists(select 1 from public.participacoes p where p.evento_id=new.id and p.resposta in ('SA','A')) then
  if new.sessao_grau is not null then raise exception 'Já há confirmados no ágape. Ele não pode ser retirado.'; end if;
  if exists(select 1 from public.participacoes p join public.participacoes_privado v on v.participacao_id=p.id where p.evento_id=new.id and (v.pago_em is not null or v.na_conta)) then raise exception 'Já há pagamentos. O ágape não pode ser retirado.'; end if; end if;
 return new; end $$;
revoke all on function app.protege_agape() from public;
create trigger protege_agape before update on public.eventos for each row when (not new.tem_agape and (old.tem_agape or old.sessao_grau is distinct from new.sessao_grau)) execute function app.protege_agape();

-- evento sem ágape não entra na conta de presença em ágapes
create or replace function public.frequencia(p_ano integer default null) returns table(irmao_id uuid,sessoes integer,total_sessoes integer,agapes integer,total_agapes integer) language plpgsql stable security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); a boolean:=app.e_adm(); y int:=coalesce(p_ano,extract(year from app.hoje())::int); begin
 return query with ev as (select e.id,e.sessao_grau is not null s,e.tem_agape g from public.eventos e where e.status in ('fechado','encerrado') and e.data<=app.hoje() and extract(year from e.data)=y)
 select m.id,count(*) filter(where v.veio_sessao)::int,count(*) filter(where ev.s)::int,count(*) filter(where v.veio_agape and ev.g)::int,count(*) filter(where ev.g)::int from public.irmaos m left join ev on true left join public.participacoes p on p.evento_id=ev.id and p.irmao_id=m.id left join public.participacoes_privado v on v.participacao_id=p.id where m.ativo and (a or m.id=i) group by m.id; end $$;
