-- Garrafa dividida entre irmãos: uma unidade, um lançamento por irmão, o mesmo código de rateio.
alter table public.bebidas add column divisivel boolean not null default false;
alter table public.lancamentos add column rateio uuid;
create index lancamentos_rateio_idx on public.lancamentos(rateio) where rateio is not null;

create function public.dividir_bebida(p_bebida uuid, p_irmaos uuid[]) returns uuid
language plpgsql security definer set search_path to '' as $$
declare i uuid:=app.exige_irmao(); a boolean:=app.e_adm(); b public.bebidas; ids uuid[]; n int; cent int; r uuid:=gen_random_uuid(); l uuid; k int; c numeric; quem text; begin
 select array_agg(x order by x) into ids from (select distinct unnest(p_irmaos) x) t where x is not null; n:=coalesce(cardinality(ids),0);
 if n<2 or n>30 then raise exception 'Escolha ao menos dois irmãos.'; end if;
 if not a and not i=any(ids) then raise exception 'Você precisa participar da divisão.'; end if;
 if (select count(*) from public.irmaos where id=any(ids) and ativo)<>n then raise exception 'Irmão não encontrado.'; end if;
 select * into b from public.bebidas where id=p_bebida and ativa for update; if not found then raise exception 'Bebida não encontrada.'; end if;
 if not b.divisivel then raise exception 'Esta bebida não pode ser dividida.'; end if;
 if b.estoque<1 then raise exception 'Estoque insuficiente de %.',b.nome; end if;
 cent:=round(b.preco*100); if cent<n then raise exception 'O preço é baixo demais para dividir.'; end if;
 select nome into quem from public.irmaos where id=i; select custo into c from public.bebidas_custo where bebida_id=b.id;
 update public.bebidas set estoque=estoque-1 where id=b.id;
 -- Os centavos que sobram ficam com os primeiros, e a soma fecha com o preço. Só a primeira parte carrega a unidade do estoque.
 for k in 1..n loop
  insert into public.lancamentos(irmao_id,tipo,bebida_id,quantidade,descricao,valor,criado_por,rateio)
  values (ids[k],'bebida',b.id,case when k=1 then 1 else 0 end,b.nome||' dividida por '||n||' (lançada por '||quem||')',(cent/n+case when k<=cent%n then 1 else 0 end)/100.0,i,r) returning id into l;
  if k=1 then insert into public.estoque_movimentos(bebida_id,tipo,quantidade,custo_unitario,lancamento_id,criado_por) values (b.id,'consumo',-1,c,l,i); end if;
 end loop; return r; end $$;
revoke all on function public.dividir_bebida(uuid,uuid[]) from public, anon;
grant execute on function public.dividir_bebida(uuid,uuid[]) to authenticated;

-- Estornar uma parte desfaz a divisão inteira; só quem lançou (5 minutos) ou o adm.
create or replace function public.estornar(p_lancamento uuid) returns void
language plpgsql security definer set search_path to '' as $$
declare i uuid:=app.exige_irmao(); a boolean:=app.e_adm(); l public.lancamentos; n uuid; begin
 select * into l from public.lancamentos where id=p_lancamento and (irmao_id=i or a); if not found then raise exception 'Lançamento não encontrado.'; end if;
 perform 1 from public.lancamentos where id=l.id or (l.rateio is not null and rateio=l.rateio) order by id for update;
 if l.tipo='estorno' or exists(select 1 from public.lancamentos where estorna_id=l.id) then raise exception 'Este lançamento já foi estornado.'; end if;
 if not a and l.rateio is not null and l.criado_por<>i then raise exception 'Só quem lançou pode desfazer. Fale com ele ou com o Mestre de Banquetes.'; end if;
 if not a and (l.tipo<>'bebida' or l.criado_em<now()-interval '5 minutes') then raise exception 'O prazo para desfazer acabou. Fale com o Mestre de Banquetes.'; end if;
 if l.tipo='agape' and l.fatura_id is not null then raise exception 'Este ágape já foi faturado.'; end if;
 for l in select * from public.lancamentos x where x.id=l.id or (l.rateio is not null and x.rateio=l.rateio and x.tipo='bebida') order by x.id loop
  insert into public.lancamentos(irmao_id,tipo,bebida_id,participacao_id,quantidade,descricao,valor,para_visitante,estorna_id,criado_por,rateio) values (l.irmao_id,'estorno',l.bebida_id,l.participacao_id,-l.quantidade,'Estorno: '||l.descricao,-l.valor,l.para_visitante,l.id,i,l.rateio) returning id into n;
  if l.tipo='bebida' then
   if l.quantidade<>0 then update public.bebidas set estoque=estoque+l.quantidade where id=l.bebida_id;
    insert into public.estoque_movimentos(bebida_id,tipo,quantidade,custo_unitario,lancamento_id,criado_por) select l.bebida_id,'estorno',l.quantidade,custo_unitario,n,i from public.estoque_movimentos where lancamento_id=l.id; end if;
  else update public.participacoes_privado set na_conta=false where participacao_id=l.participacao_id; end if;
 end loop; end $$;

update public.bebidas set divisivel=true where nome in ('Coca-Cola 2 L','Coca-Cola Zero 2 L');
