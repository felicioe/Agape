-- Mensagens dos alertas, editáveis pelo administrador. O texto original fica em padrao_* para poder voltar.
create table public.mensagens_push(chave text primary key, ordem smallint not null, titulo text, texto text not null, padrao_titulo text, padrao_texto text not null,
 variaveis text[] not null default '{}', alterado_em timestamptz, alterado_por uuid references public.irmaos(id));
create index on public.mensagens_push(alterado_por);
insert into public.mensagens_push(chave,ordem,titulo,texto,padrao_titulo,padrao_texto,variaveis)
select c,o,t,x,t,x,v from (values
 ('aniversario',1,'Feliz aniversário, {irmao}!','A Loja celebra o seu dia e deseja saúde, paz e muitas alegrias.',array['irmao']),
 ('casamento',2,'Parabéns, {irmao}!','Hoje são {anos} de casamento. Felicidades ao casal!',array['irmao','anos']),
 ('iniciacao',3,'Parabéns, {irmao}!','Hoje são {anos} da sua iniciação. É uma alegria caminhar ao seu lado.',array['irmao','anos']),
 ('assinatura',4,null,'T∴F∴A∴ dos Irmãos da Loja Cavaleiros de Adonhiram 204.','{}'::text[]),
 ('lembrete',5,'Lembrete: hoje é dia de parabéns','{datas}',array['datas']),
 ('abertura',6,'Lista aberta','{evento}, {data}. Responda até {prazo}.',array['evento','data','prazo']),
 ('prazo',7,'Amanhã é o último dia','{evento}, {data}. Responda até {prazo}.',array['evento','data','prazo'])) m(c,o,t,x,v);
alter table public.mensagens_push enable row level security; revoke all on public.mensagens_push from anon, authenticated; grant select on public.mensagens_push to authenticated;
create policy ler on public.mensagens_push for select to authenticated using ((select app.e_adm()));
create trigger audita after insert or update or delete on public.mensagens_push for each row execute function app.audita();

-- Troca {chave} pelo valor, numa passada só: o que vem de um nome não é interpretado de novo.
create function app.preenche(p_texto text, p_v jsonb) returns text language plpgsql immutable set search_path='' as $$
declare r text:=''; s text:=coalesce(p_texto,''); m text[]; i int; begin
 loop m:=regexp_match(s,'\{([a-z]+)\}'); exit when m is null; i:=strpos(s,'{'||m[1]||'}'); r:=r||left(s,i-1)||coalesce(p_v->>m[1],''); s:=substr(s,i+length(m[1])+2); end loop; return r||s; end $$;

alter function app.parabens(uuid,date) rename to parabens_antigo;
create function app.parabens(p_irmao uuid, p_data date) returns jsonb language plpgsql stable set search_path='' as $$
declare n text; an boolean; ca int; ini int; k text[]:='{}'; v jsonb; t text; begin
 select 'Ir∴ '||split_part(btrim(i.nome),' ',1), app.cai_em(i.aniv_dia,i.aniv_mes,p_data),
  case when d.casamento<p_data and app.cai_em(extract(day from d.casamento)::int,extract(month from d.casamento)::int,p_data) then (extract(year from p_data)-extract(year from d.casamento))::int end,
  case when d.iniciacao<p_data and app.cai_em(extract(day from d.iniciacao)::int,extract(month from d.iniciacao)::int,p_data) then (extract(year from p_data)-extract(year from d.iniciacao))::int end
  into n,an,ca,ini from public.irmaos i left join public.irmaos_datas d on d.irmao_id=i.id where i.id=p_irmao and i.ativo;
 if an then k:=k||'aniversario'::text; end if; if ca is not null then k:=k||'casamento'::text; end if; if ini is not null then k:=k||'iniciacao'::text; end if;
 if cardinality(k)=0 then return null; end if;
 select string_agg(app.preenche(m.texto,jsonb_build_object('irmao',n,'anos',case m.chave when 'casamento' then ca when 'iniciacao' then ini end||case case m.chave when 'casamento' then ca when 'iniciacao' then ini end when 1 then ' ano' else ' anos' end)),' ' order by m.ordem) into t from public.mensagens_push m where m.chave=any(k);
 return jsonb_build_object('titulo',(select app.preenche(titulo,jsonb_build_object('irmao',n,'anos',coalesce(case k[1] when 'casamento' then ca else ini end||case case k[1] when 'casamento' then ca else ini end when 1 then ' ano' else ' anos' end,''))) from public.mensagens_push where chave=k[1]),
  'texto',btrim(concat_ws(' ',t,(select nullif(btrim(texto),'') from public.mensagens_push where chave='assinatura'))),'tag','parabens','tela','aniv'); end $$;

