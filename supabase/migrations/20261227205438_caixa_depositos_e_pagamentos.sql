-- Caixa do Ágape como extrato da conta bancária: saldo inicial com data, depósitos, pagamentos e conferência com o banco.
-- grupo: linhas do mesmo Pix (uma fatura pode virar ágape + geladeira). manual: lançado na tela do Caixa, pode ser corrigido ou excluído até ser conferido.
alter table public.caixa drop constraint caixa_valor_check, drop constraint caixa_categoria_check;
alter table public.caixa add constraint caixa_valor_check check (valor<>0 or categoria='saldo'),
 add constraint caixa_categoria_check check (categoria in ('saldo','refeicoes','geladeira','outros')),
 add column irmao_id uuid references public.irmaos(id), add column terceiro text check (length(btrim(terceiro)) between 2 and 120),
 add column participacao_id uuid references public.participacoes(id), add column despesa_id uuid references public.evento_despesas(id),
 add column grupo uuid not null default gen_random_uuid(), add column manual boolean not null default false,
 add column conferido_em timestamptz, add column conferido_por uuid references public.irmaos(id);
create index caixa_irmao_id_idx on public.caixa(irmao_id); create index caixa_grupo_idx on public.caixa(grupo); create index caixa_data_idx on public.caixa(data);
create index caixa_participacao_id_idx on public.caixa(participacao_id); create index caixa_despesa_id_idx on public.caixa(despesa_id); create index caixa_conferido_por_idx on public.caixa(conferido_por);

create table public.caixa_conferencias(id uuid primary key default gen_random_uuid(), data date not null, saldo_banco numeric(12,2) not null, saldo_app numeric(12,2) not null, criado_em timestamptz not null default now(), criado_por uuid references public.irmaos(id));
create index on public.caixa_conferencias(criado_por);
alter table public.caixa_conferencias enable row level security; revoke all on public.caixa_conferencias from anon, authenticated; grant select on public.caixa_conferencias to authenticated;
create policy ler on public.caixa_conferencias for select to authenticated using ((select app.e_adm()));

create function app.confere_data_caixa(p_data date) returns void language plpgsql stable set search_path='' as $$ declare s date; begin
 if p_data is null then raise exception 'Informe a data.'; end if; if p_data>app.hoje() then raise exception 'A data não pode ser futura.'; end if;
 select data into s from public.caixa where categoria='saldo'; if p_data<s then raise exception 'A data é anterior ao saldo inicial, de %.',to_char(s,'DD/MM/YYYY'); end if; end $$;

drop function public.registrar_saldo_inicial(numeric);
create function public.registrar_saldo_inicial(p_valor numeric, p_data date default null) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); d date:=coalesce(p_data,app.hoje()); m date; begin
 if p_valor is null then raise exception 'Informe o saldo.'; end if; if d>app.hoje() then raise exception 'A data não pode ser futura.'; end if;
 lock table public.caixa in share row exclusive mode;
 select min(data) into m from public.caixa where categoria<>'saldo'; if m<d then raise exception 'Já existe lançamento em %, antes desta data.',to_char(m,'DD/MM/YYYY'); end if;
 if exists(select 1 from public.caixa where conferido_em is not null) then raise exception 'Há lançamentos conferidos com o banco. Desmarque a conferência antes de mudar o saldo inicial.'; end if;
 update public.caixa set valor=round(p_valor,2),data=d where categoria='saldo';
 if not found then insert into public.caixa(data,descricao,valor,categoria,criado_por) values (d,'Saldo inicial',round(p_valor,2),'saldo',a); end if; end $$;

drop function public.baixar_participacoes(uuid[]);
create function public.baixar_participacoes(p_ids uuid[], p_data date default null, p_grupo uuid default null) returns numeric language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); x record; t numeric:=0; q numeric; d date:=coalesce(p_data,app.hoje()); begin
 perform app.confere_data_caixa(d);
 for x in select v.participacao_id id,e as ev,coalesce(m.nome,p.convidado_nome) nome,coalesce(p.irmao_id,p.anfitriao_id) quem from public.participacoes_privado v join public.participacoes p on p.id=v.participacao_id join public.eventos e on e.id=p.evento_id left join public.irmaos m on m.id=p.irmao_id where v.participacao_id=any(p_ids) and v.pago_em is null and not v.na_conta and v.pagador<>'loja' and p.resposta in ('SA','A') and app.cobravel(e) for update of v loop
  q:=app.valor_cota(x.ev); update public.participacoes_privado set pago_em=now(),valor_pago=q where participacao_id=x.id;
  insert into public.caixa(data,descricao,valor,categoria,evento_id,criado_por,irmao_id,participacao_id,grupo) values (d,'Pix '||(x.ev).nome||': '||x.nome,q,'refeicoes',(x.ev).id,a,x.quem,x.id,coalesce(p_grupo,gen_random_uuid())); t:=t+q; end loop;
 if t=0 then raise exception 'Não há valor em aberto.'; end if; return t; end $$;

