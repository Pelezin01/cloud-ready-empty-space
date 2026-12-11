import { describe, expect, it } from "vitest";
import {
  aReceberEm,
  calcularEmprestimo,
  dividirPagamento,
  lancamentosDeEmprestimos,
  type Emprestimo,
} from "@/lib/emprestimos";
import {
  estoqueDe,
  lancamentosDeProdutos,
  lucroDaVenda,
  novaVenda,
  valorEstoqueEm,
  type MovProduto,
  type Produto,
} from "@/lib/produtos";
import { lancamentosDeCambio, resultadoCambio, type Cambio } from "@/lib/cambio";
import { resumir, saldosDasContas, type Conta } from "@/lib/financas";
import { patrimonioEm } from "@/lib/patrimonio";

const conta: Conta = { id: "c", nome: "Itaú", tipo: "Conta corrente", inicial: 10000 };
const saldo = (ls: ReturnType<typeof lancamentosDeEmprestimos>) =>
  saldosDasContas([conta], ls, [])[0]!.saldo;

describe("empréstimos", () => {
  const e: Emprestimo = {
    id: "e1",
    pessoa: "João",
    valor: 1000,
    data: "2026-11-01",
    vencimento: "2026-12-01",
    juros: 10,
    multaDia: 1,
    conta: "c",
    pagamentos: [],
  };
  it("calcula juros do prazo e do atraso", () => {
    expect(calcularEmprestimo(e, "2026-11-15")).toMatchObject({
      prazo: 30,
      jurosPrazo: 100,
      total: 1100,
      status: "Em dia",
    });
    expect(calcularEmprestimo(e, "2026-12-04")).toMatchObject({
      atraso: 3,
      jurosAtraso: 30,
      total: 1130,
      resta: 1130,
      status: "Atrasado",
    });
  });
  it("pagamento devolve o principal primeiro e só os juros são ganho", () => {
    const p1 = { id: "p1", data: "2026-11-20", valor: 600, ...dividirPagamento(e, 600) };
    const e2 = { ...e, pagamentos: [p1] };
    const p2 = { id: "p2", data: "2026-12-01", valor: 500, ...dividirPagamento(e2, 500) };
    expect(p1).toMatchObject({ principal: 600, juros: 0 });
    expect(p2).toMatchObject({ principal: 400, juros: 100 });
    const e3 = { ...e, pagamentos: [p1, p2] };
    const ls = lancamentosDeEmprestimos([e3]);
    expect(saldo(ls)).toBe(10100);
    expect(resumir(ls, "2026-11-01", "2026-12-31")).toMatchObject({ receitas: 100, despesas: 0 });
    expect(calcularEmprestimo(e3, "2026-12-10").status).toBe("Quitado");
    expect(aReceberEm([e3], "2026-11-25")).toBe(400);
    expect(aReceberEm([e3], "2026-12-01")).toBe(0);
  });
  it("emprestar não muda o patrimônio", () => {
    const ls = lancamentosDeEmprestimos([e]);
    const p = patrimonioEm("2026-11-02", saldo(ls), [], [], {
      aReceber: aReceberEm([e], "2026-11-02"),
      estoque: 0,
    });
    expect(p.liquido).toBe(10000);
  });
});

describe("produtos", () => {
  const prods: Produto[] = [{ id: "p", nome: "Vela", preco: 30, minimo: 2 }];
  const ent: MovProduto[] = [
    {
      id: "m1",
      produtoId: "p",
      data: "2026-11-01",
      tipo: "entrada",
      qtd: 10,
      custo: 100,
      valor: 100,
      conta: "c",
    },
    {
      id: "m2",
      produtoId: "p",
      data: "2026-11-05",
      tipo: "entrada",
      qtd: 10,
      custo: 200,
      valor: 200,
      conta: "c",
    },
  ];
  it("custo médio e venda com lucro", () => {
    expect(estoqueDe(ent, "p")).toEqual({ qtd: 20, custo: 300, medio: 15 });
    const v = novaVenda(ent, {
      id: "v",
      produtoId: "p",
      data: "2026-11-10",
      qtd: 4,
      valor: 120,
      conta: "c",
    });
    expect(v).toMatchObject({ qtd: -4, custo: -60 });
    expect(lucroDaVenda(v)).toBe(60);
    const movs = [...ent, v];
    const ls = lancamentosDeProdutos(prods, movs);
    expect(saldosDasContas([conta], ls, [])[0]!.saldo).toBe(10000 - 300 + 120);
    expect(resumir(ls, "2026-11-01", "2026-11-30")).toMatchObject({ receitas: 60, despesas: 0 });
    expect(valorEstoqueEm(prods, movs, "2026-11-30")).toBe(240);
  });
  it("produto excluído leva os movimentos junto", () => {
    expect(lancamentosDeProdutos([], ent)).toEqual([]);
    expect(valorEstoqueEm([], ent, "2026-12-01")).toBe(0);
  });
  it("venda abaixo do custo vira prejuízo", () => {
    const v = novaVenda(ent, {
      id: "v",
      produtoId: "p",
      data: "2026-11-10",
      qtd: 2,
      valor: 20,
      conta: "c",
    });
    const ls = lancamentosDeProdutos(prods, [...ent, v]).filter((l) => l.origem?.id === "v");
    expect(ls.map((l) => [l.tipo, l.valor])).toEqual([
      ["receita", 30],
      ["despesa", 10],
    ]);
  });
});

describe("câmbio", () => {
  const c: Cambio = {
    id: "x",
    data: "2026-11-10",
    moeda: "USD",
    quantia: 1000,
    compra: 5.4,
    venda: 5.6,
    modo: "completo",
    contaEntrada: "c",
    contaRepasse: "c",
  };
  it("só o spread é ganho; as contas recebem e repassam", () => {
    expect(resultadoCambio(c)).toBe(200);
    const ls = lancamentosDeCambio([c]);
    expect(saldosDasContas([conta], ls, [])[0]!.saldo).toBe(10200);
    expect(resumir(ls, "2026-11-01", "2026-11-30")).toMatchObject({ receitas: 200, despesas: 0 });
  });
  it("direto ao fornecedor: entra só o lucro", () => {
    const ls = lancamentosDeCambio([{ ...c, modo: "direto" }]);
    expect(ls).toHaveLength(1);
    expect(ls[0]).toMatchObject({ tipo: "receita", valor: 200 });
  });
});