create or replace function public.avisos_pegar(p_token text, p_tipo text, p_alvo uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare c app.push; e public.eventos; ids uuid[]; m jsonb; t text; g public.mensagens_push; v jsonb; begin
 select * into c from app.push where token=p_token; if not found or c.privada is null then return null; end if;
 if p_tipo='teste' then ids:=array[p_alvo]; m:=jsonb_build_object('titulo','Ágapes 204','texto','Os alertas estão funcionando neste celular.','tag','teste');
 elsif p_tipo like 'teste:%' then
  select * into g from public.mensagens_push where chave=substr(p_tipo,7);
  if found then ids:=array[p_alvo]; select jsonb_build_object('irmao','Ir∴ '||split_part(btrim(nome),' ',1),'anos','10 anos','datas','Ir∴ '||nome,'evento','Sessão e ágape','data',to_char(app.hoje()+7,'DD/MM'),'prazo',to_char(app.hoje()+5,'DD/MM')) into v from public.irmaos where id=p_alvo;
   m:=jsonb_build_object('titulo',coalesce(nullif(app.preenche(g.titulo,v),''),'Ágapes 204'),'texto',concat_ws(' ',app.preenche(g.texto,v),case when g.chave in ('aniversario','casamento','iniciacao') then (select nullif(btrim(texto),'') from public.mensagens_push where chave='assinatura') end),'tag','teste'); end if;
 elsif p_tipo='parabens' then
  m:=app.parabens(p_alvo,app.hoje());
  if m is not null then
   with x as (insert into app.avisos_dia(dia,irmao_id,tipo) select app.hoje(),p_alvo,'parabens' where exists(select 1 from public.push_inscricoes s where s.irmao_id=p_alvo) on conflict do nothing returning irmao_id) select array_agg(irmao_id) into ids from x;
  end if;
 elsif p_tipo='aniversario' then
  select string_agg(distinct_t.texto,'; ' order by distinct_t.ordem,distinct_t.texto) into t from (select distinct ordem,texto from app.datas_do_dia(app.hoje())) distinct_t;
  if t is not null then
   -- quem só tem a própria data no dia recebe os parabéns, não o lembrete
   with x as (insert into app.avisos_dia(dia,irmao_id) select app.hoje(),i.id from public.irmaos i where i.ativo and exists(select 1 from public.push_inscricoes s where s.irmao_id=i.id)
     and exists(select 1 from app.datas_do_dia(app.hoje()) a where not (a.proprio and a.irmao_id=i.id)) on conflict do nothing returning irmao_id) select array_agg(irmao_id) into ids from x;
   if length(t)>300 then t:=left(t,297)||'...'; end if;
   select * into g from public.mensagens_push where chave='lembrete'; t:=app.preenche(g.texto,jsonb_build_object('datas',t));
   m:=jsonb_build_object('titulo',g.titulo,'texto',upper(left(t,1))||substr(t,2),'tag','aniversario','tela','aniv');
  end if;
 elsif p_tipo in ('abertura','prazo') then
  select * into e from public.eventos where id=p_alvo and status='aberto' and prazo>=app.hoje();
  if found then
   -- grava antes de enviar: cada irmão recebe cada aviso uma vez só
   with n as (insert into app.avisos(evento_id,irmao_id,tipo) select e.id,i.id,p_tipo from public.irmaos i where i.ativo and exists(select 1 from public.push_inscricoes s where s.irmao_id=i.id)
     and not exists(select 1 from public.participacoes p where p.evento_id=e.id and p.irmao_id=i.id)
     and not (p_tipo='prazo' and exists(select 1 from app.avisos a where a.evento_id=e.id and a.irmao_id=i.id and a.enviado_em>now()-interval '12 hours'))
    on conflict do nothing returning irmao_id) select array_agg(irmao_id) into ids from n;
   select * into g from public.mensagens_push where chave=p_tipo; v:=jsonb_build_object('evento',e.nome,'data',to_char(e.data,'DD/MM'),'prazo',to_char(e.prazo,'DD/MM'));
   m:=jsonb_build_object('titulo',app.preenche(g.titulo,v),'texto',app.preenche(g.texto,v),'evento',e.id,'tag',e.id::text);
  end if;
 end if;
 return jsonb_build_object('mensagem',coalesce(m,'{}'::jsonb),'vapid',jsonb_build_object('publica',c.publica,'privada',c.privada),
  'destinos',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'endpoint',s.endpoint,'p256dh',s.p256dh,'auth',s.auth)),'[]'::jsonb) from public.push_inscricoes s join public.irmaos i on i.id=s.irmao_id and i.ativo where s.irmao_id=any(coalesce(ids,'{}'))));
