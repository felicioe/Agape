-- sessões da Loja já marcadas, com o programa preenchido aos poucos; em branco, o app mostra "a definir"
alter table public.agenda add programa boolean not null default false, add sessao text check (length(sessao)<=120), add trabalho text check (length(trabalho)<=300), add instrucao text check (length(instrucao)<=300), add agape text check (length(agape)<=300);
grant update(data,hora,titulo,local,sessao,trabalho,instrucao,agape) on public.agenda to authenticated;
create policy adm_altera on public.agenda for update to authenticated using ((select app.e_adm())) with check ((select app.e_adm()));
