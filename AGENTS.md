# Guia para IAs e desenvolvedores

App web instalável (PWA) da Loja Cavaleiros de Adonhiram nº 204: sessões, ágapes, geladeira, contas, certificados e trabalhos. Usuários de todas as idades, muitos no celular. Responda e escreva a interface em **português do Brasil**, sem "tu".

## Regras que não podem ser quebradas

1. **O repositório é público.** Nunca inclua nomes, CIM, telefones ou contas de irmãos, assinaturas, trabalhos, a moldura do certificado, senhas ou a chave `service_role`. A chave `sb_publishable_...` em `config.js` pode ficar.
2. **A segurança mora no banco.** Esconder um botão não protege nada: toda regra precisa existir em RLS, `grant` ou função. Nunca desligue RLS nem crie política `using (true)`.
3. **Dinheiro, estoque e presença só mudam por função (RPC).** Não dê `insert`, `update` ou `delete` direto em `lancamentos`, `faturas`, `caixa`, `estoque_movimentos` ou `participacoes`.
4. **Nada financeiro é apagado.** Correção é estorno.
5. **Mudança de banco é nova migração** em `supabase/migrations`. Não edite as antigas. Em tabela nova: ligue RLS, revogue de `anon` e `authenticated` e conceda só o necessário. Em função `security definer`: `set search_path = ''`, valide quem chama e revogue de `public` e `anon`.
6. **Todo texto vindo do banco passa por `esc()`** antes de entrar no HTML.
7. **Peça autorização ao dono** antes de excluir dados ou mudar quem tem acesso.

## Tecnologia

- HTML, CSS e JavaScript com módulos nativos. **Sem framework e sem compilação.** Bibliotecas ficam em `lib/`, com versão no nome: a política CSP do `index.html` bloqueia CDN de script e `eval`.
- Hospedagem: GitHub Pages, branch `main`, pasta raiz. **Todo push em `main` vai para o ar.** Prefira branch e pull request.
- Endereço: https://felicioe.github.io/Agape/ (caminhos sempre relativos).
- Banco, login e arquivos: Supabase, projeto `bernpxewrmyedfyvobvq`.

## Arquivos

| Arquivo | Conteúdo |
|---|---|
| `app.js` | núcleo: estado, navegação, sessões, lista, convite, acessos |
| `tema.js` | aplica o tema claro ou escuro antes da tela aparecer |
| `leitor.js` | mostra PDF dentro do app, página por página, em canvas |
| `legislacao.js` | publicações do GOSC: busca, leitura, download e inclusão por ZIP |
| `gestao.js` | gestões, assinaturas, presença, certificados, trabalhos, visitantes |
| `financas.js` | geladeira, conta corrente, faturas, Pix, pagamentos |
| `ofx.js` | leitura do extrato OFX |
| `contas.js` | prestação de contas do ágape e extrato do mês em PDF |
| `caixa.js` | extrato da conta do Ágape, depósitos, pagamentos, conferência com o banco |
| `agenda.js` | agenda da Loja e do GOSC, importação de datas |
| `loja.js` | dados da Loja, nominata e importação dos cargos |
| `aniver.js` | aniversários, família do irmão, casamento e iniciação |
| `enquete.js` | enquetes com ícones, voto e resultado |
| `gosc.js` | leitura do PDF de interstício do GOSC, no aparelho |
| `intersticio.js` | resumo do irmão no grau e sessões do relatório do GOSC |
| `contatos.js` | contatos dos irmãos e cunhadas, com WhatsApp e e-mail |
| `mensagens.js` | textos dos alertas, editáveis pelo adm (tabela `mensagens_push`) |
| `tablet.js` | modo tablet da geladeira, sem ninguém logado |
| `chamada.js` | presença por botões, cobrança e certificados do evento |
| `vida.js` | avaliação, frequência, aniversariantes, relatórios |
| `acesso.js` | senha provisória e entrada com Face ID ou digital |
| `instalar.js` | aviso para instalar o app no celular |
| `alertas.js` | ligar, desligar e testar os alertas do celular |
| `arte.js` | desenho do convite e do certificado; saída em PDF, JPG e PNG |
| `converte.js` | DOCX, ODT, RTF, TXT e foto para PDF; limpeza da assinatura |
| `supabase/functions/acesso` | login por CIM + PIN |
| `supabase/functions/biometria` | cadastro e verificação das passkeys |
| `supabase/functions/avisos` | envia os alertas do celular (Web Push) |
| `docs/BANCO.md` | tabelas, funções e buckets |

