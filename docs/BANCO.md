# Banco (Supabase, Postgres 17)

Fonte da verdade: `supabase/migrations`. Este arquivo é um índice.

## Tabelas do schema `public`

- `auditoria`: id, quando, quem, tabela, acao, antes, depois
- `avaliacoes_feitas`: evento_id, irmao_id
- `avaliacoes_notas`: id, evento_id, nota
- `bebidas_custo`: bebida_id, custo
- `bebidas`: id, nome, volume, preco, estoque, minimo, foto_path, ativa, divisivel
- `caixa`: id, data, descricao, valor, categoria, evento_id, fatura_id, criado_em, criado_por, irmao_id, terceiro, participacao_id, despesa_id, grupo (linhas do mesmo Pix), manual, conferido_em, conferido_por
- `caixa_extrato`: linhas do OFX (chave única, data, valor, descricao, grupo, ignorado)
- `caixa_conferencias`: id, data, saldo_banco, saldo_app, criado_em, criado_por
- `certificados`: participacao_id, enviado_em, enviado_por
- `configuracao`: id, nome_loja, pix_chave, pix_nome, pix_cidade, dia_vencimento
- `estoque_movimentos`: id, bebida_id, tipo, quantidade, custo_unitario, lancamento_id, criado_em, criado_por
- `evento_compras`: id, evento_id, item, qtd_pessoa, unidade
- `evento_despesas`: id, evento_id, descricao, valor, criado_em
- `evento_trabalhos`: id, evento_id, titulo, autor, ordem, trabalho_id
- `eventos`: id, nome, tipo, data, hora, local, prazo, vagas, cardapio, cobranca, valor, cota, visitante_paga, bebidas_inclusas, sessao_grau, sessao_hora, status, reembolso_em, criado_em, ordem_do_dia, ordem_no_convite, sessao_tipo, sessao_publica, descricao, convite_arquivo, tem_agape, conta_presenca, certificado, camara
- `faturas`: id, irmao_id, competencia, valor, vencimento, informado_em, pago_em, criado_em
- `gestoes`: id, cargo, irmao_id, inicio, fim
- `irmaos_privado`: irmao_id, telefone, cim, grau_desde
- `intersticio`: irmao_id, grau, desde, referencia, qtd, presencas, sessoes, camara, meta_freq, meta_sessoes, meta_meses, detalhe (só o próprio irmão e o adm leem; gravação por `gravar_intersticio`)
- `mensagens_push`: chave, ordem, titulo, texto, padrao_titulo, padrao_texto, variaveis, alterado_em, alterado_por
- `tablets`: id, nome, ativo, criado_em, criado_por, usado_em (a chave fica em `app.tablet_chaves`, só o resumo)
- `irmaos`: id, user_id, nome, aniv_dia, aniv_mes, adm, ativo, criado_em, grau, filiado, cargo, super_adm
- `lancamentos`: id, irmao_id, tipo, bebida_id, participacao_id, quantidade, descricao, valor, para_visitante, fatura_id, estorna_id, criado_em, criado_por, rateio (partes da mesma garrafa)
- `participacoes_privado`: participacao_id, restricao, pagador, veio_sessao, veio_agape, informado_em, pago_em, valor_pago, na_conta
- `participacoes`: id, evento_id, irmao_id, visitante_id, convidado_nome, convidado_grau, convidado_loja, anfitriao_id, resposta, criado_em
- `push_inscricoes`: id, irmao_id, endpoint, p256dh, auth, criado_em, teste_em
- `trabalhos`: id, irmao_id, titulo, grau, arquivo, apresentado_em, criado_em
- `visitante_anfitrioes`: visitante_id, irmao_id
- `visitantes`: id, nome, grau, loja, autorizou_em
- `visualizacoes`: evento_id, irmao_id, visto_em
- `votacao_opcoes`: id, votacao_id, nome, pratos, ordem
- `votacoes`: id, titulo, ate, aberta, criado_em
- `votos`: votacao_id, irmao_id, opcao_id

