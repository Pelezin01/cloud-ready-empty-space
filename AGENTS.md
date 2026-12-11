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


- Casa em Dia: personal-finance platform where an assistant (assistente) manages the money of one person (cliente, "pessoa atendida"). Both log in with their own account and share one "casa"; each casa has at most one assistant and one client, each login belongs to one casa. Why: the assistant serves only her own client.
- Database (drizzle/migrations/0000_casa_compartilhada.sql, applied by Lovable; bucket created with the storage tool): casas (name, invite code, limite_aprovacao), membros (casa_id, user_id, papel), casa_storage (casa_id, key, value) with RLS through the SECURITY DEFINER helpers minha_casa()/meu_papel(); RPCs criar_casa, entrar_na_casa (newcomer takes the missing role), novo_codigo_convite; private Storage bucket "comprovantes" with one folder per casa.
- Every list is a "painel-*" localStorage key mirrored to casa_storage by src/lib/cloud-sync.ts (3-way merge by id, pulled on focus and every minute), loaded through src/components/app/dados.tsx. Theme and hidden values ("painel-ocultos-v1") stay per device. Switching casa in the same browser wipes local "painel-*" keys without touching the server. Why: both people see the same numbers without one table per feature.
- After login, src/routes/_authenticated/route.tsx loads the membership (src/lib/casa.ts); without a casa it shows the first-access screen (create casa / join with code), then syncs and renders the tabs (src/components/app/app.tsx).
- Every record stores `por` (who made it: papel + nome), shown as a colored tag. Deletes go to the shared trash (src/lib/lixeira.ts, 30 days).
- Approval (src/lib/aprovacoes.ts): an assistant expense >= casa.limite_aprovacao (0 = never) becomes a Pedido instead of a Lancamento; the client approves/refuses with a comment; the assistant then registers the real expense linked by pedidoId/lancamentoId. The client launches freely. Only the assistant edits the limit (RLS).
- Investment moves use the fixed categories "Aplicação em investimentos" / "Resgate de investimentos": they change account balances but never count as spending or income (financas.ts foraDoResultado). Why: moving money into a CDB is not a cost.
- Net worth (src/lib/patrimonio.ts) = account balances + assets (latest valuation up to the date; 0 before purchase / after sale) − debts (latest outstanding balance). The monthly evolution needs no snapshots.
- Bills (src/lib/contas-pagar.ts): each has `lembrarDias`; paying creates a despesa linked by despesaId carrying the bill files; deleting that despesa reopens the bill and restoring it pays it again. Reminders (src/lib/lembretes.ts) show in the Painel and as a system notification once a day per item when allowed (device-only memory, never synced).
- Attachments (src/lib/anexos.ts) upload to bucket comprovantes at "<casa_id>/<id>-<clean name>", opened with 2-minute signed URLs; records keep only metadata.
- Monthly PDF (src/lib/relatorio-mensal.ts) uses the same lists and summaries as the Painel; jspdf/exceljs load on click only.
- Sign-in is e-mail and password only (sign-up included); no social login.
- Tests: src/test/regras.test.ts (rules) and src/test/telas.test.tsx (whole app with a mocked Supabase, including the assistant → client → assistant approval flow).
