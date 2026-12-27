-- o adm corrige uma data da agenda sem excluir e incluir de novo
create function public.editar_agenda(p_id uuid,p_data date,p_hora time,p_titulo text,p_local text,p_compartilhar boolean) returns void language plpgsql security definer set search_path='' as $$ begin
 perform app.exige_adm();
 if p_data is null then raise exception 'Informe a data.'; end if;
 if length(btrim(coalesce(p_titulo,''))) not between 2 and 200 then raise exception 'O título precisa ter de 2 a 200 letras.'; end if;
 if length(btrim(coalesce(p_local,'')))>200 then raise exception 'O local pode ter até 200 letras.'; end if;
 update public.agenda set data=p_data,hora=p_hora,titulo=btrim(p_titulo),local=nullif(btrim(p_local),''),compartilhar=(origem='gosc' and coalesce(p_compartilhar,false)) where id=p_id;
 if not found then raise exception 'Data não encontrada.'; end if;
exception when unique_violation then raise exception 'Já existe uma data igual, com o mesmo título, nesta agenda.'; end $$;
revoke all on function public.editar_agenda(uuid,date,time,text,text,boolean) from public,anon; grant execute on function public.editar_agenda(uuid,date,time,text,text,boolean) to authenticated;
