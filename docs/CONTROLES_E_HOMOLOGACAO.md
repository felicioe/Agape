# Controles e homologação

Esta proposta reforça o acesso, as votações, a presença e o saldo inicial. A aplicação depende de uma migração e da atualização das funções de acesso e da interface.

## Preparação

1. Criar uma cópia isolada do banco e configurar as funções nesse ambiente. Não usar o banco de produção para dados de teste.
2. Conferir o backup e testar a restauração. Verificar se existe mais de um lançamento de categoria saldo. A migração interrompe se houver duplicidade e não apaga lançamentos.
3. Aplicar a nova migração na homologação. Publicar as funções acesso, biometria e avisos na homologação, incluindo o arquivo compartilhado seguranca.ts.
4. Servir a interface da mesma revisão com configuração apontando exclusivamente para a homologação. Executar o teste SQL de permissões.

## Testes funcionais

- Entrar com PIN e biometria, criar acesso com código individual e confirmar a rejeição de código coletivo. Verificar cinco erros e o desbloqueio após o prazo.
- Revogar uma sessão e verificar que o token anterior não lê dados do aplicativo. Testar também uma sessão nova e a saída do app.
- Abrir enquete, votar, trocar voto e conferir que o resultado fica indisponível até o encerramento, inclusive para administradores. Verificar o resultado final e tentativas de alteração direta.
- Marcar presença antes e depois da data, com administrador e irmão comum. Conferir também a presença da sessão e os certificados.
- Enviar duas solicitações simultâneas de saldo inicial e confirmar que somente uma é aceita.
- Alterar cadastro e grau e conferir que a auditoria registra os campos alterados sem copiar CIM ou telefone.
- Testar alertas em dispositivos reais, destinos inválidos e inscrições expiradas.

## Publicação

Após aprovação da homologação, aplicar a migração, publicar as funções e só então publicar a interface. Planejar uma janela de manutenção para evitar incompatibilidade entre versões. Solicitar códigos individuais novos a quem ainda não concluiu o primeiro acesso com senha coletiva.

Se houver falha, interromper a publicação da interface, registrar o erro e preparar uma migração corretiva validada. Não reverter a segurança desativando RLS. Para incidentes de dados, seguir o procedimento de restauração previamente testado.

## Pendências

A regra de interstício depende das datas históricas e da definição dos critérios da Loja. Créditos e ajustes de faturas precisam de política aprovada para compensação e estorno. Os alertas ainda podem ser perdidos quando o envio falha após a reserva do aviso. Uma fila persistente com tentativas e confirmação por dispositivo deve ser homologada separadamente.

O limitador usa a origem informada pelo gateway e um teto global por função. Confirmar em homologação qual cabeçalho o gateway protege e ajustar os limites à carga real. A auditoria de votos não oferece anonimato perante operadores com acesso ao banco. Revisar também a retenção dos registros e os acessos de infraestrutura.
