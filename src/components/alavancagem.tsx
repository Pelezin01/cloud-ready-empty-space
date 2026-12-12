import { useState } from "react";
import { Trash2 } from "lucide-react";
import {
  calcularAlavancagem,
  criarAlavancagem,
  partesPagamentosAlav,
  proximaParcela,
  type Alavancagem,
} from "@/lib/alavancagem";
import type { Anexo, Autor } from "@/lib/papel";
import { Autoria, CampoAnexos, ListaAnexos } from "@/components/assistente/ui";

const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dt = (d: string) => d.split("-").reverse().join("/");
const pct = (n: number) => (n * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
const inp = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm";
const TOM = {
  "Em dia": "text-primary",
  Atrasado: "text-destructive",
  Quitado: "text-muted-foreground",
} as const;

/** Money the business borrowed: what came in, the interest, the term and what is still owed. */
export function AlavancagemTab({
  hoje,
  itens,
  setItens,
  contas,
  eu,
}: {
  hoje: string;
  itens: Alavancagem[];
  setItens: (f: (s: Alavancagem[]) => Alavancagem[]) => void;
  contas: { id: string; nome: string }[];
  eu: Autor;
}) {
  const [anexos, setAnexos] = useState<Anexo[]>([]);
  const [erro, setErro] = useState("");
  const nomeConta = (id?: string) =>
    contas.find((c) => c.id === id)?.nome ?? contas[0]?.nome ?? "—";
  const atualizar = (id: string, p: Partial<Alavancagem>) =>
    setItens((s) => s.map((x) => (x.id === id ? { ...x, ...p } : x)));
  const pagar = (a: Alavancagem, valor: number, data: string) => {
    if (valor > 0)
      atualizar(a.id, {
        pagamentos: [...a.pagamentos, { id: crypto.randomUUID(), data: data || hoje, valor }],
      });
  };
  const desfazer = (a: Alavancagem) => {
    if (confirm("Remover o último pagamento feito?"))
      atualizar(a.id, { pagamentos: a.pagamentos.slice(0, -1) });
  };

  const linhas = itens
    .map((a) => ({ a, c: calcularAlavancagem(a, hoje), prox: proximaParcela(a, hoje) }))
    .sort((x, y) => y.a.data.localeCompare(x.a.data));
  const abertos = linhas.filter((l) => l.c.status !== "Quitado");
  const jurosJaPagos = itens.reduce(
    (s, a) => s + partesPagamentosAlav(a, hoje).reduce((x, p) => x + p.juros, 0),
    0,
  );
  const proxima = abertos
    .filter((l) => l.prox)
    .sort((x, y) => x.prox!.vencimento.localeCompare(y.prox!.vencimento))[0];
  const cards: [string, string, string, string?][] = [
    ["Pego (em aberto)", brl(abertos.reduce((s, l) => s + l.a.valor, 0)), ""],
    [
      "Juros a pagar",
      brl(abertos.reduce((s, l) => s + l.c.jurosPrazo + l.c.jurosAtraso, 0)),
      "text-destructive",
    ],
    ["Falta pagar", brl(abertos.reduce((s, l) => s + l.c.resta, 0)), ""],
    ["Juros já pagos (despesa)", brl(jurosJaPagos), "text-destructive"],
    [
      "Próximo pagamento",
      proxima ? brl(proxima.prox!.valor) : "—",
      proxima && proxima.prox!.vencimento < hoje ? "text-destructive" : "",
      proxima ? `${dt(proxima.prox!.vencimento)} · ${proxima.a.credor}` : "Nada em aberto",
    ],
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map(([l, v, t, sub]) => (
          <div key={l} className="rounded-xl border border-border bg-card p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">{l}</p>
            <p className={`mt-2 font-display text-2xl font-bold ${t}`}>{v}</p>
            {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
          </div>
        ))}
      </div>

      <form
        className="grid gap-3 rounded-xl border border-border bg-card p-5 sm:grid-cols-3 lg:grid-cols-8"
        onSubmit={(ev) => {
          ev.preventDefault();
          const form = ev.currentTarget;
          const f = new FormData(form);
          try {
            const nova = criarAlavancagem({
              id: crypto.randomUUID(),
              credor: String(f.get("credor")),
              valor: Number(f.get("valor")),
              data: String(f.get("data")),
              vencimento: String(f.get("vencimento")),
              juros: Number(f.get("juros") || 0),
              multaDia: Number(f.get("multa") || 0),
              parcelas: Number(f.get("parcelas") || 1),
              conta: String(f.get("conta")),
              obs: String(f.get("obs") ?? "").trim() || undefined,
              por: eu,
              anexos: anexos.length ? anexos : undefined,
            });
            setItens((s) => [...s, nova]);
            setAnexos([]);
            setErro("");
            form.reset();
          } catch (e) {
            setErro(e instanceof Error ? e.message : String(e));
          }
        }}
      >
        <label className="text-sm lg:col-span-2">
          De quem foi pego
          <input
            name="credor"
            required
            placeholder="Ex.: Banco X, financiamento, Sócio"
            className={inp}
          />
        </label>
        <label className="text-sm">
          Valor pego (R$)
          <input name="valor" type="number" step="any" min="0.01" required className={inp} />
        </label>
        <label className="text-sm">
          Data
          <input name="data" type="date" required defaultValue={hoje} className={inp} />
        </label>
        <label className="text-sm">
          Prazo para pagar
          <input name="vencimento" type="date" required className={inp} />
        </label>
        <label className="text-sm">
          Juros % ao mês
          <input name="juros" type="number" step="any" min="0" defaultValue={0} className={inp} />
        </label>
        <label className="text-sm">
          Parcelas
          <input name="parcelas" type="number" step="1" min="1" defaultValue={1} className={inp} />
        </label>
        <label className="text-sm">
          Juros atraso % ao dia
          <input name="multa" type="number" step="any" min="0" defaultValue={0} className={inp} />
        </label>
        <label className="text-sm lg:col-span-2">
          Entra na conta
          <select name="conta" className={inp}>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm lg:col-span-3">
          Observação
          <input
            name="obs"
            placeholder="Ex.: capital de giro para o drop de verão"
            className={inp}
          />
        </label>
        <div className="text-sm lg:col-span-3">
          <span>Contrato ou comprovante</span>
          <CampoAnexos anexos={anexos} onChange={setAnexos} />
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-3 lg:col-span-8">
          O valor pego entra na conta escolhida sem contar como receita, e os pagamentos saem dela.
          Só a parte de juros de cada pagamento conta como despesa. Com parcelas, o total é dividido
          em pagamentos mensais que terminam no prazo final.
        </p>
        {erro && <p className="text-sm text-destructive sm:col-span-3 lg:col-span-8">{erro}</p>}
        <button className="rounded-lg bg-primary py-2 text-sm font-semibold text-primary-foreground sm:col-span-3 lg:col-span-8">
          Adicionar alavancagem
        </button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-muted-foreground">
            <tr className="border-b border-border">
              <th className="p-3">De quem</th>
              <th className="p-3">Conta</th>
              <th className="p-3 text-right">Pego</th>
              <th className="p-3">Data</th>
              <th className="p-3">Prazo</th>
              <th className="p-3 text-right">Juros</th>
              <th className="p-3 text-right">Parcelas</th>
              <th className="p-3">Próximo</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3 text-right">Pago</th>
              <th className="p-3 text-right">Falta</th>
              <th className="p-3">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(({ a, c, prox }) => (
              <tr key={a.id} className="border-b border-border align-top last:border-0">
                <td className="p-3">
                  <p className="font-medium">
                    {a.credor} <Autoria por={a.por} />
                  </p>
                  {a.obs && <p className="text-xs text-muted-foreground">{a.obs}</p>}
                  <ListaAnexos anexos={a.anexos} />
                </td>
                <td className="whitespace-nowrap p-3 text-muted-foreground">
                  {nomeConta(a.conta)}
                </td>
                <td className="whitespace-nowrap p-3 text-right">{brl(a.valor)}</td>
                <td className="p-3">{dt(a.data)}</td>
                <td className="whitespace-nowrap p-3">
                  {dt(a.vencimento)}
                  <span className="block text-xs text-muted-foreground">{c.prazo} dias</span>
                </td>
                <td className="whitespace-nowrap p-3 text-right">
                  {brl(c.jurosPrazo + c.jurosAtraso)}
                  <span className="block text-xs text-muted-foreground">
                    {a.juros}%/mês · {pct(c.custoEfetivo)} no prazo
                    {c.atraso > 0 && ` · ${c.atraso} dias de atraso`}
                  </span>
                </td>
                <td className="whitespace-nowrap p-3 text-right">
                  {c.parcelas > 1 ? `${c.parcelas}× ${brl(c.parcela)}` : "Única"}
                </td>
                <td
                  className={`whitespace-nowrap p-3 ${prox && prox.vencimento < hoje ? "font-semibold text-destructive" : ""}`}
                >
                  {prox ? (
                    <>
                      {dt(prox.vencimento)}
                      <span className="block text-xs text-muted-foreground">{brl(prox.valor)}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="whitespace-nowrap p-3 text-right font-semibold">{brl(c.total)}</td>
                <td className="whitespace-nowrap p-3 text-right">
                  {brl(c.pago)}
                  {a.pagamentos.length > 0 && (
                    <button
                      onClick={() => desfazer(a)}
                      className="ml-1 text-xs text-muted-foreground hover:text-destructive"
                      title="Remover último pagamento"
                    >
                      ↺
                    </button>
                  )}
                </td>
                <td className="whitespace-nowrap p-3 text-right font-semibold">{brl(c.resta)}</td>
                <td className={`whitespace-nowrap p-3 font-semibold ${TOM[c.status]}`}>
                  {c.status}
                </td>
                <td className="whitespace-nowrap p-3 text-right">
                  {c.status !== "Quitado" && (
                    <form
                      className="mr-3 inline-flex gap-1"
                      onSubmit={(ev) => {
                        ev.preventDefault();
                        const f = new FormData(ev.currentTarget);
                        pagar(a, Number(f.get("v")), String(f.get("d") ?? ""));
                        ev.currentTarget.reset();
                      }}
                    >
                      <input
                        name="d"
                        aria-label="Data do pagamento"
                        type="date"
                        defaultValue={hoje}
                        className="w-32 rounded border border-input bg-background px-2 py-1"
                      />
                      <input
                        name="v"
                        aria-label="Valor pago"
                        type="number"
                        step="any"
                        min="0.01"
                        required
                        placeholder={String(prox?.valor ?? c.resta)}
                        className="w-24 rounded border border-input bg-background px-2 py-1 text-right"
                      />
                      <button className="rounded bg-primary px-2 text-xs font-semibold text-primary-foreground">
                        Pagar
                      </button>
                    </form>
                  )}
                  <button
                    onClick={() => atualizar(a.id, { quitado: !a.quitado })}
                    className="mr-3 text-xs text-primary hover:underline"
                  >
                    {a.quitado ? "Reabrir" : "Quitar"}
                  </button>
                  <button
                    aria-label="Excluir alavancagem"
                    onClick={() =>
                      confirm("Excluir esta alavancagem?") &&
                      setItens((s) => s.filter((x) => x.id !== a.id))
                    }
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 size={14} />
                  </button>
                </td>
              </tr>
            ))}
            {!linhas.length && (
              <tr>
                <td colSpan={13} className="p-6 text-center text-muted-foreground">
                  Nenhuma alavancagem registrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
