-- Agenda de contatos: celular e e-mail do irmão e da esposa. Os irmãos veem o que está marcado para mostrar; o próprio irmão e o adm veem tudo.
alter table public.irmaos_privado add column email text check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email)<=120),
 add column esposa_celular text check (esposa_celular ~ '^\d{10,13}$'), add column esposa_email text check (esposa_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(esposa_email)<=120),
 add column mostra_contato boolean not null default true, add column mostra_esposa boolean not null default true;

create function public.contatos() returns table(irmao_id uuid,celular text,email text,esposa text,esposa_celular text,esposa_email text,mostra_contato boolean,mostra_esposa boolean)
language plpgsql stable security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); a boolean:=app.e_adm(); begin
 return query select m.id, case when v.c then p.telefone end, case when v.c then p.email end, case when v.e then f.nome end, case when v.e then p.esposa_celular end, case when v.e then p.esposa_email end, p.mostra_contato, p.mostra_esposa
 from public.irmaos m join public.irmaos_privado p on p.irmao_id=m.id
 cross join lateral (select a or m.id=i or p.mostra_contato as c, a or m.id=i or p.mostra_esposa as e) v
 left join lateral (select x.nome from public.familiares x where x.irmao_id=m.id and x.tipo='esposa' and (x.mostrar or a or m.id=i) order by x.nome limit 1) f on true
 where m.ativo; end $$;

create function public.salvar_contato(p_irmao uuid,p_celular text,p_email text,p_esposa_celular text,p_esposa_email text,p_mostra_contato boolean,p_mostra_esposa boolean) returns void
language plpgsql security definer set search_path='' as $$
declare i uuid:=app.exige_irmao(); c text:=nullif(regexp_replace(coalesce(p_celular,''),'\D','','g'),''); e text:=nullif(regexp_replace(coalesce(p_esposa_celular,''),'\D','','g'),''); m text:=nullif(lower(btrim(p_email)),''); n text:=nullif(lower(btrim(p_esposa_email)),''); begin
 if p_irmao is distinct from i then perform app.exige_adm(); end if;
 if c !~ '^\d{10,13}$' or e !~ '^\d{10,13}$' then raise exception 'Informe o celular com DDD.'; end if;
 if m !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or n !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Confira o e-mail.'; end if;
 if c is not null and exists(select 1 from public.irmaos_privado where telefone=c and irmao_id<>p_irmao) then raise exception 'Este celular já está em outro cadastro.'; end if;
 update public.irmaos_privado set telefone=c,email=m,esposa_celular=e,esposa_email=n,mostra_contato=coalesce(p_mostra_contato,true),mostra_esposa=coalesce(p_mostra_esposa,true) where irmao_id=p_irmao;
 if not found then raise exception 'Irmão não encontrado.'; end if; end $$;
revoke all on function public.contatos(), public.salvar_contato(uuid,text,text,text,text,boolean,boolean) from public, anon;
grant execute on function public.contatos(), public.salvar_contato(uuid,text,text,text,text,boolean,boolean) to authenticated;
