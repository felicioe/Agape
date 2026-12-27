-- tipo de sessão em lista (econômica, magna, administrativa, branca), grau e câmara de estudos para os graus abaixo
alter table public.eventos drop constraint eventos_sessao_tipo_check, drop constraint publica_so_magna;
alter table public.eventos add column camara boolean, alter column sessao_tipo set default 'Econômica',
 add constraint eventos_sessao_tipo_check check (sessao_tipo in ('Econômica','Ordinária','Magna','Administrativa','Branca','Câmara de estudos')),
 add constraint publica_magna_ou_branca check ((not sessao_publica or (sessao_tipo in ('Magna','Branca') and sessao_grau='Aprendiz')) and (sessao_tipo<>'Branca' or sessao_grau is null or sessao_publica)),
 add constraint camara_so_acima_de_aprendiz check (camara is null or sessao_grau in ('Companheiro','Mestre'));
update public.eventos set sessao_tipo='Econômica' where sessao_tipo='Ordinária';

alter table public.agenda add column sessao_tipo text check (sessao_tipo in ('Econômica','Magna','Administrativa','Branca')), add column sessao_grau text check (sessao_grau in ('Aprendiz','Companheiro','Mestre')), add column camara boolean,
 add constraint agenda_branca_sem_grau check (sessao_tipo is distinct from 'Branca' or sessao_grau is null),
 add constraint agenda_camara_so_acima check (camara is null or coalesce(sessao_grau,'') in ('Companheiro','Mestre'));
-- o texto livre "sessao" deixa de ser usado; o que já tinha grau é aproveitado
update public.agenda set sessao_grau=btrim(sessao),sessao=null where btrim(sessao) in ('Aprendiz','Companheiro','Mestre');
grant update(sessao_tipo,sessao_grau,camara) on public.agenda to authenticated;

-- com câmara de estudos, quem é de grau abaixo confirma presença e fica na câmara
create or replace function app.confere_grau() returns trigger language plpgsql security definer set search_path='' as $$
declare g text[]:=array['Aprendiz','Companheiro','Mestre','Mestre Instalado']; m text; s text; c boolean; begin
 if new.irmao_id is not null and new.resposta in ('S','SA') then
  select grau into m from public.irmaos where id=new.irmao_id and ativo;
  select sessao_grau,coalesce(camara,false) into s,c from public.eventos where id=new.evento_id;
  if m is null or s is null or array_position(g,m) is null or array_position(g,s) is null or (least(array_position(g,m),3)<array_position(g,s) and not c) then
   raise exception 'O grau informado não permite participar desta sessão.'; end if;
 end if; return new; end $$;
create function app.protege_grau() returns trigger language plpgsql security definer set search_path='' as $$
declare g text[]:=array['Aprendiz','Companheiro','Mestre','Mestre Instalado']; begin
 if new.sessao_grau is not null and not coalesce(new.camara,false) and (new.sessao_grau,new.camara) is distinct from (old.sessao_grau,old.camara)
  and exists(select 1 from public.participacoes p left join public.irmaos i on i.id=p.irmao_id where p.evento_id=old.id and p.resposta in ('S','SA') and coalesce(i.grau,p.convidado_grau)<>'Não maçom' and least(array_position(g,coalesce(i.grau,p.convidado_grau)),3)<array_position(g,new.sessao_grau)) then
  raise exception 'Já há confirmados de grau abaixo desta sessão. Mantenha a câmara de estudos ou fale com eles antes.'; end if; return new; end $$;
revoke all on function app.protege_grau() from public;
create trigger protege_grau before update of sessao_grau,camara on public.eventos for each row execute function app.protege_grau();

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
   if least(array_position(g,p_grau),3)<array_position(g,e.sessao_grau) and not coalesce(e.camara,false) then raise exception 'O grau do convidado não permite esta sessão.'; end if;
   if coalesce(btrim(p_loja),'')='' then raise exception 'Informe a Loja do convidado.'; end if; end if; end if;
 if p_resposta in ('SA','A') then perform app.confere_vaga(e); end if;
 if p_visitante is not null then select visitante_id into vd from public.visitante_anfitrioes where visitante_id=p_visitante and irmao_id=i; if vd is null then raise exception 'Visitante não encontrado.'; end if;
  update public.visitantes set grau=p_grau, loja=nullif(btrim(p_loja),'') where id=vd;
 elsif p_guardar then insert into public.visitantes(nome,grau,loja) values (btrim(p_nome),p_grau,nullif(btrim(p_loja),'')) returning id into vd; insert into public.visitante_anfitrioes values (vd,i); end if;
 insert into public.participacoes(evento_id,visitante_id,convidado_nome,convidado_grau,convidado_loja,anfitriao_id,resposta) values (e.id,vd,btrim(p_nome),p_grau,nullif(btrim(p_loja),''),i,p_resposta) returning id into r;
 update public.participacoes_privado set pagador=e.visitante_paga where participacao_id=r; return r; end $$;
