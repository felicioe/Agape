alter table public.votacoes add tipo text not null default 'cardapio' check (tipo in ('cardapio','data','local','simnao','livre')), add multipla boolean not null default false;
alter table public.votacao_opcoes add icone text check (length(icone)<=16);
alter table public.votos drop constraint votos_pkey, add primary key(votacao_id,irmao_id,opcao_id);

create function public.votar_opcoes(p_votacao uuid,p_opcoes uuid[]) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_irmao(); t public.votacoes; n int; begin
 select * into t from public.votacoes where id=p_votacao for share; if not found or not t.aberta or t.ate<app.hoje() then raise exception 'Esta enquete está encerrada.'; end if;
 select count(distinct id) into n from public.votacao_opcoes where votacao_id=p_votacao and id=any(p_opcoes);
 if n=0 or n<>coalesce(array_length(p_opcoes,1),0) then raise exception 'Escolha pelo menos uma opção.'; end if;
 if n>1 and not t.multipla then raise exception 'Esta enquete aceita uma opção só.'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_votacao::text||i::text,0));
 delete from public.votos where votacao_id=p_votacao and irmao_id=i; insert into public.votos(votacao_id,irmao_id,opcao_id) select p_votacao,i,unnest(p_opcoes); end $$;
create or replace function public.votar(p_opcao uuid) returns void language plpgsql security definer set search_path='' as $$ declare v uuid; begin
 select votacao_id into v from public.votacao_opcoes where id=p_opcao; perform public.votar_opcoes(v,array[p_opcao]); end $$;
create function public.eleitores_votacao() returns table(votacao_id uuid,eleitores int) language plpgsql stable security definer set search_path='' as $$ begin perform app.exige_irmao();
 return query select x.votacao_id,count(distinct x.irmao_id)::int from public.votos x group by x.votacao_id; end $$;
create function public.criar_enquete(p_titulo text,p_tipo text,p_ate date,p_multipla boolean,p_opcoes jsonb) returns uuid language plpgsql security definer set search_path='' as $$ declare v uuid; begin
 perform app.exige_adm();
 if length(btrim(coalesce(p_titulo,'')))<3 then raise exception 'Escreva a pergunta.'; end if;
 if p_ate is null or p_ate<app.hoje() then raise exception 'O prazo não pode ser no passado.'; end if;
 if jsonb_array_length(p_opcoes) not between 2 and 12 then raise exception 'Informe de 2 a 12 opções.'; end if;
 if exists(select 1 from jsonb_array_elements(p_opcoes) o where length(btrim(coalesce(o->>'nome','')))=0) then raise exception 'Há uma opção sem nome.'; end if;
 insert into public.votacoes(titulo,tipo,ate,multipla) values (btrim(p_titulo),p_tipo,p_ate,coalesce(p_multipla,false)) returning id into v;
 insert into public.votacao_opcoes(votacao_id,nome,icone,pratos,ordem) select v,btrim(o->>'nome'),nullif(o->>'icone',''),coalesce((select array_agg(btrim(p)) from jsonb_array_elements_text(o->'pratos') p where btrim(p)<>''),'{}'),n from jsonb_array_elements(p_opcoes) with ordinality t(o,n);
 return v; end $$;
revoke all on function public.votar_opcoes(uuid,uuid[]),public.eleitores_votacao(),public.criar_enquete(text,text,date,boolean,jsonb) from public,anon;
grant execute on function public.votar_opcoes(uuid,uuid[]),public.eleitores_votacao(),public.criar_enquete(text,text,date,boolean,jsonb) to authenticated;
