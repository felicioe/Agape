-- Interstício: um resumo por irmão, do último relatório do GOSC, com as sessões em detalhe.
-- detalhe: [{d: data, h: hora, n: sessão, g: grau, c: câmara de estudos, p: presente}]
create table public.intersticio(
 irmao_id uuid primary key references public.irmaos(id) on delete cascade,
 grau text not null check (grau in ('Aprendiz','Companheiro')), desde date not null, referencia date not null,
 qtd int not null, presencas int not null check (presencas between 0 and qtd), sessoes int not null, camara int not null,
 meta_freq int not null, meta_sessoes int not null, meta_meses int not null, detalhe jsonb not null default '[]');
alter table public.intersticio enable row level security;
revoke all on public.intersticio from anon, authenticated; grant select on public.intersticio to authenticated;
create policy ler on public.intersticio for select to authenticated using (irmao_id=(select app.eu()) or (select app.e_adm()));
