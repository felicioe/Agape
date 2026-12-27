-- Celular ou e-mail da cunhada igual ao do irmão conta como não informado.
create function app.contato_da_esposa() returns trigger language plpgsql set search_path='' as $$ begin
 if right(new.esposa_celular,10)=right(new.telefone,10) then new.esposa_celular:=null; end if;
 if lower(new.esposa_email)=lower(new.email) then new.esposa_email:=null; end if; return new; end $$;
create trigger contato_da_esposa before insert or update on public.irmaos_privado for each row execute function app.contato_da_esposa();
