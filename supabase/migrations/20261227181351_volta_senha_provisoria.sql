-- Decisão do super administrador em 27/12/2026: entrada com CIM + senha provisória, com troca obrigatória pelo PIN.
-- Os demais controles de reforco_controles_agape continuam valendo (limite de pedidos, sessão revogada, enquetes, presença, saldo e auditoria).
create or replace function app.codigo_ok(p_irmao uuid,p_codigo text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from app.acesso where irmao_id=p_irmao and codigo_expira>now() and codigo_hash=encode(extensions.digest(upper(btrim(p_codigo)),'sha256'),'hex'))
  or exists(select 1 from public.irmaos i, app.segredo s where i.id=p_irmao and i.ativo and i.user_id is null and s.provisoria=btrim(p_codigo)) $$;
grant execute on function public.senha_provisoria(),public.redefinir_senha(uuid) to authenticated;
revoke execute on function public.gerar_codigo_acesso(uuid) from authenticated;
