create table public.gestoes(id uuid primary key default gen_random_uuid(), cargo text not null check (cargo in ('Venerável Mestre','Chanceler')), irmao_id uuid not null references public.irmaos(id), inicio date not null, fim date, check (fim is null or fim>=inicio));
create unique index on public.gestoes(cargo) where fim is null; create index on public.gestoes(irmao_id);
create table public.certificados(participacao_id uuid primary key references public.participacoes(id) on delete cascade, enviado_em timestamptz not null default now(), enviado_por uuid references public.irmaos(id));
create function app.e_chanceler() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.gestoes where cargo='Chanceler' and irmao_id=app.eu() and inicio<=app.hoje() and (fim is null or fim>=app.hoje())) $$;
create function app.emite_certificado() returns boolean language sql stable security definer set search_path='' as $$ select app.e_adm() or app.e_chanceler() $$;
revoke all on function app.e_chanceler(), app.emite_certificado() from public; grant execute on function app.e_chanceler(), app.emite_certificado() to authenticated;
alter table public.gestoes enable row level security; alter table public.certificados enable row level security;
revoke all on public.gestoes, public.certificados from anon, authenticated;
grant select, insert, update, delete on public.gestoes to authenticated; grant select on public.certificados to authenticated;
create policy ler on public.gestoes for select to authenticated using ((select app.eu()) is not null);
create policy adm_inclui on public.gestoes for insert to authenticated with check ((select app.e_adm()));
create policy adm_altera on public.gestoes for update to authenticated using ((select app.e_adm())) with check ((select app.e_adm()));
create policy adm_exclui on public.gestoes for delete to authenticated using ((select app.e_adm()));
create policy ler on public.certificados for select to authenticated using ((select app.emite_certificado()));
create trigger audita after insert or update or delete on public.gestoes for each row execute function app.audita();
create trigger audita after insert or update or delete on public.certificados for each row execute function app.audita();

create function app.exige_emissor() returns uuid language plpgsql stable set search_path='' as $$ begin if not app.emite_certificado() then raise exception 'Somente o Chanceler e os administradores.' using errcode='42501'; end if; return app.eu(); end $$;
revoke all on function app.exige_emissor() from public;
create function public.presencas_sessao(p_evento uuid) returns table(participacao_id uuid,nome text,visitante boolean,grau text,loja text,veio boolean,enviado_em timestamptz) language plpgsql stable security definer set search_path='' as $$ begin perform app.exige_emissor();
 return query select p.id,coalesce(m.nome,p.convidado_nome),p.irmao_id is null,coalesce(m.grau,p.convidado_grau),p.convidado_loja,v.veio_sessao,c.enviado_em from public.participacoes p join public.participacoes_privado v on v.participacao_id=p.id left join public.irmaos m on m.id=p.irmao_id left join public.certificados c on c.participacao_id=p.id where p.evento_id=p_evento and p.resposta in ('S','SA') order by p.criado_em; end $$;
create function public.marcar_presenca_sessao(p_participacao uuid,p_veio boolean) returns void language plpgsql security definer set search_path='' as $$ begin perform app.exige_emissor();
 update public.participacoes_privado v set veio_sessao=p_veio from public.participacoes p join public.eventos e on e.id=p.evento_id where p.id=v.participacao_id and p.id=p_participacao and p.resposta in ('S','SA') and e.data<=app.hoje(); if not found then raise exception 'A presença só pode ser marcada a partir do dia da sessão.'; end if; end $$;
create function public.registrar_envio_certificado(p_participacao uuid) returns void language plpgsql security definer set search_path='' as $$ declare i uuid:=app.exige_emissor(); begin
 insert into public.certificados(participacao_id,enviado_por) select p.id,i from public.participacoes p join public.participacoes_privado v on v.participacao_id=p.id where p.id=p_participacao and p.irmao_id is null and p.resposta in ('S','SA') and v.veio_sessao on conflict(participacao_id) do update set enviado_em=now(),enviado_por=excluded.enviado_por; if not found then raise exception 'O certificado é para visitante com presença marcada na sessão.'; end if; end $$;
revoke all on function public.presencas_sessao(uuid), public.marcar_presenca_sessao(uuid,boolean), public.registrar_envio_certificado(uuid) from public, anon;
grant execute on function public.presencas_sessao(uuid), public.marcar_presenca_sessao(uuid,boolean), public.registrar_envio_certificado(uuid) to authenticated;

-- cada um envia só a própria assinatura; o arquivo é privado
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('assinaturas','assinaturas',false,1048576,array['image/png']);
create policy assinatura_ler on storage.objects for select to authenticated using (bucket_id='assinaturas' and (name=(select app.eu())::text||'.png' or (select app.emite_certificado())));
create policy assinatura_incluir on storage.objects for insert to authenticated with check (bucket_id='assinaturas' and name=(select app.eu())::text||'.png');
create policy assinatura_alterar on storage.objects for update to authenticated using (bucket_id='assinaturas' and name=(select app.eu())::text||'.png') with check (bucket_id='assinaturas' and name=(select app.eu())::text||'.png');
create policy assinatura_excluir on storage.objects for delete to authenticated using (bucket_id='assinaturas' and name=(select app.eu())::text||'.png');

-- (ocupantes dos cargos cadastrados direto no banco)
