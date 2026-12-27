alter table public.irmaos_privado add grau_desde date;
create function public.salvar_irmao(p_id uuid,p_nome text,p_grau text,p_grau_desde date,p_dia int,p_mes int,p_filiado boolean,p_ativo boolean,p_cim text,p_telefone text,p_convidados uuid[] default '{}') returns uuid language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); r uuid:=p_id; c text:=nullif(btrim(p_cim),''); t text:=nullif(regexp_replace(coalesce(p_telefone,''),'\D','','g'),''); x record; begin
 if length(btrim(coalesce(p_nome,'')))<3 then raise exception 'Informe o nome completo.'; end if;
 if p_grau is null or p_grau not in ('Aprendiz','Companheiro','Mestre','Mestre Instalado') then raise exception 'Informe o grau.'; end if;
 if c is not null and c !~ '^\d{1,8}$' then raise exception 'O CIM tem só números.'; end if;
 if (p_dia is null)<>(p_mes is null) or (p_dia is not null and (p_mes not between 1 and 12 or p_dia<1 or p_dia>extract(day from (make_date(2024,least(greatest(p_mes,1),12),1)+interval '1 month - 1 day')))) then raise exception 'Data de aniversário inválida.'; end if;
 if p_grau_desde>app.hoje() then raise exception 'A data do grau não pode ser futura.'; end if;
 if not coalesce(p_ativo,true) and p_id=a then raise exception 'Você não pode inativar o próprio cadastro.'; end if;
 if c is not null and exists(select 1 from public.irmaos_privado where cim=c and irmao_id is distinct from p_id) then raise exception 'Este CIM já está cadastrado.'; end if;
 if t is not null and exists(select 1 from public.irmaos_privado where telefone=t and irmao_id is distinct from p_id) then raise exception 'Este celular já está em outro cadastro.'; end if;
 if r is null then insert into public.irmaos(nome,grau,aniv_dia,aniv_mes,filiado,ativo) values (btrim(p_nome),p_grau,p_dia,p_mes,coalesce(p_filiado,false),coalesce(p_ativo,true)) returning id into r;
 else update public.irmaos set nome=btrim(p_nome),grau=p_grau,aniv_dia=p_dia,aniv_mes=p_mes,filiado=coalesce(p_filiado,false),ativo=coalesce(p_ativo,true) where id=r; if not found then raise exception 'Irmão não encontrado.'; end if; end if;
 insert into public.irmaos_privado(irmao_id,cim,telefone,grau_desde) values (r,c,t,p_grau_desde) on conflict(irmao_id) do update set cim=excluded.cim,telefone=excluded.telefone,grau_desde=excluded.grau_desde;
 -- convidado que virou irmão do quadro: a participação é a mesma, sem duplicar
 for x in select p.id,p.evento_id,v.pago_em,v.na_conta,e.reembolso_em from public.participacoes p join public.eventos e on e.id=p.evento_id join public.participacoes_privado v on v.participacao_id=p.id where p.id=any(p_convidados) and p.anfitriao_id is not null and p.convidado_grau<>'Não maçom' and e.status<>'encerrado' for update of p loop
  if exists(select 1 from public.participacoes where evento_id=x.evento_id and irmao_id=r and resposta<>'N') then raise exception 'O irmão já está na lista de um destes eventos.'; end if;
  delete from public.participacoes where evento_id=x.evento_id and irmao_id=r;
  update public.participacoes set irmao_id=r,anfitriao_id=null,visitante_id=null,convidado_nome=null,convidado_grau=null,convidado_loja=null where id=x.id;
  if x.pago_em is null and not x.na_conta and x.reembolso_em is null then update public.participacoes_privado set pagador='proprio' where participacao_id=x.id; end if; end loop;
 return r; end $$;
revoke all on function public.salvar_irmao(uuid,text,text,date,int,int,boolean,boolean,text,text,uuid[]) from public, anon; grant execute on function public.salvar_irmao(uuid,text,text,date,int,int,boolean,boolean,text,text,uuid[]) to authenticated;
