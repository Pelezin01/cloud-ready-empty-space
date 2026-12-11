/**
 * Personal finances of the person served: income and spending (lançamentos), bank accounts and
 * transfers. Everything lives in "painel-*" keys, which cloud-sync shares inside the casa, so the
 * assistant and the person served always see the same numbers.
 */
import { r2, somarMeses } from "@/lib/formatar";

export type Papel = "assistente" | "cliente";
export const NOME_PAPEL: Record<Papel, string> = {
  assistente: "Assistente",
  cliente: "Pessoa atendida",
};

/** Who made a record: shown next to it, so each one knows what the other launched. */
export type Autor = { papel: Papel; nome: string };

/** A receipt, invoice or bill file stored in the casa folder of the "comprovantes" bucket. */
export type Anexo = {
  id: string;
  nome: string;
  caminho: string;
  tipo: string;
  tamanho: number;
  enviadoEm: string;
};

export type TipoLancamento = "receita" | "despesa";
export type Lancamento = {
  id: string;
  tipo: TipoLancamento;
  data: string;
  descricao: string;
  categoria: string;
  valor: number;
  conta?: string | undefined;
  forma?: string | undefined;
  obs?: string | undefined;
  anexos?: Anexo[] | undefined;
  por?: Autor | undefined;
  /** Approval request this expense came from (see aprovacoes.ts). */
  pedidoId?: string | undefined;
  /** Set on records made by the loans, products or exchange tabs: they are edited there, not here. */
  origem?: Origem | undefined;
};
export type Origem = { tipo: "emprestimo" | "produto" | "cambio"; id: string };
export const NOME_ORIGEM: Record<Origem["tipo"], string> = {
  emprestimo: "Empréstimos",
  produto: "Produtos",
  cambio: "Câmbio",
};

export type Conta = { id: string; nome: string; tipo: string; inicial: number };
export type Transf = {
  id: string;
  data: string;
  de: string;
  para: string;
  valor: number;
  obs?: string | undefined;
};
export type Cats = { receitas: string[]; despesas: string[] };

export const LANCAMENTOS_KEY = "painel-lancamentos-v1";
export const CONTAS_KEY = "painel-contas-v1";
export const CATEGORIAS_KEY = "painel-categorias-v1";
export const FORMAS_KEY = "painel-formas-v1";

/** Money moved into or out of investments: it changes the bank balance but is neither spending nor income. */
export const APLICACAO = "Aplicação em investimentos";
export const RESGATE = "Resgate de investimentos";

/** Categories the loans, products and exchange tabs use. */
export const EMPRESTIMO_SAIDA = "Empréstimo concedido";
export const EMPRESTIMO_VOLTA = "Devolução de empréstimo";
export const JUROS_EMPRESTIMO = "Juros de empréstimo";
export const ESTOQUE_COMPRA = "Compra de estoque";
export const ESTOQUE_VOLTA = "Venda de produto (custo)";
export const LUCRO_VENDAS = "Lucro de vendas";
export const PREJUIZO_VENDAS = "Prejuízo em vendas";
export const CAMBIO_RECEBIDO = "Câmbio (valor recebido)";
export const CAMBIO_REPASSE = "Câmbio (repasse)";
export const LUCRO_CAMBIO = "Lucro de câmbio";
export const PREJUIZO_CAMBIO = "Prejuízo de câmbio";
/**
 * Money that only changes form (cash into a loan, into stock, or passing through an exchange
 * deal): it moves balances but is neither income nor spending. Only interest and the margins count.
 */
export const SO_MOVIMENTO = new Set([
  EMPRESTIMO_SAIDA,
  EMPRESTIMO_VOLTA,
  ESTOQUE_COMPRA,
  ESTOQUE_VOLTA,
  CAMBIO_RECEBIDO,
  CAMBIO_REPASSE,
]);
export const foraDoResultado = (l: Pick<Lancamento, "categoria">) =>
  l.categoria === APLICACAO || l.categoria === RESGATE || SO_MOVIMENTO.has(l.categoria);

export const TIPOS_CONTA = [
  "Conta corrente",
  "Poupança",
  "Conta digital",
  "Carteira (dinheiro)",
  "Corretora",
  "Outro",
];
export const FORMAS_PADRAO = [
  "Pix",
  "Cartão de crédito",
  "Cartão de débito",
  "Boleto",
  "Dinheiro",
  "Transferência",
  "Débito automático",
];
export const CATS_PADRAO: Cats = {
  receitas: [
    "Salário",
    "Pró-labore",
    "Aluguel recebido",
    "Dividendos e rendimentos",
    "Reembolso",
    "Presente recebido",
    "Outras receitas",
    RESGATE,
  ],
  despesas: [
    "Moradia",
    "Contas da casa",
    "Mercado",
    "Alimentação fora",
    "Transporte",
    "Saúde",
    "Educação",
    "Lazer",
    "Viagens",
    "Vestuário",
    "Funcionários da casa",
    "Pets",
    "Impostos e taxas",
    "Seguros",
    "Assinaturas",
    "Presentes e doações",
    "Cuidados pessoais",
    "Outras despesas",
    APLICACAO,
  ],
};
/** Categories the app relies on; they cannot be removed. */
export const CATS_FIXAS = [APLICACAO, RESGATE];

const lista = <T>(raw: string | null, ok: (x: T) => boolean): T[] => {
  try {
    const d: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(d) ? (d as T[]).filter((x) => x && ok(x)) : [];
  } catch {
    return [];
  }
};

export const carregarLancamentos = (raw: string | null) =>
  lista<Lancamento>(
    raw,
    (x) =>
      typeof x.id === "string" &&
      (x.tipo === "receita" || x.tipo === "despesa") &&
      typeof x.data === "string",
  ).map((x) => ({
    ...x,
    valor: Number(x.valor) || 0,
    categoria: x.categoria || (x.tipo === "receita" ? "Outras receitas" : "Outras despesas"),
  }));

