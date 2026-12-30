-- O irmão fecha a própria conta antes do fim do mês. p_valor é o total que ele viu na tela: se mudou, nada é gerado.
create function public.fechar_minha_conta(p_valor numeric) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); t numeric; f uuid; dv int; c date:=date_trunc('month',app.hoje())::date; begin
 lock table public.lancamentos in share row exclusive mode;
 select coalesce(sum(valor),0) into t from public.lancamentos where irmao_id=i and fatura_id is null;
 if t<=0 then raise exception 'Não há consumo em aberto.'; end if;
 if p_valor is distinct from t then raise exception 'O valor mudou. Confira e tente de novo.'; end if;
 select dia_vencimento into dv from public.configuracao;
 insert into public.faturas(irmao_id,competencia,valor,vencimento) values (i,c,t,(c+interval '1 month')::date+dv-1) returning id into f;
 update public.lancamentos set fatura_id=f where irmao_id=i and fatura_id is null; return f; end $$;
revoke all on function public.fechar_minha_conta(numeric) from public, anon; grant execute on function public.fechar_minha_conta(numeric) to authenticated;
notify pgrst,'reload schema';