## Funções chamadas pelo app (RPC)

Todas conferem quem está chamando. Mensagens para o usuário saem com código `P0001` ou `42501`.

- `abrir_evento(p_evento uuid)`
- `acesso_concluir(p_irmao uuid, p_usuario uuid)`
- `acesso_tentar(p_cim text)`
- `acesso_usar_codigo(p_irmao uuid, p_codigo text)`
- `avaliar(p_evento uuid, p_nota integer)`
- `baixar_fatura(p_fatura uuid, p_data date, p_grupo uuid)`
- `baixar_participacoes(p_ids uuid[], p_data date, p_grupo uuid)`
- `dividir_bebida(p_bebida uuid, p_irmaos uuid[])`: divide uma unidade; `estornar` em uma parte desfaz todas
- `registrar_simulacao(p_irmao uuid)`: só o super adm; anota na auditoria quem foi simulado
- `contatos()`: celular e e-mail do irmão e da esposa, sem o que estiver oculto; `salvar_contato(...)`: o próprio irmão ou o adm
- `salvar_mensagem(p_chave, p_titulo, p_texto)`: texto nulo volta ao original; `testar_mensagem(p_chave)`: envia só a quem pediu
- `importar_extrato`, `ligar_extrato`, `lancar_extrato`, `ignorar_extrato`, `pendencias_todas`: conciliação do OFX
- `gravar_intersticio(p_ref date, p_itens jsonb)`: confere e grava o relatório do GOSC
- `criar_tablet`, `desligar_tablet`: adm; `tablet_dados`, `tablet_consumir`: sem login, com a chave do aparelho e o PIN do irmão
- `chamada`, `marcar_chamada`, `marcar_confirmados`, `dispensar_agape`: presença na sessão e no ágape; marcar quem não confirmou inclui na lista e na cobrança
- `consumir(p_itens jsonb, p_visitante boolean, p_irmao uuid)`
- `contar_bebida(p_bebida uuid, p_contado integer)`
- `encerrar_evento(p_evento uuid)`
- `estornar(p_lancamento uuid)`
- `fechar_lista(p_evento uuid)`
- `frequencia(p_ano integer)`
- `redefinir_senha(p_irmao uuid)`, `senha_provisoria()`
- `fechar_minha_conta(p_valor numeric)`: o irmão transforma o próprio consumo em aberto em fatura, para pagar na hora; recusa se o total mudou
- `gerar_faturas(p_competencia date)`
- `gravar_gestao(p_antigo date, p_inicio date, p_fim date, p_vm uuid, p_chanceler uuid, p_banquetes uuid)`
- `incluir_irmao(p_evento uuid, p_irmao uuid, p_resposta text)`
- `informar_pagamento(p_tipo text, p_id uuid)`
- `lancar_agape_na_conta(p_participacao uuid)`
- `levar_convidado(p_evento uuid, p_nome text, p_grau text, p_loja text, p_resposta text, p_guardar boolean, p_visitante uuid)`
- `levar_familia(p_evento uuid, p_nomes text[], p_resposta text)`
- `marcar_presenca_sessao(p_participacao uuid, p_veio boolean)`
- `media_avaliacoes()`
- `meu_perfil()`
- `pendencias(p_irmao uuid)`
- `presencas_sessao(p_evento uuid)`
- `registrar_despesa(p_evento uuid, p_descricao text, p_valor numeric)`
- `registrar_envio_certificado(p_participacao uuid)`
- `registrar_reembolso(p_evento uuid)`
- `registrar_saldo_inicial(p_valor numeric, p_data date)`: grava ou corrige
- `lancar_caixa(...)`: depósito (com baixa opcional do que o irmão deve) ou pagamento
- `excluir_caixa(p_grupo)`, `mudar_data_caixa(p_grupo, p_data)`, `conferir_caixa(p_grupo, p_sim)`, `conferir_saldo(p_data, p_saldo)`
- `repor_bebida(p_bebida uuid, p_quantidade integer, p_custo numeric)`
- `salvar_irmao(p_id, p_nome, p_grau, p_grau_desde, p_dia, p_mes, p_filiado, p_ativo, p_cim, p_telefone, p_convidados)`
- `responder(p_evento uuid, p_resposta text, p_restricao text)`
- `resultado_votacao(p_votacao uuid)`
- `retirar_convidado(p_participacao uuid)`
- `ver_evento(p_evento uuid)`
- `votar(p_opcao uuid)`

