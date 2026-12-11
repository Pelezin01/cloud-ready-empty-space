import { useEffect, useState } from "react";
import { ArrowLeftRight, Pencil, Plus, Trash2 } from "lucide-react";
import { useDados } from "@/components/app/dados";
import {
  Autoria,
  btn,
  btn2,
  btnMini,
  Campo,
  Card,
  confirmar,
  inp,
  Janela,
  Kpi,
  lerNumero,
  Selecao,
  Vazio,
} from "@/components/app/ui";
import { brl, dataBR } from "@/lib/formatar";
import {
  MOEDAS,
  resultadoCambio,
  SIMBOLO,
  totalCliente,
  totalFornecedor,
  type Cambio,
  type Moeda,
} from "@/lib/cambio";
import { avisar } from "@/lib/avisar";

const cot = (n: number) =>
  n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
const cotTexto = (n: number | undefined) => (n ? String(n).replace(".", ",") : "");
const qtdFmt = (c: Pick<Cambio, "moeda" | "quantia">) =>
  `${SIMBOLO[c.moeda]} ${c.quantia.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;

/** Commercial rate right now, only as a hint (public API, nothing about the user is sent). */
function useCotacaoMercado(moeda: Moeda) {
  const [v, setV] = useState<number | null>(null);
  useEffect(() => {
    let vivo = true;
    setV(null);
    fetch(`https://economia.awesomeapi.com.br/json/last/${moeda}-BRL`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: Record<string, { bid?: string }> | null) => {
        const n = Number(j?.[`${moeda}BRL`]?.bid);
        if (vivo && Number.isFinite(n) && n > 0) setV(n);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [moeda]);
  return v;
}