end $$;

-- p_texto nulo volta ao texto original.
create function public.salvar_mensagem(p_chave text, p_titulo text, p_texto text) returns void language plpgsql security definer set search_path='' as $$
declare a uuid:=app.exige_adm(); g public.mensagens_push; t text:=btrim(coalesce(p_titulo,'')); x text:=btrim(coalesce(p_texto,'')); r text; begin
 select * into g from public.mensagens_push where chave=p_chave for update; if not found then raise exception 'Mensagem não encontrada.'; end if;
 if p_texto is null then update public.mensagens_push set titulo=padrao_titulo,texto=padrao_texto,alterado_em=now(),alterado_por=a where chave=p_chave; return; end if;
 if g.padrao_titulo is not null and t='' then raise exception 'Escreva o título.'; end if; if x='' and p_chave<>'assinatura' then raise exception 'Escreva a mensagem.'; end if;
 if length(t)>80 then raise exception 'O título pode ter até 80 letras.'; end if; if length(x)>300 then raise exception 'A mensagem pode ter até 300 letras.'; end if;
 select z[1] into r from regexp_matches(t||' '||x,'\{([^{}]*)\}','g') z where z[1]<>all(g.variaveis) limit 1; if r is not null then raise exception 'O campo {%} não existe nesta mensagem.',r; end if;
 if p_chave='lembrete' and strpos(x,'{datas}')=0 then raise exception 'Mantenha o campo {datas}: é ele que mostra quem faz aniversário.'; end if;
 update public.mensagens_push set titulo=case when padrao_titulo is not null then t end,texto=x,alterado_em=now(),alterado_por=a where chave=p_chave; end $$;

create function public.testar_mensagem(p_chave text) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_adm(); begin
 if not exists(select 1 from public.mensagens_push where chave=p_chave) then raise exception 'Mensagem não encontrada.'; end if;
 if not exists(select 1 from public.push_inscricoes where irmao_id=i) then raise exception 'Ligue os alertas neste celular primeiro.'; end if;
 if exists(select 1 from public.push_inscricoes where irmao_id=i and teste_em>now()-interval '15 seconds') then raise exception 'Aguarde 15 segundos para testar de novo.'; end if;
 update public.push_inscricoes set teste_em=now() where irmao_id=i; perform app.dispara('teste:'||p_chave,i); end $$;
revoke all on function public.salvar_mensagem(text,text,text), public.testar_mensagem(text) from public, anon; grant execute on function public.salvar_mensagem(text,text,text), public.testar_mensagem(text) to authenticated;
notify pgrst,'reload schema';
