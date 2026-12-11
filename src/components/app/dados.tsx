/**
 * All casa lists in one place (each a synced "painel-*" key), plus the actions every tab uses.
 * Deleting always goes through the trash, and every new record carries who made it.
 */
import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { usePersistente } from "@/hooks/usePersistente";
import { hojeLocal, uid } from "@/lib/formatar";
import { autorDe, useSessao } from "@/lib/casa";
import {
  CATEGORIAS_KEY,
  CATS_PADRAO,
  CONTAS_KEY,
  FORMAS_KEY,
  FORMAS_PADRAO,
  LANCAMENTOS_KEY,
  carregarCategorias,
  carregarContas,
  carregarFormas,
  carregarLancamentos,
  saldosDasContas,
  type Autor,
  type Cats,
  type Conta,
  type Lancamento,
  type Transf,
} from "@/lib/financas";
import {
  carregarPagar,
  carregarRecorrentes,
  gerarRecorrentes,
  PAGAR_KEY,
  RECORRENTES_KEY,
  type ContaPagar,
  type Recorrente,
} from "@/lib/contas-pagar";
import { carregarPedidos, PEDIDOS_KEY, type Pedido } from "@/lib/aprovacoes";
import {
  BENS_KEY,
  carregarBens,
  carregarDividas,
  DIVIDAS_KEY,
  type Bem,
  type Divida,
} from "@/lib/patrimonio";
import {
  carregarLixeira,
  limparVencidos,
  LIXEIRA_KEY,
  paraLixeira,
  type AreaLixeira,
  type ItemLixeira,
} from "@/lib/lixeira";
import { avisar } from "@/lib/avisar";
import {
  aReceberEm,
  carregarEmprestimos,
  EMPRESTIMOS_KEY,
  lancamentosDeEmprestimos,
  type Emprestimo,
} from "@/lib/emprestimos";
import {
  carregarMovsProduto,
  carregarProdutos,
  lancamentosDeProdutos,
  MOVS_PRODUTO_KEY,
  PRODUTOS_KEY,
  valorEstoqueEm,
  type MovProduto,
  type Produto,
} from "@/lib/produtos";
import { CAMBIO_KEY, carregarCambios, lancamentosDeCambio, type Cambio } from "@/lib/cambio";
import type { Extras } from "@/lib/patrimonio";

type Set<T> = (f: T | ((v: T) => T)) => void;
type Dados = {
  pronto: boolean;
  hoje: string;
  eu: Autor;
  /** Every account record: the ones launched by hand plus those made by loans, products and exchange. */
  lancs: Lancamento[];
  /** Changes only the records launched by hand. */
  setLancs: Set<Lancamento[]>;
  contas: Conta[];
  transf: Transf[];
  setContas: Set<{ contas: Conta[]; transf: Transf[] }>;
  cats: Cats;
  setCats: Set<Cats>;
  formas: string[];
  setFormas: Set<string[]>;
  pagar: ContaPagar[];
  setPagar: Set<ContaPagar[]>;
  recs: Recorrente[];
  setRecs: Set<Recorrente[]>;
  pedidos: Pedido[];
  setPedidos: Set<Pedido[]>;
  bens: Bem[];
  setBens: Set<Bem[]>;
  dividas: Divida[];
  setDividas: Set<Divida[]>;
  lixo: ItemLixeira[];
  setLixo: Set<ItemLixeira[]>;
  emprestimos: Emprestimo[];
  setEmprestimos: Set<Emprestimo[]>;
  produtos: Produto[];
  setProdutos: Set<Produto[]>;
  movsProduto: MovProduto[];
  setMovsProduto: Set<MovProduto[]>;
  cambios: Cambio[];
  setCambios: Set<Cambio[]>;
  /** Loans still owed and stock value on a date, for the net worth. */
  extrasEm: (data: string) => Extras;
  nomeConta: (id: string | undefined) => string;
  saldoContasEm: (data?: string) => number;
  excluir: (area: AreaLixeira, item: { id: string }) => void;
  restaurar: (i: ItemLixeira) => void;
  novoId: () => string;
};

