-- Simulação: o super administrador vê o app como outro irmão. O app manda o cabeçalho x-ver-como em cada consulta.
-- app.eu() só aceita o cabeçalho do super adm e em transação de leitura; qualquer gravação é recusada.
create function app.simulando() returns boolean language sql stable set search_path='' as $$ select coalesce(nullif(current_setting('request.headers',true),'')::json->>'x-ver-como','')<>'' $$;

create or replace function app.eu() returns uuid language plpgsql stable security definer set search_path='' as $$
declare r uuid; s boolean; v text; begin
 select i.id,i.super_adm into r,s from public.irmaos i where i.user_id=auth.uid() and i.ativo
  and exists(select 1 from auth.sessions x where x.user_id=i.user_id and x.id::text=(auth.jwt()->>'session_id'));
 if not app.simulando() then return r; end if;
 if r is null or not s then raise exception 'Só o super administrador pode simular um irmão.' using errcode='42501'; end if;
 if current_setting('transaction_read_only')<>'on' then raise exception 'Você está simulando um irmão. Saia da simulação para alterar algo.' using errcode='P0001'; end if;
 v:=current_setting('request.headers',true)::json->>'x-ver-como';
 return (select id from public.irmaos where id::text=v and ativo); end $$;

-- O voto é secreto: não aparece nem na simulação.
drop policy ler on public.votos;
create policy ler on public.votos for select to authenticated using (irmao_id=(select app.eu()) and not (select app.simulando()));

-- Cada simulação fica registrada na auditoria.
create function public.registrar_simulacao(p_irmao uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if not app.e_super() then raise exception 'Só o super administrador pode simular um irmão.' using errcode='42501'; end if;
 if not exists(select 1 from public.irmaos where id=p_irmao and ativo) then raise exception 'Irmão não encontrado.'; end if;
 insert into public.auditoria(quem,tabela,acao,depois) values (app.eu(),'simulacao','VER',jsonb_build_object('irmao_id',p_irmao)); end $$;
revoke all on function public.registrar_simulacao(uuid) from public, anon; grant execute on function public.registrar_simulacao(uuid) to authenticated;
grant execute on function app.simulando() to authenticated;