drop function public.baixar_fatura(uuid);
create function public.baixar_fatura(p_fatura uuid, p_data date default null, p_grupo uuid default null) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); f public.faturas; g numeric; n text; d date:=coalesce(p_data,app.hoje()); u uuid:=coalesce(p_grupo,gen_random_uuid()); begin
 perform app.confere_data_caixa(d);
 select * into f from public.faturas where id=p_fatura and pago_em is null for update; if not found then raise exception 'Fatura não encontrada ou já paga.'; end if;
 update public.faturas set pago_em=now() where id=f.id; select nome into n from public.irmaos where id=f.irmao_id;
 select coalesce(sum(valor),0) into g from public.lancamentos where fatura_id=f.id and participacao_id is not null;
 if g<>0 then insert into public.caixa(data,descricao,valor,categoria,fatura_id,criado_por,irmao_id,grupo) values (d,'Ágape via fatura: '||n,g,'refeicoes',f.id,a,f.irmao_id,u); end if;
 if f.valor-g<>0 then insert into public.caixa(data,descricao,valor,categoria,fatura_id,criado_por,irmao_id,grupo) values (d,'Fatura de bebidas: '||n,f.valor-g,'geladeira',f.id,a,f.irmao_id,u); end if; end $$;

-- Depósito (crédito) ou pagamento (débito). p_itens: [{tipo:'evento'|'fatura', id}] do irmão, para dar baixa com o mesmo Pix.
create function public.lancar_caixa(p_tipo text, p_data date, p_valor numeric, p_irmao uuid, p_terceiro text, p_descricao text, p_categoria text, p_evento uuid default null, p_itens jsonb default '[]') returns uuid
language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); g uuid:=gen_random_uuid(); v numeric:=round(p_valor,2); t numeric:=0; j jsonb; ids uuid[]; e public.eventos; dsp uuid; ter text:=nullif(btrim(p_terceiro),''); ds text:=nullif(btrim(p_descricao),''); n text; begin
 if p_tipo is null or p_tipo not in ('deposito','pagamento') then raise exception 'Escolha depósito ou pagamento.'; end if;
 perform app.confere_data_caixa(p_data); if v is null or v<=0 then raise exception 'Informe o valor.'; end if;
 if (p_irmao is null)=(ter is null) then raise exception 'Informe o irmão ou o nome do terceiro.'; end if;
 if p_irmao is not null then select nome into n from public.irmaos where id=p_irmao; if n is null then raise exception 'Irmão não encontrado.'; end if; end if;
 if p_categoria is null or p_categoria not in ('refeicoes','geladeira','outros') then raise exception 'Escolha a que se refere.'; end if;
 if p_tipo='deposito' then
  if p_evento is not null then raise exception 'O depósito não é despesa de ágape.'; end if;
  for j in select x from jsonb_array_elements(coalesce(p_itens,'[]')) x loop
   if p_irmao is null then raise exception 'Escolha o irmão para dar baixa.'; end if;
   if j->>'tipo'='fatura' then
    if not exists(select 1 from public.faturas where id=(j->>'id')::uuid and irmao_id=p_irmao and pago_em is null) then raise exception 'Fatura não encontrada ou já paga.'; end if;
    perform public.baixar_fatura((j->>'id')::uuid,p_data,g);
   else
    select array_agg(p.id) into ids from public.participacoes p join public.participacoes_privado q on q.participacao_id=p.id where p.evento_id=(j->>'id')::uuid and p.resposta in ('SA','A') and q.pago_em is null and not q.na_conta and (p.irmao_id=p_irmao or (p.anfitriao_id=p_irmao and q.pagador='anfitriao'));
    perform public.baixar_participacoes(coalesce(ids,'{}'),p_data,g);
   end if; end loop;
  select coalesce(sum(valor),0) into t from public.caixa where grupo=g;
  if t>v then raise exception 'O depósito é menor que o valor marcado (R$ %).',replace(to_char(t,'FM999990.00'),'.',','); end if;
  if v>t then insert into public.caixa(data,descricao,valor,categoria,criado_por,irmao_id,terceiro,grupo,manual) values (p_data,coalesce(ds,case when t>0 then 'Sobra do depósito' else 'Depósito' end),v-t,p_categoria,a,p_irmao,ter,g,true); end if;
 else
  if coalesce(jsonb_array_length(p_itens),0)>0 then raise exception 'Pagamento não dá baixa em cobrança.'; end if; if ds is null then raise exception 'Descreva o pagamento.'; end if;
  if p_evento is not null then e:=app.trava(p_evento); if e.status='encerrado' then raise exception 'O evento já foi encerrado.'; end if; if not e.tem_agape then raise exception 'Este evento não tem ágape.'; end if;
   insert into public.evento_despesas(evento_id,descricao,valor) values (e.id,ds,v) returning id into dsp; end if;
  insert into public.caixa(data,descricao,valor,categoria,evento_id,criado_por,irmao_id,terceiro,despesa_id,grupo,manual) values (p_data,ds||coalesce(': '||e.nome,''),-v,case when dsp is null then p_categoria else 'refeicoes' end,p_evento,a,p_irmao,ter,dsp,g,true);
 end if; return g; end $$;