`acesso_tentar`, `acesso_usar_codigo` e `acesso_concluir` só podem ser executadas pela função de login (`service_role`).

## Schema `app` (não exposto na API)

`pode(áreas)` e `exige(áreas)` (permissão por função: basta ter uma das áreas), `protege_gestao()` (quem edita gestões por permissão não se nomeia Venerável nem Mestre de Banquetes), `eu()`, `e_adm()`, `e_super()`, `e_chanceler()`, `irmao_adm()`, `emite_certificado()`, `hoje()` (fuso de São Paulo), gatilhos de proteção e auditoria, tabelas `acesso` e `segredo`.

## Buckets

| Bucket | Acesso | Conteúdo |
|---|---|---|
| `bebidas` | leitura pública, escrita do adm | fotos das bebidas |
| `arte` | adm e Chanceler | `moldura.jpg` |
| `assinaturas` | cada um grava só a própria; adm e Chanceler leem | `<irmao_id>.png` |
| `convites` | irmãos leem, adm grava | convites recebidos, em JPG ou PDF |
| `trabalhos` | autor e adm | `<irmao_id>/<trabalho_id>.pdf` |

## Alertas no celular

- `app.push`: uma linha com o token interno, o endereço da função e as chaves VAPID. Só o banco lê. A função `avisos` gerou as chaves na primeira chamada (`tipo: preparar`).
- `app.avisos`: um registro por evento, irmão e tipo (`abertura`, `prazo`). Garante um envio só de cada.
- Ao passar de `rascunho` para `aberto`, o gatilho `avisa_abertura` chama a função `avisos` por `pg_net`. O `pg_cron` roda `app.avisa_prazos()` todo dia às 10h de São Paulo e `app.avisa_aniversarios()` às 9h (`app.avisos_dia` evita repetição, por dia, irmão e tipo).
- No aniversário, casamento ou iniciação, o próprio irmão recebe os parabéns (`app.parabens`, tipo `parabens`). Os demais recebem só o lembrete do dia (tipo `aniversario`).
- `avisos_pegar` escolhe os destinos: irmão ativo, com alerta ligado e sem resposta no evento.
- `push_ligar`, `push_testar` e `push_chave` são chamadas pelo app. Só aceitam endereços dos serviços de push da Google, Apple, Mozilla e Microsoft.

## Senha provisória e biometria

- Senha provisória: valor único em `app.segredo.provisoria` (nunca no repositório). Vale para quem ainda não entrou e para quem teve a senha redefinida por `redefinir_senha`. A função `acesso` não abre sessão com ela: devolve `trocar` e o app exige criar o PIN. `gerar_codigo_acesso` e `liberar_senha_inicial` estão desativadas.
- `app.chaves` e `app.desafios`: passkeys (só a chave pública) e desafios de 5 minutos, de uso único. Só a função `biometria` acessa, por `service_role`.
- Redefinir a senha apaga sessões, biometrias e alertas antigos do irmão.
- As passkeys valem para o domínio do site. Se o endereço mudar, cada irmão precisa ativar de novo.

## Enquetes

- `votacoes`: tipo (`cardapio`, `data`, `local`, `simnao`, `livre`) e `multipla`. `votacao_opcoes.icone` guarda o emoji.
- `criar_enquete` grava a pergunta e de 2 a 12 opções de uma vez. `votar_opcoes` troca o voto inteiro do irmão. `eleitores_votacao` conta quem votou, sem dizer quem.

## Agenda