## Como o código funciona

- `V` é a tela atual (`m`: `irmao` ou `adm`; `s`: tela; `id`), `T` são os dados carregados e `eu` é o irmão logado.
- Cada módulo recebe `X` (utilitários e estado) e devolve `IR` (telas do irmão), `AD` (telas do adm), `CAR` (carga de dados da tela), `A` (cliques em `data-a`), `F` (formulários em `data-f`), `C` (mudanças em `data-c`) e `ARTES`.
- Para criar uma tela: função em `IR` ou `AD`, carga em `CAR` se precisar e botão `data-a="ir" data-s="nome"`. No menu do adm, acrescente em `MN` ou aponte o menu pai em `PAI`.
- Depois de gravar, chame `recarrega()`. `X.casa`, `X.evento` e `X.config` acrescentam blocos às telas existentes.

## Regras de negócio

- **S** = sessão, **A** = ágape, **S + A** = os dois, **N** = não vai. Só quem tem **A** entra em vagas, compras e pagamento.
- Tipos: sessão de Aprendiz, Companheiro ou Mestre (`Ordinária`), `Magna`, `Administrativa`, `Câmara de estudos` ou evento sem sessão (`sessao_grau` nulo). `sessao_grau` é sempre o **grau mínimo**. A magna pode ser pública (`sessao_publica`), como a do Dia das Mães: aí convidado não maçom entra na sessão.
- Irmão com grau abaixo do da sessão só marca **A**. Vale também para convidados. Quem não é maçom só marca **A**, exceto em magna pública, e não recebe certificado.
- Os irmãos veem apenas "Sem resposta". Só o adm vê quem visualizou e não decidiu, para não constranger.
- Evento **sem ágape** (`tem_agape = false`): só lista de confirmação, sempre gratuito, sem cardápio, despesas ou rateio. Com sessão, a resposta é **S** ou **N**; sem sessão, é **A** (presença) ou **N**, sem mostrar as letras. Evento externo em que a Loja comparece pode **contar como presença** (`conta_presenca`): entra na frequência como sessão. `certificado` diz se o evento dá certificado de presença aos visitantes; no evento externo, o texto cita o evento e não diz que a Loja o realizou.
- Cobrança fixa, rateada ou gratuita. No rateio, a cota sai no fechamento da lista e não muda depois.
- A cortesia ao visitante é reembolsada pela Loja e **não encarece** a cota dos irmãos. A conta do Ágape é separada da conta da Loja.
- Bebida vai para a conta corrente e é cobrada por mês. Ágape não pago pode ir para a conta corrente.
- Venerável, Chanceler e Mestre de Banquetes são cadastrados por **gestão**, com período. Venerável e Mestre de Banquetes são adm só durante a gestão. O Chanceler marca presença e emite certificados. O super administrador cadastra gestões.
- **Permissões por função** (`permissoes`): o super administrador concede áreas a um irmão sem torná-lo adm. O adm tem todas, menos `simular` e `gestoes`, que são do super adm e podem ser delegadas. Cadastro de irmãos, senhas, Pix e as próprias permissões não são delegáveis por área. Função ou política nova usa `app.exige('area')` / `app.pode('area')`; `app.exige_adm()` fica só para o que é exclusivo do adm. Na interface, use `X.pode('area')`, e tela nova do menu entra no mapa `AREA` do `app.js`.
- Um evento pode ter o convite recebido de outra Loja ou Potência (`convite_arquivo`, bucket `convites`), que é desenhado dentro da moldura da Loja, em página vertical. PDF recebido vira imagem da primeira página.
- Convites e mensagens saem em nome do Venerável na data da sessão. Os parabéns saem em nome dos Irmãos da Loja. O certificado leva as assinaturas do Venerável e do Chanceler dessa data.
- **Biblioteca:** trabalho apresentado ou vindo do GOSC é publicado. Aprendiz lê os de Aprendiz; Companheiro, os de Aprendiz e Companheiro; Mestre e Mestre Instalado, todos. A regra está no RLS (`app.tem_grau`), vale para a linha e para o PDF, e **vale também para administradores**. O autor sempre lê o próprio.
- **Trabalhos do GOSC:** quem tem a área `eventos` importa um ZIP com uma pasta por irmão e o índice em CSV (`trabalhos.js`). O trabalho guarda o grau e a data de lá (`gosc_em`), não entra na fila de apresentação e só esse perfil pode tirá-lo do app. O ZIP tem dados dos irmãos: nunca vai para o repositório.
- **Legislação:** publicações do GOSC (`publicacoes`), nas mesmas seções do site. A busca (`buscar_publicacoes`) olha o texto inteiro, sem diferenciar acentos. A navegação é por pastas: seção do site, tipo, assunto e documentos. O grau é respeitado no RLS, na linha e no PDF. Só o adm inclui, por ZIP com `indice.json`. Os ZIPs e PDFs nunca vão para o repositório: têm o nome de quem baixou.
- Voto secreto. Avaliação anônima, com média a partir de 3 notas.

