create or replace function app.protege_pagador() returns trigger language plpgsql security definer set search_path='' as $$ declare hosp uuid; tratado boolean; begin
 if new.pagador is distinct from old.pagador then
  select p.anfitriao_id, ev.reembolso_em is not null or ev.status='encerrado' into hosp,tratado from public.participacoes p join public.eventos ev on ev.id=p.evento_id where p.id=new.participacao_id;
  if old.pago_em is not null or old.na_conta or tratado then raise exception 'O pagamento já foi tratado. O pagador não pode mudar.'; end if;
  if hosp is null and new.pagador<>'proprio' then raise exception 'Só o valor de convidado pode ter outro pagador.'; end if; end if; return new; end $$;