- `agenda`: datas do GOSC e da Loja sem lista. Os eventos da Loja entram na tela a partir de `eventos`. `importar_agenda(p_origem, p_itens)` atualiza hora e local quando a mesma data e título já existem.
- `agenda.compartilhar`: a data do GOSC aparece também na agenda da Loja, sem duplicar o registro. O adm marca ao incluir ou depois, com `compartilhar_agenda(p_id, p_sim)`. Incluir a mesma data de novo não desfaz a marca. `editar_agenda` corrige título, data, hora, local e a marca.
- `agenda.evento_id`: liga a data a um evento com lista de confirmação (`vincular_agenda(p_id, p_evento)`; nulo desvincula). Com a lista aberta, a agenda mostra uma linha só, com dia, hora e local do evento. Vincular data do GOSC também a compartilha com a Loja.
- `agenda.programa=true` marca as sessões semanais da Loja. `sessao_tipo`, `sessao_grau`, `camara`, `trabalho`, `instrucao` e `agape` em branco aparecem como "a definir"; o adm altera só esses campos direto na tabela.

## A Loja e nominata

- `loja` (uma linha) e `nominata` são informativas. `gravar_nominata(p_inicio, p_fim, p_itens)` troca todos os cargos da gestão. Assinaturas e acesso de adm continuam em `gestoes`.

## Família e datas

- `familiares`: esposa, filhos, pais e outros, só com dia e mês. `mostrar=false` some da lista e dos avisos; só o próprio irmão e os administradores veem. `irmaos_datas`: casamento, iniciação e Loja da iniciação.
- O irmão altera a própria família; o adm, a de todos (RLS).
- `app.datas_do_dia(data)` junta tudo para o aviso das 9h. O aviso não leva o nome dos filhos.
- Tipos de sessão: Econômica, Magna, Administrativa, Branca (sempre pública, sem grau na tela) e Câmara de estudos. `Ordinária` é o nome antigo de Econômica. `camara`: nulo é a definir; `true` deixa os graus abaixo confirmarem presença, em câmara de estudos (`app.confere_grau`, `app.protege_grau`).

## Permissões por função

`permissoes(irmao_id, area)`, auditada. Leitura do próprio irmão e dos administradores; gravação só por `salvar_permissoes(p_irmao, p_areas, p_adm)`, do super administrador. Áreas: eventos, presenca, geladeira, caixa, agenda, enquetes, intersticio, mensagens, loja, contatos, relatorios, simular, gestoes. `meu_perfil()` devolve `areas`. `cims()` atende a importação do interstício sem abrir o cadastro. Quem tem `simular` não simula administradores.

## Trabalhos importados

`trabalhos.gosc_em` marca o que veio da biblioteca do GOSC. `importar_trabalho(p_id, p_irmao, p_titulo, p_grau, p_data)` exige a área `eventos` e o PDF já enviado ao bucket `trabalhos` em `<irmao>/<id>.pdf`; devolve falso se o irmão já tem o mesmo título no mesmo grau.

## Biblioteca

`trabalhos.ler` libera o próprio autor e, para os demais, exige `app.tem_grau(grau)` e que o trabalho esteja publicado (`gosc_em`, `apresentado_em` até hoje, ou `app.apresentado(id)`); a área `eventos` vê também os que estão na fila, sempre dentro do grau. O bucket `trabalhos` segue a linha da tabela. `app.tem_trabalho(arquivo)` responde sem depender do RLS, para ninguém ver ou apagar PDF de grau que não alcança.

## Legislação

`publicacoes` guarda as publicações do GOSC, com seção, tipo, tema, data, grau, texto e o PDF no bucket `publicacoes`. RLS: só irmão logado, até o próprio grau. `buscar_publicacoes(...)` devolve 20 por página, com o trecho encontrado; `marcas` traz o mesmo trecho com `chr(1)`/`chr(2)` em volta das palavras achadas. `resumo_publicacoes()` alimenta os filtros. `importar_publicacao(jsonb)`, `editar_publicacao` e `excluir_publicacao` são só do adm, e não alcançam grau acima do dele.