export function CambioTab() {
  const d = useDados();
  const [form, setForm] = useState<Partial<Cambio> | null>(null);
  const mes = d.hoje.slice(0, 7);
  const ops = d.cambios.slice().sort((a, b) => b.data.localeCompare(a.data));
  const doMes = ops.filter((c) => c.data.startsWith(mes));
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          id="cmb-ops"
          label="Operações no mês"
          valor={String(doMes.length)}
          icone={<ArrowLeftRight size={14} />}
        />
        <Kpi
          id="cmb-vol"
          label="Volume no mês (cliente pagou)"
          valor={brl(doMes.reduce((s, c) => s + totalCliente(c), 0))}
        />
        <Kpi
          id="cmb-lucro-mes"
          label="Lucro no mês"
          valor={brl(doMes.reduce((s, c) => s + resultadoCambio(c), 0))}
          tom="bom"
        />
        <Kpi
          id="cmb-lucro"
          label="Lucro total"
          valor={brl(ops.reduce((s, c) => s + resultadoCambio(c), 0))}
        />
      </div>
      <Card
        titulo="Operações de câmbio"
        acao={
          <button className={btn} onClick={() => setForm({})}>
            <Plus size={15} />
            Nova operação
          </button>
        }
      >
        {!ops.length ? (
          <Vazio>
            Registre a compra e venda de moeda. O valor que o cliente paga e o repasse ao fornecedor
            mexem nas contas, mas só a diferença (o lucro) conta como ganho.
          </Vazio>
        ) : (
          <ul className="divide-y divide-border">
            {ops.map((c) => {
              const r = resultadoCambio(c);
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="w-14 shrink-0 text-xs text-muted-foreground">
                    {dataBR(c.data).slice(0, 5)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {qtdFmt(c)}
                      {c.cliente ? ` · ${c.cliente}` : ""}
                    </p>
                    <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                      compra {cot(c.compra)} → venda {cot(c.venda)} ·{" "}
                      {c.modo === "direto"
                        ? `pago direto ao fornecedor · lucro em ${d.nomeConta(c.contaEntrada)}`
                        : `recebido em ${d.nomeConta(c.contaEntrada)} · repasse de ${d.nomeConta(c.contaRepasse ?? c.contaEntrada)}`}{" "}
                      <Autoria por={c.por} />
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-sm">{brl(totalCliente(c))}</p>
                    <p
                      className={`text-xs font-semibold ${r >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"}`}
                    >
                      lucro {brl(r)}
                    </p>
                  </div>
                  <div className="flex">
                    <button
                      className={btnMini}
                      aria-label="Editar operação"
                      onClick={() => setForm(c)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      className={btnMini}
                      aria-label="Excluir operação"
                      onClick={() => {
                        if (
                          confirmar(
                            `Excluir o câmbio de ${qtdFmt(c)}? Os valores saem das contas junto.`,
                          )
                        )
                          d.excluir("cambios", c);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {form && <FormCambio inicial={form} fechar={() => setForm(null)} />}
    </div>
  );
}

function FormCambio({ inicial, fechar }: { inicial: Partial<Cambio>; fechar: () => void }) {
  const d = useDados();
  const [data, setData] = useState(inicial.data ?? d.hoje);
  const [moeda, setMoeda] = useState<Moeda>(inicial.moeda ?? "USD");
  const [quantia, setQuantia] = useState(cotTexto(inicial.quantia));
  const [compra, setCompra] = useState(cotTexto(inicial.compra));
  const [venda, setVenda] = useState(cotTexto(inicial.venda));
  const [modo, setModo] = useState<Cambio["modo"]>(inicial.modo ?? "completo");
  const [entrada, setEntrada] = useState(inicial.contaEntrada ?? d.contas[0]?.id ?? "");
  const [repasse, setRepasse] = useState(inicial.contaRepasse ?? d.contas[0]?.id ?? "");
  const [cliente, setCliente] = useState(inicial.cliente ?? "");
  const [forma, setForma] = useState(inicial.forma ?? "");
  const [obs, setObs] = useState(inicial.obs ?? "");
  const mercado = useCotacaoMercado(moeda);
  const q = lerNumero(quantia || "0"),
    cp = lerNumero(compra || "0"),
    vd = lerNumero(venda || "0");
  const ok = q > 0 && cp > 0 && vd > 0;
  const c = { quantia: q, compra: cp, venda: vd };

  return (
    <Janela
      aberta
      fechar={fechar}
      titulo={inicial.id ? "Editar câmbio" : "Nova operação de câmbio"}
    >
      <form
        className="space-y-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!ok) return avisar("erro", "Preencha a quantia e as duas cotações");
          const dados = {
            data,
            moeda,
            quantia: q,
            compra: cp,
            venda: vd,
            modo,
            contaEntrada: entrada,
            contaRepasse: modo === "completo" ? repasse : undefined,
            cliente: cliente.trim() || undefined,
            forma: forma || undefined,
            obs: obs.trim() || undefined,
          };
          if (inicial.id)
            d.setCambios((s) => s.map((x) => (x.id === inicial.id ? { ...x, ...dados } : x)));
          else d.setCambios((s) => [{ id: d.novoId(), ...dados, por: d.eu }, ...s]);
          avisar("sucesso", "Câmbio registrado", `Lucro de ${brl(resultadoCambio(c))}.`);
          fechar();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Moeda">
            <Selecao
              valor={moeda}
              onChange={(v) => setMoeda(v as Moeda)}
              opcoes={Object.entries(MOEDAS)}
            />
          </Campo>
          <Campo rotulo={`Quantia (${SIMBOLO[moeda]})`}>
            <input
              required
              inputMode="decimal"
              value={quantia}
              onChange={(e) => setQuantia(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo="Cotação de compra (R$)" dica="Quanto se paga ao fornecedor por unidade.">
            <input
              required
              inputMode="decimal"
              value={compra}
              onChange={(e) => setCompra(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo="Cotação de venda (R$)" dica="Quanto o cliente paga por unidade.">
            <input
              required
              inputMode="decimal"
              value={venda}
              onChange={(e) => setVenda(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        {mercado && (
          <p className="text-xs text-muted-foreground">
            Cotação comercial agora: <b>R$ {cot(mercado)}</b> (só referência).
          </p>
        )}
        <fieldset className="space-y-1 text-sm">
          <legend className="mb-1 font-medium">Como o dinheiro passou</legend>
          <label className="flex items-start gap-2">
            <input
              type="radio"
              checked={modo === "completo"}
              onChange={() => setModo("completo")}
              className="mt-1"
            />
            O cliente pagou para nós e nós pagamos o fornecedor
          </label>
          <label className="flex items-start gap-2">
            <input
              type="radio"
              checked={modo === "direto"}
              onChange={() => setModo("direto")}
              className="mt-1"
            />
            O cliente pagou direto ao fornecedor (só o lucro entra)
          </label>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo={modo === "completo" ? "Cliente pagou na conta" : "Lucro entrou na conta"}>
            <Selecao
              valor={entrada}
              onChange={setEntrada}
              opcoes={d.contas.map((x) => [x.id, x.nome])}
            />
          </Campo>
          {modo === "completo" ? (
            <Campo rotulo="Fornecedor pago da conta">
              <Selecao
                valor={repasse}
                onChange={setRepasse}
                opcoes={d.contas.map((x) => [x.id, x.nome])}
              />
            </Campo>
          ) : (
            <Campo rotulo="Forma de pagamento">
              <Selecao valor={forma} onChange={setForma} opcoes={d.formas} vazio="—" />
            </Campo>
          )}
          <Campo rotulo="Data">
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo="Cliente">
            <input
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              placeholder="Opcional"
              className={inp}
            />
          </Campo>
        </div>
        <Campo rotulo="Observação">
          <input
            value={obs}
            onChange={(e) => setObs(e.target.value)}
            placeholder="Opcional"
            className={inp}
          />
        </Campo>
        {ok && (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
            Cliente paga <b>{brl(totalCliente({ ...c, moeda } as Cambio))}</b> · fornecedor recebe{" "}
            {brl(totalFornecedor({ ...c, moeda } as Cambio))} · lucro{" "}
            <b
              className={
                resultadoCambio(c) >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"
              }
            >
              {brl(resultadoCambio(c))}
            </b>
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Salvar</button>
        </div>
      </form>
    </Janela>
  );
}
