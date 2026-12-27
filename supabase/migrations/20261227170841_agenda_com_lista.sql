-- data da agenda ligada a um evento com lista de confirmação; cada evento fica em uma data só
alter table public.agenda add column evento_id uuid unique references public.eventos(id) on delete set null;
create function public.vincular_agenda(p_id uuid,p_evento uuid) returns void language plpgsql security definer set search_path='' as $$ begin
 perform app.exige_adm();
 if p_evento is not null and not exists(select 1 from public.eventos where id=p_evento) then raise exception 'Evento não encontrado.'; end if;
 -- a Loja vai comparecer: a data do GOSC passa a aparecer também na agenda da Loja
 update public.agenda set evento_id=p_evento,compartilhar=compartilhar or (p_evento is not null and origem='gosc') where id=p_id;
 if not found then raise exception 'Data não encontrada.'; end if;
exception when unique_violation then raise exception 'Este evento já está ligado a outra data da agenda.'; end $$;
revoke all on function public.vincular_agenda(uuid,uuid) from public,anon; grant execute on function public.vincular_agenda(uuid,uuid) to authenticated;