## Interface

Letra base de 18 px, botões com 44 px ou mais, ícone sempre com nome, uma ação principal por tela, confirmação antes do que não se desfaz. Azul `#053659`, dourado `#e2bd66`. Precisa funcionar em 360 px de largura, nos temas claro e escuro. O tema segue o aparelho ou a escolha do irmão (`localStorage.tema`, `data-tema` no `<html>`): use sempre as variáveis de `estilo.css`, nunca cor fixa. Use o triponto `∴` nas abreviações.

## Login

A função `acesso` recebe `entrar` (CIM + PIN) ou `criar` (CIM + código + PIN). O PIN nunca é a senha: ela é derivada com um segredo guardado no banco. Cinco erros bloqueiam por 15 minutos. O adm gera o código em "Irmãos e acessos".


**Visões e simulação.** O menu retrátil (`menu()` em `app.js`) troca entre Irmão, Adm e Super adm. O super adm pode ver o app como outro irmão: o `fetch` do cliente manda `x-ver-como`, e `app.eu()` responde como ele só em transação de leitura. Funções de leitura precisam ser `stable`; as `volatile` são recusadas na simulação. O voto não aparece (`app.simulando()`).

## Testar

Sirva a pasta com `python3 -m http.server` e abra `http://localhost:8000`. **O app local usa o banco real**: não grave dados de teste. Para testar regras do banco, use um bloco `do $$ ... $$` que termine em `raise exception`, para desfazer tudo.

O que falta fazer está em `docs/PENDENCIAS.md`.

**Cache:** o GitHub Pages guarda arquivos por 10 minutos. O `sw.js` revalida tudo a cada abertura. O estilo da animação de abertura fica dentro do `index.html`, para nunca aparecer sem formatação. Ao mudar `estilo.css` ou `app.js`, aumente o `?v=` no `index.html`.

**Decisão do dono do app:** o primeiro acesso é por CIM + senha provisória única, com troca obrigatória pelo PIN, inclusive para administradores. Não trocar por código individual sem o pedido dele. O valor fica só no banco (`app.segredo.provisoria`).
