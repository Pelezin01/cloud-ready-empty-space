# Casa em Dia

Plataforma para uma assistente pessoal cuidar da vida financeira da pessoa que ela atende: gastos, entradas, contas a pagar, patrimônio e relatórios, com as duas pessoas vendo os mesmos números.

## O que tem

- **Casa compartilhada**: a assistente cria a casa e passa um código de convite; a pessoa atendida entra com ele. Cada uma usa o próprio login.
- **Lançamentos** de entradas e gastos com categoria, conta, forma de pagamento e quem lançou.
- **Contas a pagar** e **recorrentes**, com lembrete de vencimento (no painel e como notificação no aparelho).
- **Comprovantes, notas e boletos** anexados a lançamentos, contas, pedidos e bens.
- **Aprovação de gastos**: gastos da assistente acima do limite viram pedido; a pessoa atendida aprova ou recusa.
- **Patrimônio**: investimentos, imóveis, veículos, outros bens e dívidas, com evolução mensal do patrimônio líquido.
- **Relatório mensal em PDF** (e planilha), com resumo em linguagem simples.
- Contas bancárias e transferências, lixeira de 30 dias, backup, ocultar valores, tema escuro, instalável no celular (PWA).

## Banco de dados

A migração `drizzle/migrations/0000_casa_compartilhada.sql` cria as tabelas, as regras de acesso e o bucket de comprovantes. Ela precisa ser aplicada pelo Lovable (Cloud).

## Desenvolvimento

```sh
bun install
bun run dev
bunx vitest run
```
