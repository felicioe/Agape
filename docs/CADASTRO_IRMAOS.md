# Cadastro de irmãos

O super administrador abre Irmãos e acessos e seleciona Gerenciar cadastro de irmãos.
A tela permite cadastrar, editar, pesquisar e inativar registros, com CIM, grau,
filiação, aniversário e data de entrada no grau, quando conhecida. Ao mudar o grau, informe a nova data se ela estiver disponível. A alteração de grau registra o responsável e a data a partir
da implantação. O histórico anterior não é reconstruído.

Cargos e permissões temporárias continuam em Gestões. A inativação de quem tem
cargo atual ou futuro, de administrador ou do próprio operador é bloqueada.
O CIM deve ter de um a oito dígitos, preservando zeros à esquerda. A alteração
do CIM ou a inativação invalida códigos de acesso pendentes. Para primeiro
acesso, gere o código em Irmãos e acessos depois de cadastrar um irmão ativo.

## Implantação e validação

A migração deve ser aplicada antes de publicar o JavaScript. Validar primeiro em
um Supabase de teste com cópia sanitizada do esquema. O app local configurado para
produção usa o banco real. Não criar dados fictícios em produção.

- Executar supabase/tests/cadastro_irmaos.sql em ambiente de teste.
- Verificar que irmão comum e administrador sem permissão de super não acessam
  ficha_irmao e gravar_irmao.
- Verificar cadastro, edição, CIM duplicado, aniversário inválido e histórico.
- Verificar bloqueio de inativação do próprio usuário e de titulares de cargos.
- Conferir primeiro acesso com código e o login após mudança de CIM.
- Revisar o efeito da revogação das permissões de escrita direta nas integrações.
