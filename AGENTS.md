<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

- Painel Financeiro: the full business panel of gestaozinhapelez (sales, expenses, accounts, bills, receivables, cash flow, reconciliation, products/stock, purchase orders, contacts, loans, digital marketing with spreadsheet import and weekly AI summary, reports, backup) with an assistant layer on top. The base repo is only a model: never change it.
- Two people share one "casa": the assistant (papel "assistente") and the person she works for ("cliente", shown as "Pessoa atendida"). Each casa has at most one of each; each login belongs to one casa. Why: the assistant serves only her own client.
- Database: drizzle/migrations/0000_casa_compartilhada.sql (casas, membros, casa_storage, RPCs criar_casa/entrar_na_casa/novo_codigo_convite, helpers minha_casa()/meu_papel(), bucket "comprovantes") and 0001_marketing_e_pedidos.sql (mkt_produtos, mkt_lancamentos, mkt_resumos, purchase_orders, purchase_order_items). Every table has casa_id DEFAULT minha_casa() and RLS casa_id = minha_casa(), so the base code inserts without sending casa_id. Why: the base queries stay untouched.
- Every other list is a "painel-*" localStorage key mirrored to casa_storage by src/lib/cloud-sync.ts (3-way merge by id). Theme, hidden values and the old local marketing key stay per device.
- src/routes/_authenticated/route.tsx loads the membership (src/lib/casa.ts); without a casa it shows the first-access screen (create panel / join with code), then syncs and renders the base dashboard (src/routes/_authenticated/index.tsx).
- Assistant layer (src/components/assistente/, src/lib/papel.ts, patrimonio.ts, lembretes.ts, anexos.ts):
  - Sales and expenses carry `por` (who launched) and `anexos` (files in bucket comprovantes at "<casa_id>/<id>-<name>", opened with signed URLs); the history log names "Nome (Papel)".
  - No approval step: the user removed it (2026-12-20) as unnecessary. Every expense goes straight into the accounts. The column casas.limite_aprovacao and the optional pedidoId on old expenses still exist (the schema is Lovable's) but nothing reads them.
  - Patrimônio tab: accounts + stock at cost + open receivables and loans + assets − debts.
  - Acesso e equipe tab: panel name, invite code, own name, device notifications for bills.
- Gold pieces (src/lib/ouro.ts): a product in Produtos can be a "Peça de ouro" with `ouro: { quilate, gramas }` (weight per piece). Stock still counts pieces and `custo`/`preco` stay per piece (what was paid / asked for the whole piece); per gram is derived (custo / gramas), and the form lets the sale price be typed per gram. Ex.: pulseira 18k 10 g paid 4900 = R$ 490/g. Why: the user sells gold jewelry and buys it priced by the gram.
- Alavancagem tab (src/lib/alavancagem.ts, "painel-alavancagem-v1"): money the business borrowed. Same interest math as loans (simple %/month over the term, daily late rate), optional equal monthly installments ending on the final due date. The amount enters the chosen account (not revenue); each payment splits in proportion to the contract into principal (balance only) and interest (expense "Juros de alavancagem"). Open installments feed the cash-flow forecast, the next 12 months feed Saúde as bills, and what is still owed is a debt in Patrimônio. Plain aportes of type alavancagem (no interest) still exist in Entradas de capital.
- Tests render screens inside a fixed session from src/test/setup.ts (globalThis.__sessaoTeste); src/test/assistente.test.tsx checks on the full panel that expenses enter directly, signed by who launched them.
- The weekly marketing summary calls the Lovable AI gateway (src/lib/ai-gateway.server.ts) and needs LOVABLE_API_KEY.
