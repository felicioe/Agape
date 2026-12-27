alter table public.eventos add sessao_publica boolean not null default false, add constraint publica_so_magna check (not sessao_publica or (sessao_tipo='Magna' and sessao_grau='Aprendiz'));
grant insert(sessao_publica), update(sessao_publica) on public.eventos to authenticated;
create or replace function public.levar_convidado(p_evento uuid,p_nome text,p_grau text,p_loja text,p_resposta text,p_guardar boolean default false,p_visitante uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); e public.eventos:=app.trava(p_evento); vd uuid; r uuid; g text[]:=array['Aprendiz','Companheiro','Mestre','Mestre Instalado']; begin
 if e.status<>'aberto' or app.hoje()>e.prazo then raise exception 'A lista está fechada. Fale com o Mestre de Banquetes.'; end if;
 if not exists(select 1 from public.participacoes where evento_id=e.id and irmao_id=i and resposta<>'N') then raise exception 'Confirme a sua presença antes de levar convidado.'; end if;
 if coalesce(btrim(p_nome),'')='' then raise exception 'Informe o nome do convidado.'; end if;
 perform app.confere_resposta(e,p_resposta); if p_resposta='N' then raise exception 'Resposta inválida.'; end if;
 if p_resposta in ('S','SA') then
  if p_grau='Não maçom' then
   if not e.sessao_publica then raise exception 'Quem não é maçom só pode participar do ágape.'; end if;
  else
   if least(array_position(g,p_grau),3)<array_position(g,e.sessao_grau) then raise exception 'O grau do convidado não permite esta sessão.'; end if;
   if coalesce(btrim(p_loja),'')='' then raise exception 'Informe a Loja do convidado.'; end if; end if; end if;
 if p_resposta in ('SA','A') then perform app.confere_vaga(e); end if;
 if p_visitante is not null then select visitante_id into vd from public.visitante_anfitrioes where visitante_id=p_visitante and irmao_id=i; if vd is null then raise exception 'Visitante não encontrado.'; end if;
  update public.visitantes set grau=p_grau, loja=nullif(btrim(p_loja),'') where id=vd;
 elsif p_guardar then insert into public.visitantes(nome,grau,loja) values (btrim(p_nome),p_grau,nullif(btrim(p_loja),'')) returning id into vd; insert into public.visitante_anfitrioes values (vd,i); end if;
 insert into public.participacoes(evento_id,visitante_id,convidado_nome,convidado_grau,convidado_loja,anfitriao_id,resposta) values (e.id,vd,btrim(p_nome),p_grau,nullif(btrim(p_loja),''),i,p_resposta) returning id into r;
 update public.participacoes_privado set pagador=e.visitante_paga where participacao_id=r; return r; end $$;
create function app.protege_publica() returns trigger language plpgsql security definer set search_path='' as $$ begin
 if old.sessao_publica and not new.sessao_publica and exists(select 1 from public.participacoes where evento_id=old.id and convidado_grau='Não maçom' and resposta in ('S','SA')) then raise exception 'Já há convidados não maçons na sessão. Ela precisa continuar pública.'; end if; return new; end $$;
revoke all on function app.protege_publica() from public;
create trigger protege_publica before update on public.eventos for each row execute function app.protege_publica();
