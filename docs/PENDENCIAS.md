# Pendências

## Próximas

1. **Interstício:** Aprendiz precisa de 1 ano e 6 meses no grau, 20 sessões de Aprendiz e 75% de presença. Faltam a regra do Companheiro, as datas de iniciação e elevação e os relatórios de presença do GOSC, que o dono vai enviar.
2. **Alertas no celular (push):** na abertura da lista e um dia antes do prazo, só para quem não respondeu. A tabela `push_inscricoes` já existe. Faltam chaves VAPID, função de envio e agendamento. No iPhone, só funciona com o app instalado.
3. **Importar extrato OFX** para sugerir a baixa dos Pix.
4. **Tela de cadastro de irmãos:** hoje novos irmãos, grau e aniversário são alterados direto no banco.
5. **Modo tablet** para a geladeira, sem deixar um adm logado no aparelho.

## Melhorias

- Prestação de contas do evento em PDF.
- Saldo do caixa calculado no banco: a tela soma os últimos 1.000 movimentos.
- Converter DOC antigo e Pages, o que exige servidor próprio.
- Desligar o cadastro público de usuários no painel do Supabase (Authentication).
- Plano gratuito do Supabase pausa por falta de uso: avaliar plano pago ou consulta diária.
- Remover a função `public.salvar_gestao`, já desativada e substituída por `gravar_gestao`.