-- Desfaz o lançamento inteiro e reabre o que ele tinha quitado. Só o que foi lançado na conta e ainda não foi conferido.
create function public.excluir_caixa(p_grupo uuid) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); x public.caixa; begin
 perform 1 from public.caixa where grupo=p_grupo for update; if not found then raise exception 'Lançamento não encontrado.'; end if;
 if exists(select 1 from public.caixa where grupo=p_grupo and conferido_em is not null) then raise exception 'Este lançamento já foi conferido com o banco. Desmarque antes de excluir.'; end if;
 if exists(select 1 from public.caixa where grupo=p_grupo and not manual and participacao_id is null and fatura_id is null) then raise exception 'Este lançamento veio de outra tela e não pode ser excluído aqui.'; end if;
 if exists(select 1 from public.caixa c join public.eventos e on e.id=c.evento_id where c.grupo=p_grupo and e.status='encerrado') then raise exception 'O evento já foi encerrado.'; end if;
 for x in select * from public.caixa where grupo=p_grupo loop
  if x.fatura_id is not null then update public.faturas set pago_em=null where id=x.fatura_id; end if;
  if x.participacao_id is not null then update public.participacoes_privado set pago_em=null,valor_pago=null where participacao_id=x.participacao_id; end if;
  delete from public.caixa where id=x.id; if x.despesa_id is not null then delete from public.evento_despesas where id=x.despesa_id; end if;
 end loop; end $$;

-- Acerta a data do lançamento com a do extrato do banco.
create function public.mudar_data_caixa(p_grupo uuid, p_data date) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); begin perform app.confere_data_caixa(p_data);
 if exists(select 1 from public.caixa where grupo=p_grupo and (conferido_em is not null or categoria='saldo')) then raise exception 'Este lançamento já foi conferido com o banco.'; end if;
 update public.caixa set data=p_data where grupo=p_grupo; if not found then raise exception 'Lançamento não encontrado.'; end if; end $$;

create function public.conferir_caixa(p_grupo uuid, p_sim boolean) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); begin
 update public.caixa set conferido_em=case when p_sim then coalesce(conferido_em,now()) end,conferido_por=case when p_sim then a end where grupo=p_grupo and categoria<>'saldo'; if not found then raise exception 'Lançamento não encontrado.'; end if; end $$;

create function public.conferir_saldo(p_data date, p_saldo numeric) returns numeric language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); s numeric; begin perform app.confere_data_caixa(p_data); if p_saldo is null then raise exception 'Informe o saldo do banco.'; end if;
 if not exists(select 1 from public.caixa where categoria='saldo') then raise exception 'Informe antes o saldo inicial.'; end if;
 select coalesce(sum(valor),0) into s from public.caixa where data<=p_data;
 insert into public.caixa_conferencias(data,saldo_banco,saldo_app,criado_por) values (p_data,round(p_saldo,2),s,a); return round(p_saldo,2)-s; end $$;

revoke all on function public.registrar_saldo_inicial(numeric,date), public.baixar_participacoes(uuid[],date,uuid), public.baixar_fatura(uuid,date,uuid), public.lancar_caixa(text,date,numeric,uuid,text,text,text,uuid,jsonb), public.excluir_caixa(uuid), public.mudar_data_caixa(uuid,date), public.conferir_caixa(uuid,boolean), public.conferir_saldo(date,numeric) from public, anon;
grant execute on function public.registrar_saldo_inicial(numeric,date), public.baixar_participacoes(uuid[],date,uuid), public.baixar_fatura(uuid,date,uuid), public.lancar_caixa(text,date,numeric,uuid,text,text,text,uuid,jsonb), public.excluir_caixa(uuid), public.mudar_data_caixa(uuid,date), public.conferir_caixa(uuid,boolean), public.conferir_saldo(date,numeric) to authenticated;
notify pgrst,'reload schema';
