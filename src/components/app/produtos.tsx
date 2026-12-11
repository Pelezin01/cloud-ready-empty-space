import { useMemo, useState } from "react";
import {
  Package,
  PackagePlus,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useDados } from "@/components/app/dados";
import {
  Autoria,
  btn,
  btn2,
  btnMini,
  Campo,
  CampoValor,
  Card,
  confirmar,
  inp,
  Janela,
  Kpi,
  lerNumero,
  lerValor,
  Selecao,
  valorTexto,
  Vazio,
} from "@/components/app/ui";
import { brl, dataBR, pct } from "@/lib/formatar";
import {
  estoqueDe,
  lucroDaVenda,
  NOME_MOV,
  novaVenda,
  valorEstoqueEm,
  type MovProduto,
  type Produto,
} from "@/lib/produtos";
import { avisar } from "@/lib/avisar";

const un = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} un.`;
const lerQtd = (s: string) => lerNumero(s || "0");

export function ProdutosTab() {
  const d = useDados();
  const [busca, setBusca] = useState("");
  const [form, setForm] = useState<Partial<Produto> | null>(null);
  const [entrada, setEntrada] = useState<string | null>(null);
  const [venda, setVenda] = useState<string | null>(null);
  const mes = d.hoje.slice(0, 7);
  const estoques = useMemo(
    () => new Map(d.produtos.map((p) => [p.id, estoqueDe(d.movsProduto, p.id)])),
    [d.produtos, d.movsProduto],
  );
  const nomeProd = (id: string) =>
    d.produtos.find((p) => p.id === id)?.nome ?? "(produto excluído)";
  const baixo = d.produtos.filter(
    (p) => p.minimo > 0 && (estoques.get(p.id)?.qtd ?? 0) <= p.minimo,
  );
  const vendasMes = d.movsProduto.filter((m) => m.tipo === "venda" && m.data.startsWith(mes));
  const lista = d.produtos
    .filter((p) => `${p.nome} ${p.sku ?? ""}`.toLowerCase().includes(busca.toLowerCase()))
    .sort((a, b) => a.nome.localeCompare(b.nome));
  const movs = d.movsProduto
    .slice()
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 60);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          id="prd-estoque"
          label="Valor em estoque (custo)"
          valor={brl(valorEstoqueEm(d.produtos, d.movsProduto, d.hoje))}
          icone={<Package size={14} />}
          sub="Conta no patrimônio"
        />
        <Kpi
          id="prd-unidades"
          label="Unidades em estoque"
          valor={un([...estoques.values()].reduce((s, e) => s + e.qtd, 0))}
          sub={`${d.produtos.length} produtos`}
        />
        <Kpi
          id="prd-vendido"
          label="Vendido no mês"
          valor={brl(vendasMes.reduce((s, m) => s + (m.valor ?? 0), 0))}
          sub={`${vendasMes.length} vendas`}
        />
        <Kpi
          id="prd-lucro"
          label="Lucro das vendas no mês"
          valor={brl(vendasMes.reduce((s, m) => s + lucroDaVenda(m), 0))}
          tom="bom"
        />
      </div>

      {baixo.length > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/40">
          <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <p>
            <b>Estoque baixo:</b>{" "}
            {baixo.map((p) => `${p.nome} (${un(estoques.get(p.id)?.qtd ?? 0)})`).join(", ")}
          </p>
        </div>
      )}

      <Card
        titulo="Produtos"
        acao={
          <div className="flex flex-wrap gap-2">
            <button className={btn2} disabled={!d.produtos.length} onClick={() => setEntrada("")}>
              <PackagePlus size={15} />
              Entrada de estoque
            </button>
            <button className={btn2} disabled={!d.produtos.length} onClick={() => setVenda("")}>
              <ShoppingCart size={15} />
              Vender
            </button>
            <button className={btn} onClick={() => setForm({})}>
              <Plus size={15} />
              Novo produto
            </button>
          </div>
        }
      >
        {d.produtos.length > 4 && (
          <div className="relative mb-3">
            <Search size={15} className="absolute left-2.5 top-2.5 text-muted-foreground" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar produto"
              className={`${inp} pl-8`}
            />
          </div>
        )}
        {!lista.length ? (
          <Vazio>
            Cadastre os produtos com preço de venda e estoque. As compras de estoque saem da conta e
            viram estoque; cada venda põe o dinheiro na conta e só o lucro conta como ganho.
          </Vazio>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lista.map((p) => {
              const e = estoques.get(p.id) ?? { qtd: 0, custo: 0, medio: 0 };
              const margem = p.preco > 0 && e.medio > 0 ? (p.preco - e.medio) / p.preco : null;
              const low = p.minimo > 0 && e.qtd <= p.minimo;
              return (
                <div
                  key={p.id}
                  className={`rounded-lg border p-3 ${low ? "border-amber-400" : "border-border"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{p.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {p.sku ? `${p.sku} · ` : ""}
                        <Autoria por={p.por} />
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      <button
                        className={btnMini}
                        aria-label="Editar produto"
                        onClick={() => setForm(p)}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className={btnMini}
                        aria-label="Excluir produto"
                        onClick={() => {
                          if (
                            confirmar(
                              `Excluir "${p.nome}"? As compras e vendas dele saem das contas junto (dá para restaurar pela lixeira).`,
                            )
                          )
                            d.excluir("produtos", p);
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  <dl className="mt-2 grid grid-cols-2 gap-y-1 text-sm tabular-nums">
                    <dt className="text-muted-foreground">Preço</dt>
                    <dd className="text-right font-semibold">{brl(p.preco)}</dd>
                    <dt className="text-muted-foreground">Custo médio</dt>
                    <dd className="text-right">{e.medio ? brl(e.medio) : "—"}</dd>
                    <dt className="text-muted-foreground">Margem</dt>
                    <dd
                      className={`text-right ${margem !== null && margem < 0.1 ? "text-red-600" : ""}`}
                    >
                      {margem === null ? "—" : pct(margem)}
                    </dd>
                    <dt className="text-muted-foreground">Estoque</dt>
                    <dd className={`text-right font-semibold ${low ? "text-amber-600" : ""}`}>
                      {un(e.qtd)}
                      {p.minimo > 0 && (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          / mín. {p.minimo}
                        </span>
                      )}
                    </dd>
                  </dl>
                  <div className="mt-2 flex gap-1">
                    <button className={btnMini} onClick={() => setEntrada(p.id)}>
                      + Entrada
                    </button>
                    <button
                      className={btnMini}
                      disabled={e.qtd <= 0}
                      onClick={() => setVenda(p.id)}
                    >
                      Vender
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card titulo="Movimentos de estoque">
        {!movs.length ? (
          <Vazio>Entradas, vendas e ajustes aparecem aqui.</Vazio>
        ) : (
          <ul className="divide-y divide-border">
            {movs.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                <span className="w-14 shrink-0 text-xs text-muted-foreground">
                  {dataBR(m.data).slice(0, 5)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">
                    {NOME_MOV[m.tipo]} · {nomeProd(m.produtoId)}
                  </p>
                  <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                    {m.qtd > 0 ? "+" : ""}
                    {un(m.qtd)}
                    {m.cliente ? ` · ${m.cliente}` : ""}
                    {m.conta
                      ? ` · ${d.nomeConta(m.conta)}`
                      : m.tipo !== "ajuste"
                        ? " · sem mexer em conta"
                        : ""}
                    {m.obs ? ` · ${m.obs}` : ""} <Autoria por={m.por} />
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  {m.valor ? <p className="font-semibold">{brl(m.valor)}</p> : null}
                  {m.tipo === "venda" && (
                    <p
                      className={`text-xs ${lucroDaVenda(m) >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"}`}
                    >
                      lucro {brl(lucroDaVenda(m))}
                    </p>
                  )}
                  {m.tipo !== "venda" && !m.valor && (
                    <p className="text-xs text-muted-foreground">custo {brl(m.custo)}</p>
                  )}
                </div>
                <button
                  className={btnMini}
                  aria-label="Excluir movimento"
                  onClick={() => {
                    if (
                      confirmar(
                        "Excluir este movimento? O estoque e as contas voltam ao que eram antes dele.",
                      )
                    )
                      d.excluir("movsProduto", m);
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {form && <FormProduto inicial={form} fechar={() => setForm(null)} />}
      {entrada !== null && <FormEntrada produtoId={entrada} fechar={() => setEntrada(null)} />}
      {venda !== null && <FormVenda produtoId={venda} fechar={() => setVenda(null)} />}
    </div>
  );
}

function ContaEForma({
  conta,
  setConta,
  forma,
  setForma,
  opcional,
  rotulo,
}: {
  conta: string;
  setConta: (v: string) => void;
  forma: string;
  setForma: (v: string) => void;
  opcional?: boolean;
  rotulo: string;
}) {
  const d = useDados();
  return (
    <div className="grid grid-cols-2 gap-3">
      <Campo rotulo={rotulo}>
        <Selecao
          valor={conta}
          onChange={setConta}
          opcoes={d.contas.map((c) => [c.id, c.nome])}
          vazio={opcional ? "Não mexer em conta (já pago)" : undefined}
        />
      </Campo>
      <Campo rotulo="Forma de pagamento">
        <Selecao valor={forma} onChange={setForma} opcoes={d.formas} vazio="—" />
      </Campo>
    </div>
  );
}

function FormProduto({ inicial, fechar }: { inicial: Partial<Produto>; fechar: () => void }) {
  const d = useDados();
  const atual = inicial.id ? estoqueDe(d.movsProduto, inicial.id) : null;
  const [nome, setNome] = useState(inicial.nome ?? "");
  const [sku, setSku] = useState(inicial.sku ?? "");
  const [preco, setPreco] = useState(valorTexto(inicial.preco));
  const [minimo, setMinimo] = useState(String(inicial.minimo ?? 0));
  const [qtd, setQtd] = useState(atual ? String(atual.qtd) : "");
  const [custo, setCusto] = useState("");
  const [conta, setConta] = useState("");
  const [forma, setForma] = useState("");
  const q = lerQtd(qtd),
    cu = lerValor(custo || "0");

  return (
    <Janela aberta fechar={fechar} titulo={inicial.id ? "Editar produto" : "Novo produto"}>
      <form
        className="space-y-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          const pv = lerValor(preco || "0");
          if (Number.isNaN(pv) || Number.isNaN(q) || q < 0 || Number.isNaN(cu))
            return avisar("erro", "Confira os números");
          const dados = {
            nome: nome.trim(),
            sku: sku.trim() || undefined,
            preco: pv,
            minimo: Number(minimo) || 0,
          };
          if (inicial.id && atual) {
            d.setProdutos((s) => s.map((x) => (x.id === inicial.id ? { ...x, ...dados } : x)));
            const delta = Math.round((q - atual.qtd) * 1000) / 1000;
            if (delta !== 0) {
              const c =
                delta < 0
                  ? -Math.min(atual.custo, Math.round(-delta * atual.medio * 100) / 100)
                  : Math.round(delta * atual.medio * 100) / 100;
              const mov: MovProduto = {
                id: d.novoId(),
                produtoId: inicial.id,
                data: d.hoje,
                tipo: "ajuste",
                qtd: delta,
                custo: c,
                obs: "Contagem de estoque",
                por: d.eu,
              };
              d.setMovsProduto((s) => [mov, ...s]);
            }
          } else {
            const id = d.novoId();
            d.setProdutos((s) => [...s, { id, ...dados, por: d.eu }]);
            if (q > 0) {
              const total = Math.round(q * cu * 100) / 100;
              const mov: MovProduto = {
                id: d.novoId(),
                produtoId: id,
                data: d.hoje,
                tipo: "entrada",
                qtd: q,
                custo: total,
                valor: conta ? total : undefined,
                conta: conta || undefined,
                forma: forma || undefined,
                obs: "Estoque inicial",
                por: d.eu,
              };
              d.setMovsProduto((s) => [mov, ...s]);
            }
          }
          avisar("sucesso", inicial.id ? "Produto atualizado" : "Produto cadastrado");
          fechar();
        }}
      >
        <Campo rotulo="Nome">
          <input required value={nome} onChange={(e) => setNome(e.target.value)} className={inp} />
        </Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo rotulo="Código / SKU">
            <input
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="Opcional"
              className={inp}
            />
          </Campo>
          <Campo rotulo="Preço de venda (R$)">
            <CampoValor valor={preco} onChange={setPreco} />
          </Campo>
          <Campo
            rotulo={inicial.id ? "Estoque atual (contagem)" : "Estoque inicial"}
            dica={inicial.id ? "Mudar aqui registra um ajuste." : undefined}
          >
            <input
              inputMode="decimal"
              value={qtd}
              onChange={(e) => setQtd(e.target.value)}
              placeholder="0"
              className={inp}
            />
          </Campo>
          <Campo rotulo="Avisar com estoque em">
            <input
              type="number"
              min="0"
              value={minimo}
              onChange={(e) => setMinimo(e.target.value)}
              className={inp}
            />
          </Campo>
          {!inicial.id && (
            <Campo rotulo="Custo por unidade (R$)">
              <CampoValor valor={custo} onChange={setCusto} obrigatorio={q > 0} />
            </Campo>
          )}
        </div>
        {!inicial.id && q > 0 && (
          <ContaEForma
            conta={conta}
            setConta={setConta}
            forma={forma}
            setForma={setForma}
            opcional
            rotulo="Pago com a conta"
          />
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

function FormEntrada({ produtoId, fechar }: { produtoId: string; fechar: () => void }) {
  const d = useDados();
  const [prod, setProd] = useState(produtoId || d.produtos[0]?.id || "");
  const [qtd, setQtd] = useState("");
  const [total, setTotal] = useState("");
  const [data, setData] = useState(d.hoje);
  const [conta, setConta] = useState(d.contas[0]?.id ?? "");
  const [forma, setForma] = useState("");
  const q = lerQtd(qtd),
    t = lerValor(total || "0");
  return (
    <Janela
      aberta
      fechar={fechar}
      titulo="Entrada de estoque"
      descricao="Compra ou reposição de produtos."
    >
      <form
        className="space-y-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!(q > 0) || Number.isNaN(t) || t < 0)
            return avisar("erro", "Confira a quantidade e o valor");
          const mov: MovProduto = {
            id: d.novoId(),
            produtoId: prod,
            data,
            tipo: "entrada",
            qtd: q,
            custo: t,
            valor: conta && t ? t : undefined,
            conta: conta || undefined,
            forma: forma || undefined,
            por: d.eu,
          };
          d.setMovsProduto((s) => [mov, ...s]);
          avisar("sucesso", "Entrada registrada");
          fechar();
        }}
      >
        <Campo rotulo="Produto">
          <Selecao valor={prod} onChange={setProd} opcoes={d.produtos.map((p) => [p.id, p.nome])} />
        </Campo>
        <div className="grid grid-cols-3 gap-3">
          <Campo rotulo="Quantidade">
            <input
              required
              inputMode="decimal"
              value={qtd}
              onChange={(e) => setQtd(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo="Valor total pago (R$)">
            <CampoValor valor={total} onChange={setTotal} />
          </Campo>
          <Campo rotulo="Data">
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        {q > 0 && t > 0 && (
          <p className="text-sm text-muted-foreground">
            Custo por unidade: <b className="text-foreground">{brl(t / q)}</b>. O custo do produto
            passa a ser a média.
          </p>
        )}
        <ContaEForma
          conta={conta}
          setConta={setConta}
          forma={forma}
          setForma={setForma}
          opcional
          rotulo="Pago com a conta"
        />
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Registrar</button>
        </div>
      </form>
    </Janela>
  );
}

function FormVenda({ produtoId, fechar }: { produtoId: string; fechar: () => void }) {
  const d = useDados();
  const [prod, setProd] = useState(produtoId || d.produtos[0]?.id || "");
  const p = d.produtos.find((x) => x.id === prod);
  const [qtd, setQtd] = useState("1");
  const [unit, setUnit] = useState(valorTexto(p?.preco));
  const [data, setData] = useState(d.hoje);
  const [cliente, setCliente] = useState("");
  const [conta, setConta] = useState(d.contas[0]?.id ?? "");
  const [forma, setForma] = useState("");
  const q = lerQtd(qtd),
    u = lerValor(unit || "0");
  const est = estoqueDe(d.movsProduto, prod, data);
  const total = Math.round(q * u * 100) / 100;
  const previa =
    q > 0
      ? novaVenda(d.movsProduto, { id: "", produtoId: prod, data, qtd: q, valor: total })
      : null;
  return (
    <Janela aberta fechar={fechar} titulo="Vender">
      <form
        className="space-y-3"
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!(q > 0) || !(u >= 0)) return avisar("erro", "Confira a quantidade e o preço");
          if (q > est.qtd)
            return avisar("erro", "Estoque insuficiente", `Há ${un(est.qtd)} em ${dataBR(data)}.`);
          const mov = novaVenda(d.movsProduto, {
            id: d.novoId(),
            produtoId: prod,
            data,
            qtd: q,
            valor: total,
            conta,
            forma: forma || undefined,
            cliente: cliente.trim() || undefined,
            por: d.eu,
          });
          d.setMovsProduto((s) => [mov, ...s]);
          avisar("sucesso", "Venda registrada", `${brl(total)} em ${d.nomeConta(conta)}.`);
          fechar();
        }}
      >
        <Campo rotulo="Produto">
          <Selecao
            valor={prod}
            onChange={(v) => {
              setProd(v);
              setUnit(valorTexto(d.produtos.find((x) => x.id === v)?.preco));
            }}
            opcoes={d.produtos.map((x) => [
              x.id,
              `${x.nome} (${un(estoqueDe(d.movsProduto, x.id).qtd)})`,
            ])}
          />
        </Campo>
        <div className="grid grid-cols-3 gap-3">
          <Campo rotulo="Quantidade">
            <input
              required
              inputMode="decimal"
              value={qtd}
              onChange={(e) => setQtd(e.target.value)}
              className={inp}
            />
          </Campo>
          <Campo rotulo="Preço por unidade (R$)">
            <CampoValor valor={unit} onChange={setUnit} />
          </Campo>
          <Campo rotulo="Data">
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
          </Campo>
        </div>
        <Campo rotulo="Cliente">
          <input
            value={cliente}
            onChange={(e) => setCliente(e.target.value)}
            placeholder="Opcional"
            className={inp}
          />
        </Campo>
        <ContaEForma
          conta={conta}
          setConta={setConta}
          forma={forma}
          setForma={setForma}
          rotulo="Recebido na conta"
        />
        {previa && (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm">
            Total <b>{brl(total)}</b> · custo {brl(-previa.custo)} · lucro{" "}
            <b
              className={
                lucroDaVenda(previa) >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-600"
              }
            >
              {brl(lucroDaVenda(previa))}
            </b>
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={btn2} onClick={fechar}>
            Cancelar
          </button>
          <button className={btn}>Registrar venda</button>
        </div>
      </form>
    </Janela>
  );
}
