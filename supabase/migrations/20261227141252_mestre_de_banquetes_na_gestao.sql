alter table public.gestoes drop constraint gestoes_cargo_check, add constraint gestoes_cargo_check check (cargo in ('Venerável Mestre','Chanceler','Mestre de Banquetes'));