const Ctx = createContext<Dados | null>(null);
export function useDados() {
  const d = useContext(Ctx);
  if (!d) throw new Error("useDados fora do provedor");
  return d;
}

export function DadosProvider({ children }: { children: ReactNode }) {
  const { sessao } = useSessao();
  const eu = useMemo(() => autorDe(sessao.eu), [sessao.eu]);
  const hoje = hojeLocal();
  const [lancs, setLancs, p1] = usePersistente(
    LANCAMENTOS_KEY,
    carregarLancamentos,
    [] as Lancamento[],
  );
  const [cb, setContas, p2] = usePersistente(CONTAS_KEY, carregarContas, {
    contas: [] as Conta[],
    transf: [] as Transf[],
  });
  const [cats, setCats, p3] = usePersistente(CATEGORIAS_KEY, carregarCategorias, CATS_PADRAO);
  const [formas, setFormas, p4] = usePersistente(FORMAS_KEY, carregarFormas, FORMAS_PADRAO);
  const [pagar, setPagar, p5] = usePersistente(PAGAR_KEY, carregarPagar, [] as ContaPagar[]);
  const [recs, setRecs, p6] = usePersistente(
    RECORRENTES_KEY,
    carregarRecorrentes,
    [] as Recorrente[],
  );
  const [pedidos, setPedidos, p7] = usePersistente(PEDIDOS_KEY, carregarPedidos, [] as Pedido[]);
  const [bens, setBens, p8] = usePersistente(BENS_KEY, carregarBens, [] as Bem[]);
  const [dividas, setDividas, p9] = usePersistente(DIVIDAS_KEY, carregarDividas, [] as Divida[]);
  const [lixo, setLixo, p10] = usePersistente(LIXEIRA_KEY, carregarLixeira, [] as ItemLixeira[]);
  const [emprestimos, setEmprestimos, p11] = usePersistente(
    EMPRESTIMOS_KEY,
    carregarEmprestimos,
    [] as Emprestimo[],
  );
  const [produtos, setProdutos, p12] = usePersistente(
    PRODUTOS_KEY,
    carregarProdutos,
    [] as Produto[],
  );
  const [movsProduto, setMovsProduto, p13] = usePersistente(
    MOVS_PRODUTO_KEY,
    carregarMovsProduto,
    [] as MovProduto[],
  );
  const [cambios, setCambios, p14] = usePersistente(CAMBIO_KEY, carregarCambios, [] as Cambio[]);
  const pronto =
    p1 && p2 && p3 && p4 && p5 && p6 && p7 && p8 && p9 && p10 && p11 && p12 && p13 && p14;
  const todos = useMemo(
    () =>
      [
        ...lancs,
        ...lancamentosDeEmprestimos(emprestimos),
        ...lancamentosDeProdutos(produtos, movsProduto),
        ...lancamentosDeCambio(cambios),
      ].sort((a, b) => b.data.localeCompare(a.data)),
    [lancs, emprestimos, produtos, movsProduto, cambios],
  );

  // Recurring bills create this month's bill on their own; the trash forgets what is older than 30 days.
  const mes = hoje.slice(0, 7);
  useEffect(() => {
    if (!pronto) return;
    const g = gerarRecorrentes(recs, pagar, mes, uid);
    if (g) {
      setRecs(g.recs);
      setPagar(g.pagar);
    }
  }, [pronto, recs, pagar, mes, setRecs, setPagar]);
  useEffect(() => {
    if (pronto) setLixo((l) => limparVencidos(l, new Date().toISOString()));
  }, [pronto, setLixo]);

  const valor = useMemo<Dados>(() => {
    const listas: Record<AreaLixeira, [unknown[], (f: (v: never[]) => unknown[]) => void]> = {
      lancamentos: [lancs, setLancs as never],
      pagar: [pagar, setPagar as never],
      recorrentes: [recs, setRecs as never],
      pedidos: [pedidos, setPedidos as never],
      bens: [bens, setBens as never],
      dividas: [dividas, setDividas as never],
      contas: [
        cb.contas,
        (f) => setContas((c) => ({ ...c, contas: f(c.contas as never[]) as Conta[] })),
      ],
      transf: [
        cb.transf,
        (f) => setContas((c) => ({ ...c, transf: f(c.transf as never[]) as Transf[] })),
      ],
      emprestimos: [emprestimos, setEmprestimos as never],
      produtos: [produtos, setProdutos as never],
      movsProduto: [movsProduto, setMovsProduto as never],
      cambios: [cambios, setCambios as never],
    };
    return {
      pronto,
      hoje,
      eu,
      lancs: todos,
      setLancs,
      contas: cb.contas,
      transf: cb.transf,
      setContas,
      cats,
      setCats,
      formas,
      setFormas,
      pagar,
      setPagar,
      recs,
      setRecs,
      pedidos,
      setPedidos,
      bens,
      setBens,
      dividas,
      setDividas,
      lixo,
      setLixo,
      emprestimos,
      setEmprestimos,
      produtos,
      setProdutos,
      movsProduto,
      setMovsProduto,
      cambios,
      setCambios,
      extrasEm: (data) => ({
        aReceber: aReceberEm(emprestimos, data),
        estoque: valorEstoqueEm(produtos, movsProduto, data),
      }),
      nomeConta: (id) => cb.contas.find((c) => c.id === id)?.nome ?? "—",
      saldoContasEm: (data) =>
        saldosDasContas(cb.contas, todos, cb.transf, data).reduce((t, s) => t + s.saldo, 0),
      novoId: uid,
      excluir: (area, item) => {
        const [, set] = listas[area];
        set((l) => (l as { id: string }[]).filter((x) => x.id !== item.id));
        setLixo((l) => paraLixeira(l, area, item, new Date().toISOString(), eu));
        // A paid bill whose expense was deleted opens again, so nothing is paid twice by mistake.
        if (area === "lancamentos")
          setPagar((ps) =>
            ps.map((p) =>
              p.despesaId === item.id
                ? { ...p, pagoEm: undefined, despesaId: undefined, despesaExcluida: item.id }
                : p,
            ),
          );
        avisar("info", "Foi para a lixeira", "Dá para restaurar por 30 dias em Configurações.");
      },
      restaurar: (i) => {
        const [lista, set] = listas[i.area];
        if ((lista as { id: string }[]).some((x) => x.id === i.item.id)) {
          avisar("erro", "Já existe um item com este código");
          return;
        }
        set((l) => [i.item as never, ...l]);
        if (i.area === "lancamentos")
          setPagar((ps) =>
            ps.map((p) =>
              p.despesaExcluida === i.item.id
                ? {
                    ...p,
                    pagoEm: String(i.item["data"]),
                    despesaId: i.item.id,
                    despesaExcluida: undefined,
                  }
                : p,
            ),
          );
        setLixo((l) => l.filter((x) => x.id !== i.id));
        avisar("sucesso", "Restaurado");
      },
    };
  }, [
    pronto,
    hoje,
    eu,
    lancs,
    setLancs,
    cb,
    setContas,
    cats,
    setCats,
    formas,
    setFormas,
    pagar,
    setPagar,
    recs,
    setRecs,
    pedidos,
    setPedidos,
    bens,
    setBens,
    dividas,
    setDividas,
    lixo,
    setLixo,
    todos,
    emprestimos,
    setEmprestimos,
    produtos,
    setProdutos,
    movsProduto,
    setMovsProduto,
    cambios,
    setCambios,
  ]);

  if (!pronto) return <div className="p-8 text-center text-muted-foreground">Carregando…</div>;
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}