export function carregarContas(raw: string | null): { contas: Conta[]; transf: Transf[] } {
  try {
    const d = JSON.parse(raw ?? "null") as { contas?: Conta[]; transf?: Transf[] } | null;
    const contas = Array.isArray(d?.contas)
      ? d.contas
          .filter((c) => c && typeof c.id === "string")
          .map((c) => ({ ...c, inicial: Number(c.inicial) || 0 }))
      : [];
    return {
      contas: contas.length
        ? contas
        : [{ id: "principal", nome: "Conta principal", tipo: "Conta corrente", inicial: 0 }],
      transf: Array.isArray(d?.transf) ? d.transf : [],
    };
  } catch {
    return {
      contas: [{ id: "principal", nome: "Conta principal", tipo: "Conta corrente", inicial: 0 }],
      transf: [],
    };
  }
}

export function carregarCategorias(raw: string | null): Cats {
  try {
    const d = JSON.parse(raw ?? "null") as Cats | null;
    if (!d || !Array.isArray(d.receitas) || !Array.isArray(d.despesas)) return CATS_PADRAO;
    const com = (l: string[], fixa: string) => (l.includes(fixa) ? l : [...l, fixa]);
    return { receitas: com(d.receitas, RESGATE), despesas: com(d.despesas, APLICACAO) };
  } catch {
    return CATS_PADRAO;
  }
}

export const carregarFormas = (raw: string | null) => {
  const l = lista<string>(raw, (x) => typeof x === "string");
  return l.length ? l : FORMAS_PADRAO;
};

/* ---------- balances ---------- */
export type SaldoConta = {
  id: string;
  nome: string;
  tipo: string;
  inicial: number;
  entrou: number;
  saiu: number;
  saldo: number;
};

/** Balance of every account up to a date (inclusive; all time when omitted). */
export function saldosDasContas(
  contas: Conta[],
  lancs: Lancamento[],
  transf: Transf[],
  ate?: string,
): SaldoConta[] {
  const dentro = (d: string) => !ate || d <= ate;
  return contas.map((c) => {
    let entrou = 0,
      saiu = 0;
    for (const l of lancs)
      if (l.conta === c.id && dentro(l.data)) {
        if (l.tipo === "receita") entrou += l.valor;
        else saiu += l.valor;
      }
    for (const t of transf)
      if (dentro(t.data)) {
        if (t.para === c.id) entrou += t.valor;
        if (t.de === c.id) saiu += t.valor;
      }
    return {
      id: c.id,
      nome: c.nome,
      tipo: c.tipo,
      inicial: c.inicial,
      entrou: r2(entrou),
      saiu: r2(saiu),
      saldo: r2(c.inicial + entrou - saiu),
    };
  });
}
export const somaSaldos = (s: SaldoConta[]) => r2(s.reduce((t, x) => t + x.saldo, 0));

/* ---------- month summaries ---------- */
export type ResumoPeriodo = {
  receitas: number;
  despesas: number;
  saldo: number;
  porCategoria: { categoria: string; valor: number }[];
  receitasPorCategoria: { categoria: string; valor: number }[];
  aplicado: number;
  resgatado: number;
};

/** Income and spending between two dates; investment moves are reported apart and never count as either. */
export function resumir(lancs: Lancamento[], inicio: string, fim: string): ResumoPeriodo {
  let receitas = 0,
    despesas = 0,
    aplicado = 0,
    resgatado = 0;
  const cat = new Map<string, number>(),
    catR = new Map<string, number>();
  for (const l of lancs) {
    if (l.data < inicio || l.data > fim) continue;
    if (l.categoria === APLICACAO) {
      aplicado += l.valor;
      continue;
    }
    if (l.categoria === RESGATE) {
      resgatado += l.valor;
      continue;
    }
    if (SO_MOVIMENTO.has(l.categoria)) continue;
    if (l.tipo === "receita") {
      receitas += l.valor;
      catR.set(l.categoria, (catR.get(l.categoria) ?? 0) + l.valor);
    } else {
      despesas += l.valor;
      cat.set(l.categoria, (cat.get(l.categoria) ?? 0) + l.valor);
    }
  }
  const ordenar = (m: Map<string, number>) =>
    [...m]
      .map(([categoria, valor]) => ({ categoria, valor: r2(valor) }))
      .sort((a, b) => b.valor - a.valor);
  return {
    receitas: r2(receitas),
    despesas: r2(despesas),
    saldo: r2(receitas - despesas),
    porCategoria: ordenar(cat),
    receitasPorCategoria: ordenar(catR),
    aplicado: r2(aplicado),
    resgatado: r2(resgatado),
  };
}

export const inicioDoMes = (ym: string) => `${ym}-01`;
export const fimDoMes = (ym: string) => `${ym}-31`; // string compare: every real day of the month is <= "-31"
export const resumoDoMes = (lancs: Lancamento[], ym: string) =>
  resumir(lancs, inicioDoMes(ym), fimDoMes(ym));

/** Income and spending for the last `n` months ending at `ym` (oldest first). */
export function ultimosMeses(lancs: Lancamento[], ym: string, n: number) {
  return Array.from({ length: n }, (_, i) => somarMeses(ym, i - n + 1)).map((m) => {
    const r = resumoDoMes(lancs, m);
    return { mes: m, receitas: r.receitas, despesas: r.despesas, saldo: r.saldo };
  });
}

/** Change between two values as a fraction (null when there is nothing to compare with). */
export const variacao = (atual: number, anterior: number) =>
  anterior ? (atual - anterior) / Math.abs(anterior) : null;
