alter table public.eventos add sessao_tipo text not null default 'Ordinária' check (sessao_tipo in ('Ordinária','Magna','Administrativa','Câmara de estudos'));
comment on column public.eventos.sessao_tipo is 'Só vale quando sessao_grau não é nulo. sessao_grau é o grau mínimo para participar.';
grant insert(sessao_tipo), update(sessao_tipo) on public.eventos to authenticated;
