-- Extrato do banco (OFX): cada linha entra uma vez e é ligada a um lançamento do Caixa, vira um lançamento novo ou é ignorada.
create table public.caixa_extrato(id uuid primary key default gen_random_uuid(), chave text not null unique check (length(chave)<=200), data date not null, valor numeric(12,2) not null check (valor<>0), descricao text not null check (length(descricao)<=200),
 grupo uuid, ignorado boolean not null default false, criado_em timestamptz not null default now(), criado_por uuid references public.irmaos(id));
create index on public.caixa_extrato(grupo); create index on public.caixa_extrato(criado_por);
alter table public.caixa_extrato enable row level security; revoke all on public.caixa_extrato from anon, authenticated; grant select on public.caixa_extrato to authenticated;
create policy ler on public.caixa_extrato for select to authenticated using ((select app.e_adm()));

create function public.importar_extrato(p_itens jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); s date; t int; antes int; n int; begin
 select data into s from public.caixa where categoria='saldo'; if s is null then raise exception 'Informe antes o saldo inicial do Caixa.'; end if;
 t:=coalesce(jsonb_array_length(p_itens),0); if t=0 then raise exception 'O arquivo não tem lançamentos.'; end if; if t>2000 then raise exception 'O arquivo tem lançamentos demais. Exporte um período menor.'; end if;
 select count(*) into antes from jsonb_array_elements(p_itens) j where (j->>'data')::date<s;
 insert into public.caixa_extrato(chave,data,valor,descricao,criado_por) select left(j->>'chave',200),(j->>'data')::date,round((j->>'valor')::numeric,2),left(coalesce(nullif(btrim(j->>'descricao'),''),'Sem descrição'),200),a from jsonb_array_elements(p_itens) j where (j->>'data')::date between s and app.hoje() and round((j->>'valor')::numeric,2)<>0 on conflict (chave) do nothing;
 get diagnostics n=row_count; return jsonb_build_object('novos',n,'antes',antes,'repetidos',t-antes-n); end $$;

create function public.ligar_extrato(p_id uuid, p_grupo uuid) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); x public.caixa_extrato; v numeric; begin
 select * into x from public.caixa_extrato where id=p_id and grupo is null for update; if not found then raise exception 'Esta linha do extrato já foi tratada.'; end if;
 perform 1 from public.caixa where grupo=p_grupo for update; select sum(valor) into v from public.caixa where grupo=p_grupo and categoria<>'saldo';
 if v is null then raise exception 'Lançamento não encontrado.'; end if; if v<>x.valor then raise exception 'O valor do lançamento é diferente do extrato.'; end if;
 if exists(select 1 from public.caixa_extrato where grupo=p_grupo) then raise exception 'Este lançamento já está ligado a outra linha do extrato.'; end if;
 update public.caixa set data=x.data,conferido_em=coalesce(conferido_em,now()),conferido_por=coalesce(conferido_por,a) where grupo=p_grupo; update public.caixa_extrato set grupo=p_grupo,ignorado=false where id=x.id; end $$;

create function public.lancar_extrato(p_id uuid, p_irmao uuid, p_terceiro text, p_descricao text, p_categoria text, p_evento uuid default null, p_itens jsonb default '[]') returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); x public.caixa_extrato; g uuid; begin
 select * into x from public.caixa_extrato where id=p_id and grupo is null for update; if not found then raise exception 'Esta linha do extrato já foi tratada.'; end if;
 g:=public.lancar_caixa(case when x.valor>0 then 'deposito' else 'pagamento' end,x.data,abs(x.valor),p_irmao,p_terceiro,p_descricao,p_categoria,p_evento,p_itens);
 perform public.ligar_extrato(x.id,g); return g; end $$;

create function public.ignorar_extrato(p_id uuid, p_sim boolean) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); begin update public.caixa_extrato set ignorado=coalesce(p_sim,true) where id=p_id and grupo is null; if not found then raise exception 'Esta linha do extrato já foi tratada.'; end if; end $$;

-- Lançamento excluído devolve a linha do extrato para a fila.
create function app.solta_extrato() returns trigger language plpgsql security definer set search_path='' as $$ begin update public.caixa_extrato set grupo=null where grupo=old.grupo; return null; end $$;
create trigger solta_extrato after delete on public.caixa for each row execute function app.solta_extrato();

create function public.pendencias_todas() returns table(irmao_id uuid,tipo text,id uuid,titulo text,valor numeric) language plpgsql stable security definer set search_path='' as $$ begin
 perform app.exige_adm(); return query select i.id,p.tipo,p.id,p.titulo,p.valor from public.irmaos i cross join lateral public.pendencias(i.id) p; end $$;
revoke all on function public.importar_extrato(jsonb), public.ligar_extrato(uuid,uuid), public.lancar_extrato(uuid,uuid,text,text,text,uuid,jsonb), public.ignorar_extrato(uuid,boolean), public.pendencias_todas() from public, anon;
grant execute on function public.importar_extrato(jsonb), public.ligar_extrato(uuid,uuid), public.lancar_extrato(uuid,uuid,text,text,text,uuid,jsonb), public.ignorar_extrato(uuid,boolean), public.pendencias_todas() to authenticated;
notify pgrst,'reload schema';
