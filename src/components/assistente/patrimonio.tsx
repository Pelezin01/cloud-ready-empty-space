import { useState } from "react";
import {
  Car,
  CreditCard,
  Gem,
  Home,
  Landmark,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { btn, btn2, inp, ListaAnexos, CampoAnexos } from "@/components/assistente/ui";
import { brl, hojeLocal, pct, uid } from "@/lib/formatar";
import {
  CATEGORIAS_BEM,
  NOME_TIPO_BEM,
  NOME_TIPO_DIVIDA,
  rendimento,
  saldoDaDivida,
  ultimaAtualizacao,
  valorDoBem,
  type Bem,
  type Divida,
  type TipoBem,
  type TipoDivida,
} from "@/lib/patrimonio";
import type { Anexo } from "@/lib/papel";
import { avisar } from "@/lib/avisar";

const ICONE: Record<TipoBem, React.ReactNode> = {
  investimento: <TrendingUp size={15} />,
  imovel: <Home size={15} />,
  veiculo: <Car size={15} />,
  outro: <Gem size={15} />,
};
const dataBR = (d?: string) => (d ? d.split("-").reverse().join("/") : "—");
const lerValor = (s: string) => {
  const t = s.trim().replace(/[R$\s]/g, "");
  const milhar = /^-?\d{1,3}(\.\d{3})+$/.test(t);
  const n = Number(t.includes(",") || milhar ? t.replace(/\./g, "").replace(",", ".") : t);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};
const txt = (n?: number) => (n ? String(n).replace(".", ",") : "");

function Janela({
  titulo,
  fechar,
  children,
}: {
  titulo: string;
  fechar: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog
      open
      onOpenChange={(v) => {
        if (!v) fechar();
      }}
    >
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
function Kpi({
  label,
  valor,
  sub,
  tom = "",
}: {
  label: string;
  valor: string;
  sub?: string;
  tom?: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={`mt-1 font-display text-2xl font-bold ${tom}`}>{valor}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/**
 * Net worth: what is in the accounts, plus what other tabs already know (stock at cost, money
 * still to receive from clients and loans), plus assets registered here, minus debts.
 */
export function PatrimonioTab({
  bens,
  setBens,
  dividas,
  setDividas,
  saldoContas,
  estoque,
  aReceber,
  alavancagem = 0,
}: {
  bens: Bem[];
  setBens: (f: (b: Bem[]) => Bem[]) => void;
  dividas: Divida[];
  setDividas: (f: (d: Divida[]) => Divida[]) => void;
  saldoContas: number;
  estoque: number;
  aReceber: number;
  /** Still owed on money the business borrowed (Alavancagem tab). */
  alavancagem?: number;
}) {
  const hoje = hojeLocal();
  const [bem, setBem] = useState<Partial<Bem> | null>(null);
  const [div, setDiv] = useState<Partial<Divida> | null>(null);
  const [atualizar, setAtualizar] = useState<
    { tipo: "bem"; x: Bem } | { tipo: "divida"; x: Divida } | null
  >(null);
  const ativos = bens.filter((b) => !b.vendidoEm);
  const totalBens = ativos.reduce((s, b) => s + valorDoBem(b, hoje), 0);
  const abertas = dividas.filter((d) => !d.quitadaEm);
  const totalDividas = abertas.reduce((s, d) => s + saldoDaDivida(d, hoje), 0) + alavancagem;
  const liquido = saldoContas + estoque + aReceber + totalBens - totalDividas;

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi
          label="Patrimônio líquido"
          valor={brl(liquido)}
          tom={liquido >= 0 ? "text-primary" : "text-destructive"}
          sub="Tudo o que tem menos o que deve"
        />
        <Kpi
          label="Contas, estoque e a receber"
          valor={brl(saldoContas + estoque + aReceber)}
          sub={`Contas ${brl(saldoContas)} · Estoque ${brl(estoque)} · A receber ${brl(aReceber)}`}
        />
        <Kpi
          label="Bens e investimentos"
          valor={brl(totalBens)}
          sub={`${ativos.length} cadastrado(s)`}
        />
        <Kpi
          label="Dívidas"
          valor={brl(totalDividas)}
          tom={totalDividas ? "text-destructive" : ""}
          sub={`${abertas.length} em aberto${alavancagem ? ` · Alavancagem ${brl(alavancagem)}` : ""}`}
        />
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">Bens e investimentos</h2>
          <button className={btn} onClick={() => setBem({ tipo: "investimento" })}>
            <Plus size={15} />
            Adicionar
          </button>
        </div>
        {!ativos.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Cadastre aplicações, imóveis, veículos e outros bens. Atualize o valor de tempos em
            tempos.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {ativos.map((b) => {
              const r = rendimento(b, hoje);
              return (
                <li key={b.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="text-muted-foreground">{ICONE[b.tipo]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{b.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      {b.categoria}
                      {b.instituicao ? ` · ${b.instituicao}` : ""}
                      {b.rendaMensal ? ` · rende ${brl(b.rendaMensal)}/mês` : ""} · atualizado em{" "}
                      {dataBR(ultimaAtualizacao(b))}
                    </p>
                    <ListaAnexos anexos={b.anexos} />
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{brl(r.atual)}</p>
                    {r.pct !== null && (
                      <p
                        className={`text-xs ${r.ganho >= 0 ? "text-primary" : "text-destructive"}`}
                      >
                        {r.ganho >= 0 ? "+" : ""}
                        {pct(r.pct)} desde a compra
                      </p>
                    )}
                  </div>
                  <div className="flex">
                    <button
                      className="rounded p-1.5 hover:bg-muted"
                      aria-label="Atualizar valor"
                      title="Atualizar valor"
                      onClick={() => setAtualizar({ tipo: "bem", x: b })}
                    >
                      <RefreshCw size={14} />
                    </button>
                    <button
                      className="rounded p-1.5 hover:bg-muted"
                      aria-label="Editar"
                      onClick={() => setBem(b)}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      className="rounded p-1.5 hover:bg-muted hover:text-destructive"
                      aria-label="Excluir"
                      onClick={() => {
                        if (confirm(`Excluir "${b.nome}"?`))
                          setBens((s) => s.filter((x) => x.id !== b.id));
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
      </section>

      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-semibold">Dívidas e financiamentos</h2>
          <button className={btn2} onClick={() => setDiv({ tipo: "financiamento" })}>
            <Plus size={15} />
            Adicionar
          </button>
        </div>
        {!abertas.length ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhuma dívida cadastrada.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {abertas.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <CreditCard size={15} className="text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{d.nome}</p>
                  <p className="text-xs text-muted-foreground">
                    {NOME_TIPO_DIVIDA[d.tipo]}
                    {d.credor ? ` · ${d.credor}` : ""}
                    {d.parcela ? ` · parcela ${brl(d.parcela)}` : ""}
                    {d.parcelasRestantes ? ` · faltam ${d.parcelasRestantes}` : ""}
                  </p>
                </div>
                <p className="text-sm font-semibold text-destructive">
                  {brl(saldoDaDivida(d, hoje))}
                </p>
                <div className="flex">
                  <button
                    className="rounded p-1.5 hover:bg-muted"
                    aria-label="Atualizar saldo"
                    title="Atualizar saldo devedor"
                    onClick={() => setAtualizar({ tipo: "divida", x: d })}
                  >
                    <RefreshCw size={14} />
                  </button>
                  <button
                    className="rounded p-1.5 hover:bg-muted"
                    aria-label="Editar"
                    onClick={() => setDiv(d)}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    className="rounded p-1.5 text-xs font-medium hover:bg-muted"
                    onClick={() => {
                      if (confirm(`Dar "${d.nome}" como quitada?`))
                        setDividas((s) =>
                          s.map((x) => (x.id === d.id ? { ...x, quitadaEm: hoje } : x)),
                        );
                    }}
                  >
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Landmark size={13} />O estoque entra pelo custo; o “a receber” soma fiado em aberto e
        empréstimos concedidos ainda não pagos.
      </p>

      {bem && (
        <FormBem
          inicial={bem}
          fechar={() => setBem(null)}
          onOk={(b) => {
            setBens((s) =>
              s.some((x) => x.id === b.id) ? s.map((x) => (x.id === b.id ? b : x)) : [...s, b],
            );
            setBem(null);
            avisar("sucesso", "Salvo");
          }}
        />
      )}
      {div && (
        <FormDivida
          inicial={div}
          bens={ativos}
          fechar={() => setDiv(null)}
          onOk={(d) => {
            setDividas((s) =>
              s.some((x) => x.id === d.id) ? s.map((x) => (x.id === d.id ? d : x)) : [...s, d],
            );
            setDiv(null);
            avisar("sucesso", "Salvo");
          }}
        />
      )}
      {atualizar && (
        <Atualizar
          titulo={
            atualizar.tipo === "bem"
              ? `Valor de hoje · ${atualizar.x.nome}`
              : `Saldo devedor · ${atualizar.x.nome}`
          }
          atual={
            atualizar.tipo === "bem"
              ? valorDoBem(atualizar.x, hoje)
              : saldoDaDivida(atualizar.x, hoje)
          }
          fechar={() => setAtualizar(null)}
          onOk={(data, valor) => {
            const a = { id: uid(), data, valor };
            if (atualizar.tipo === "bem")
              setBens((s) =>
                s.map((x) =>
                  x.id === atualizar.x.id ? { ...x, avaliacoes: [...x.avaliacoes, a] } : x,
                ),
              );
            else
              setDividas((s) =>
                s.map((x) => (x.id === atualizar.x.id ? { ...x, saldos: [...x.saldos, a] } : x)),
              );
            setAtualizar(null);
            avisar("sucesso", "Valor atualizado");
          }}
        />
      )}
    </div>
  );
}

function Atualizar({
  titulo,
  atual,
  fechar,
  onOk,
}: {
  titulo: string;
  atual: number;
  fechar: () => void;
  onOk: (data: string, valor: number) => void;
}) {
  const [valor, setValor] = useState(txt(atual));
  const [data, setData] = useState(hojeLocal());
  return (
    <Janela titulo={titulo} fechar={fechar}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const v = lerValor(valor);
          if (!(v >= 0)) return avisar("erro", "Valor inválido");
          onOk(data, v);
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            Valor (R$)
            <input
              required
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              className={inp}
            />
          </label>
          <label className="block text-sm">
            Data
            <input
              type="date"
              required
              value={data}
              onChange={(e) => setData(e.target.value)}
              className={inp}
            />
          </label>
        </div>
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

function FormBem({
  inicial,
  fechar,
  onOk,
}: {
  inicial: Partial<Bem>;
  fechar: () => void;
  onOk: (b: Bem) => void;
}) {
  const [tipo, setTipo] = useState<TipoBem>(inicial.tipo ?? "investimento");
  const [nome, setNome] = useState(inicial.nome ?? "");
  const [categoria, setCategoria] = useState(inicial.categoria ?? CATEGORIAS_BEM[tipo][0]!);
  const [instituicao, setInstituicao] = useState(inicial.instituicao ?? "");
  const [aquisicao, setAquisicao] = useState(inicial.aquisicao ?? hojeLocal());
  const [valorInicial, setValorInicial] = useState(txt(inicial.valorInicial));
  const [renda, setRenda] = useState(txt(inicial.rendaMensal));
  const [vendidoEm, setVendidoEm] = useState(inicial.vendidoEm ?? "");
  const [anexos, setAnexos] = useState<Anexo[]>(inicial.anexos ?? []);
  return (
    <Janela titulo={inicial.id ? "Editar bem" : "Novo bem ou investimento"} fechar={fechar}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const v = lerValor(valorInicial || "0"),
            r = lerValor(renda || "0");
          if (!(v >= 0)) return avisar("erro", "Valor inválido");
          onOk({
            id: inicial.id ?? uid(),
            tipo,
            nome: nome.trim(),
            categoria,
            instituicao: instituicao.trim() || undefined,
            aquisicao: aquisicao || undefined,
            valorInicial: v,
            avaliacoes: inicial.avaliacoes ?? [],
            rendaMensal: r || undefined,
            vendidoEm: vendidoEm || undefined,
            anexos: anexos.length ? anexos : undefined,
            obs: inicial.obs,
          });
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            Tipo
            <select
              value={tipo}
              onChange={(e) => {
                const t = e.target.value as TipoBem;
                setTipo(t);
                setCategoria(CATEGORIAS_BEM[t][0]!);
              }}
              className={inp}
            >
              {(Object.keys(NOME_TIPO_BEM) as TipoBem[]).map((t) => (
                <option key={t} value={t}>
                  {NOME_TIPO_BEM[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Categoria
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className={inp}
            >
              {CATEGORIAS_BEM[tipo].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        </div>
        <label className="block text-sm">
          Nome
          <input
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: CDB Banco X, Apartamento Centro"
            className={inp}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            {tipo === "investimento" ? "Valor aplicado (R$)" : "Valor pago (R$)"}
            <input
              inputMode="decimal"
              value={valorInicial}
              onChange={(e) => setValorInicial(e.target.value)}
              className={inp}
            />
          </label>
          <label className="block text-sm">
            Desde
            <input
              type="date"
              value={aquisicao}
              onChange={(e) => setAquisicao(e.target.value)}
              className={inp}
            />
          </label>
          <label className="block text-sm">
            Banco, corretora ou endereço
            <input
              value={instituicao}
              onChange={(e) => setInstituicao(e.target.value)}
              className={inp}
            />
          </label>
          <label className="block text-sm">
            Renda por mês (R$)
            <input
              inputMode="decimal"
              value={renda}
              onChange={(e) => setRenda(e.target.value)}
              placeholder="Aluguel, juros…"
              className={inp}
            />
          </label>
        </div>
        {inicial.id && (
          <label className="block text-sm">
            Vendido ou resgatado em
            <input
              type="date"
              value={vendidoEm}
              onChange={(e) => setVendidoEm(e.target.value)}
              className={inp}
            />
          </label>
        )}
        <CampoAnexos anexos={anexos} onChange={setAnexos} />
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

function FormDivida({
  inicial,
  bens,
  fechar,
  onOk,
}: {
  inicial: Partial<Divida>;
  bens: Bem[];
  fechar: () => void;
  onOk: (d: Divida) => void;
}) {
  const [tipo, setTipo] = useState<TipoDivida>(inicial.tipo ?? "financiamento");
  const [nome, setNome] = useState(inicial.nome ?? "");
  const [credor, setCredor] = useState(inicial.credor ?? "");
  const [saldo, setSaldo] = useState(inicial.saldos?.length ? "" : "");
  const [parcela, setParcela] = useState(txt(inicial.parcela));
  const [restantes, setRestantes] = useState(
    inicial.parcelasRestantes ? String(inicial.parcelasRestantes) : "",
  );
  const [bemId, setBemId] = useState(inicial.bemId ?? "");
  return (
    <Janela titulo={inicial.id ? "Editar dívida" : "Nova dívida"} fechar={fechar}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          const s = lerValor(saldo || "0"),
            p = lerValor(parcela || "0");
          if (!inicial.id && !(s > 0)) return avisar("erro", "Informe quanto falta pagar");
          const saldos = inicial.saldos ?? [];
          onOk({
            id: inicial.id ?? uid(),
            tipo,
            nome: nome.trim(),
            credor: credor.trim() || undefined,
            saldos: s > 0 ? [...saldos, { id: uid(), data: hojeLocal(), valor: s }] : saldos,
            parcela: p || undefined,
            parcelasRestantes: Number(restantes) || undefined,
            bemId: bemId || undefined,
            quitadaEm: inicial.quitadaEm,
            obs: inicial.obs,
          });
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm">
            Tipo
            <select
              value={tipo}
              onChange={(e) => setTipo(e.target.value as TipoDivida)}
              className={inp}
            >
              {(Object.keys(NOME_TIPO_DIVIDA) as TipoDivida[]).map((t) => (
                <option key={t} value={t}>
                  {NOME_TIPO_DIVIDA[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            Credor
            <input
              value={credor}
              onChange={(e) => setCredor(e.target.value)}
              placeholder="Banco, pessoa…"
              className={inp}
            />
          </label>
        </div>
        <label className="block text-sm">
          Nome
          <input
            required
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Ex.: Financiamento do carro"
            className={inp}
          />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="block text-sm">
            {inicial.id ? "Novo saldo (R$)" : "Falta pagar (R$)"}
            <input
              inputMode="decimal"
              value={saldo}
              onChange={(e) => setSaldo(e.target.value)}
              placeholder={inicial.id ? "Deixe vazio" : ""}
              className={inp}
            />
          </label>
          <label className="block text-sm">
            Parcela (R$)
            <input
              inputMode="decimal"
              value={parcela}
              onChange={(e) => setParcela(e.target.value)}
              className={inp}
            />
          </label>
          <label className="block text-sm">
            Parcelas restantes
            <input
              type="number"
              min="0"
              value={restantes}
              onChange={(e) => setRestantes(e.target.value)}
              className={inp}
            />
          </label>
        </div>
        {bens.length > 0 && (
          <label className="block text-sm">
            Financia o bem
            <select value={bemId} onChange={(e) => setBemId(e.target.value)} className={inp}>
              <option value="">—</option>
              {bens.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.nome}
                </option>
              ))}
            </select>
          </label>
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
