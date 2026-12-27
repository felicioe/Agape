# Ágapes 204

App da Loja Cavaleiros de Adonhiram nº 204 para sessões e ágapes. Instala no iPhone e no Android pelo navegador.

- **Telas:** HTML, CSS e JavaScript, sem etapa de compilação. Publicadas pelo GitHub Pages a partir da branch `main`.
- **Banco, login e arquivos:** Supabase. As regras de acesso ficam no banco (`supabase/migrations`).
- **Login:** CIM + PIN, pela função `supabase/functions/acesso`.

## Nunca colocar neste repositório

Ele é público. Ficam de fora: nomes e CIM dos irmãos, senhas, chave `service_role`, assinaturas, trabalhos e a moldura do certificado.

## Já funciona

Login, sessões e listas, convidados, convite em PDF, JPG e PNG, gestões e assinaturas, presença e certificado, envio de trabalhos, geladeira, conta corrente, faturas, Pix, pagamentos do ágape, caixa, votação, avaliação e frequência.

Quem for programar, pessoa ou IA, começa por [AGENTS.md](AGENTS.md). O que falta está em [docs/PENDENCIAS.md](docs/PENDENCIAS.md).
