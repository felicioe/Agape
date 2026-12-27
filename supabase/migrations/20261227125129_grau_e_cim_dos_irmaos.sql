alter table public.irmaos add grau text check (grau in ('Aprendiz','Companheiro','Mestre','Mestre Instalado')), add filiado boolean not null default false;
alter table public.irmaos_privado add cim text unique;
grant insert(grau,filiado), update(grau,filiado) on public.irmaos to authenticated;
create function app.confere_grau() returns trigger language plpgsql security definer set search_path='' as $$ declare g text[]:=array['Aprendiz','Companheiro','Mestre','Mestre Instalado']; m text; s text; begin
 if new.irmao_id is not null and new.resposta in ('S','SA') then select grau into m from public.irmaos where id=new.irmao_id; select sessao_grau into s from public.eventos where id=new.evento_id;
 if least(array_position(g,m),3)<array_position(g,s) then raise exception 'A sessão é de %. Para este grau, só o ágape pode ser marcado.',s; end if; end if; return new; end $$;
create trigger confere_grau before insert or update of resposta on public.participacoes for each row execute function app.confere_grau();
revoke execute on function app.confere_grau() from public;
