# Painel Financeiro

Painel de gestão financeira para uma assistente pessoal organizar, com autonomia, o dinheiro de quem ela atende — e para essa pessoa acompanhar e aprovar.

Baseado no painel gestaozinhapelez (que continua como está), com uma camada para a assistente:

- **Painel compartilhado**: a assistente cria o painel e passa um código de convite; a pessoa atendida entra com ele. Cada uma usa o próprio login e as duas veem os mesmos números.
- **Tudo do painel original**: vendas e despesas, contas e transferências (inclusive em dólar), contas a pagar e a receber (fiado), fluxo de caixa, conciliação de extrato, produtos e estoque, pedidos de compra, clientes e fornecedores, empréstimos, câmbio, **marketing digital** (importação da planilha de anúncios e resumo semanal), relatórios em PDF e planilha, backup e lixeira.
- **Quem lançou**: cada venda e despesa mostra quem registrou; o histórico também.
- **Comprovantes, notas e boletos** anexados às transações, aos pedidos de aprovação e aos bens.
- **Aprovação de gastos**: despesas da assistente acima do limite viram pedido; a pessoa atendida aprova ou recusa, e só então o gasto entra nas contas.
- **Patrimônio**: contas, estoque, valores a receber, investimentos, imóveis, veículos e dívidas.
- **Lembretes** de contas e aprovações como notificação no aparelho.

## Banco de dados

Migrações em `drizzle/migrations/` (aplicadas pelo Lovable Cloud): `0000_casa_compartilhada.sql` e `0001_marketing_e_pedidos.sql`.

## Desenvolvimento

```sh
bun install
bun run dev
bunx vitest run
```
