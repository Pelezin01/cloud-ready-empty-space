// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  APLICACAO,
  RESGATE,
  carregarCategorias,
  carregarContas,
  resumoDoMes,
  saldosDasContas,
  somaSaldos,
  ultimosMeses,
  type Lancamento,
} from "@/lib/financas";
import {
  decidir,
  lancamentoDoPedido,
  precisaAprovacao,
  aprovadosSemLancamento,
  type Pedido,
} from "@/lib/aprovacoes";
import {
  evolucao,
  patrimonioEm,
  rendimento,
  semAtualizar,
  valorDoBem,
  saldoDaDivida,
  type Bem,
  type Divida,
} from "@/lib/patrimonio";
import { aNotificar, avisos, contasParaLembrar, textoVencimento } from "@/lib/lembretes";
import { gerarRecorrentes, pagarConta, type ContaPagar, type Recorrente } from "@/lib/contas-pagar";
import { limparVencidos, paraLixeira } from "@/lib/lixeira";
import { caminhoDoArquivo, validarArquivo } from "@/lib/anexos";
import { frasesResumo, gerarPDF, montarRelatorio } from "@/lib/relatorio-mensal";
import { escolher, mesclar, sincroniza } from "@/lib/cloud-sync";

const ana = { papel: "assistente" as const, nome: "Ana" };
const rui = { papel: "cliente" as const, nome: "Rui" };
const L = (p: Partial<Lancamento>): Lancamento => ({
  id: Math.random().toString(36).slice(2),
  tipo: "despesa",
  data: "2026-11-10",
  descricao: "x",
  categoria: "Mercado",
  valor: 0,
  conta: "c1",
  ...p,
});

describe("lançamentos e saldos", () => {
  const lancs = [
    L({ tipo: "receita", categoria: "Salário", valor: 10000, data: "2026-11-05" }),
    L({ valor: 800, categoria: "Mercado" }),
    L({ valor: 1200, categoria: "Moradia" }),
    L({ valor: 3000, categoria: APLICACAO }),
    L({ tipo: "receita", valor: 500, categoria: RESGATE }),
    L({ valor: 400, categoria: "Mercado", data: "2026-10-10" }),
  ];
  it("aplicação e resgate mexem no saldo, mas não contam como gasto nem entrada", () => {
    const r = resumoDoMes(lancs, "2026-11");
    expect(r).toMatchObject({
      receitas: 10000,
      despesas: 2000,
      saldo: 8000,
      aplicado: 3000,
      resgatado: 500,
    });
    expect(r.porCategoria).toEqual([
      { categoria: "Moradia", valor: 1200 },
      { categoria: "Mercado", valor: 800 },
    ]);
    const s = saldosDasContas(
      [{ id: "c1", nome: "Itaú", tipo: "Conta corrente", inicial: 1000 }],
      lancs,
      [],
    );
    expect(s[0]!.saldo).toBe(1000 + 10000 + 500 - 800 - 1200 - 3000 - 400);
  });
  it("saldo numa data ignora o que veio depois, e transferência não muda o total", () => {
    const contas = [
      { id: "c1", nome: "A", tipo: "", inicial: 0 },
      { id: "c2", nome: "B", tipo: "", inicial: 0 },
    ];
    const s = saldosDasContas(
      contas,
      lancs,
      [{ id: "t", data: "2026-11-20", de: "c1", para: "c2", valor: 100 }],
      "2026-10-31",
    );
    expect(somaSaldos(s)).toBe(-400);
    const todos = saldosDasContas(contas, lancs, [
      { id: "t", data: "2026-11-20", de: "c1", para: "c2", valor: 100 },
    ]);
    expect(todos[1]!.saldo).toBe(100);
    expect(somaSaldos(todos)).toBe(5100);
  });
  it("últimos meses vêm do mais antigo ao mais novo", () => {
    expect(ultimosMeses(lancs, "2026-11", 2).map((m) => [m.mes, m.despesas])).toEqual([
      ["2026-10", 400],
      ["2026-11", 2000],
    ]);
  });
  it("carregar dados ruins nunca quebra e garante as categorias fixas", () => {
    expect(carregarContas("lixo").contas).toHaveLength(1);
    expect(
      carregarCategorias(JSON.stringify({ receitas: ["Salário"], despesas: ["Mercado"] })),
    ).toEqual({ receitas: ["Salário", RESGATE], despesas: ["Mercado", APLICACAO] });
  });
});

describe("aprovação de gastos", () => {
  it("só a assistente precisa de aprovação, e só a partir do limite", () => {
    expect(precisaAprovacao("assistente", 500, 500)).toBe(true);
    expect(precisaAprovacao("assistente", 499.99, 500)).toBe(false);
    expect(precisaAprovacao("cliente", 10000, 500)).toBe(false);
    expect(precisaAprovacao("assistente", 10000, 0)).toBe(false);
  });
  it("decidir só vale para pendentes, e o gasto aprovado nasce ligado ao pedido", () => {
    const p: Pedido = {
      id: "p1",
      descricao: "Geladeira",
      valor: 4500,
      categoria: "Moradia",
      criadoEm: "2026-11-01T10:00:00Z",
      por: ana,
      status: "pendente",
    };
    const ok = decidir(p, true, rui, "2026-11-02T09:00:00Z", "  pode comprar ");
    expect(ok).toMatchObject({
      status: "aprovado",
      decisao: { por: rui, comentario: "pode comprar" },
    });
    expect(decidir(ok, false, rui, "x")).toBe(ok);
    const l = lancamentoDoPedido(ok, "l1", "2026-11-03", "c1", "Pix", ana, 4399);
    expect(l).toMatchObject({ tipo: "despesa", valor: 4399, pedidoId: "p1", categoria: "Moradia" });
    expect(aprovadosSemLancamento([ok], [])).toHaveLength(1);
    expect(aprovadosSemLancamento([{ ...ok, lancamentoId: "l1" }], [l])).toHaveLength(0);
  });
});

describe("patrimônio", () => {
  const ap: Bem = {
    id: "b1",
    tipo: "imovel",
    nome: "Apartamento",
    categoria: "Residencial",
    aquisicao: "2020-03-01",
    valorInicial: 500000,
    avaliacoes: [{ id: "a1", data: "2026-06-01", valor: 650000 }],
  };
  const cdb: Bem = {
    id: "b2",
    tipo: "investimento",
    nome: "CDB",
    categoria: "Renda fixa (CDB, LCI, LCA)",
    aquisicao: "2026-10-15",
    valorInicial: 10000,
    avaliacoes: [{ id: "a", data: "2026-11-30", valor: 10100 }],
    vendidoEm: "2026-12-05",
  };
  const fin: Divida = {
    id: "d1",
    tipo: "financiamento",
    nome: "Financiamento ap.",
    saldos: [
      { id: "s1", data: "2026-01-01", valor: 200000 },
      { id: "s2", data: "2026-11-01", valor: 180000 },
    ],
    bemId: "b1",
  };
  it("valor de cada bem segue a última avaliação até a data", () => {
    expect(valorDoBem(ap, "2026-05-31")).toBe(500000);
    expect(valorDoBem(ap, "2026-06-01")).toBe(650000);
    expect(valorDoBem(cdb, "2026-10-01")).toBe(0);
    expect(valorDoBem(cdb, "2026-12-05")).toBe(0);
    expect(rendimento(ap, "2026-12-01")).toMatchObject({ ganho: 150000, pct: 0.3 });
    expect(saldoDaDivida(fin, "2026-10-31")).toBe(200000);
  });
  it("patrimônio líquido = contas + bens − dívidas, mês a mês", () => {
    expect(patrimonioEm("2026-11-30", 5000, [ap, cdb], [fin])).toMatchObject({
      bens: 660100,
      dividas: 180000,
      liquido: 485100,
      porTipo: { imovel: 650000, investimento: 10100 },
    });
    const ev = evolucao("2026-11", 2, () => 0, [ap, cdb], [fin]);
    expect(ev.map((e) => [e.mes, e.liquido])).toEqual([
      ["2026-10", 650000 + 10000 - 200000],
      ["2026-11", 650000 + 10100 - 180000],
    ]);
  });
  it("bens sem atualização há 90 dias pedem atenção", () => {
    expect(semAtualizar([ap, cdb], "2026-12-10").map((b) => b.id)).toEqual(["b1"]);
  });
});

describe("contas a pagar e lembretes", () => {
  const hoje = "2026-11-20";
  const contas: ContaPagar[] = [
    { id: "a", descricao: "Luz", valor: 300, vencimento: "2026-11-18", tipo: "Contas da casa" },
    {
      id: "b",
      descricao: "Escola",
      valor: 2500,
      vencimento: "2026-11-25",
      tipo: "Educação",
      lembrarDias: 5,
    },
    { id: "c", descricao: "IPTU", valor: 900, vencimento: "2026-11-25", tipo: "Impostos e taxas" },
    {
      id: "d",
      descricao: "Paga",
      valor: 1,
      vencimento: "2026-11-19",
      tipo: "x",
      pagoEm: "2026-11-19",
    },
  ];
  it("cada conta lembra com a antecedência dela; vencidas sempre", () => {
    expect(contasParaLembrar(contas, hoje).map((c) => c.id)).toEqual(["a", "b"]);
    expect(textoVencimento("2026-11-18", hoje)).toBe("venceu há 2 dias");
    expect(textoVencimento("2026-11-21", hoje)).toBe("vence amanhã");
  });
  it("avisos: urgente primeiro; a pessoa atendida vê o que espera aprovação dela", () => {
    const pedido: Pedido = {
      id: "p",
      descricao: "Sofá",
      valor: 3000,
      categoria: "Moradia",
      criadoEm: "2026-11-19",
      por: ana,
      status: "pendente",
    };
    const lista = avisos({ pagar: contas, pedidos: [pedido], bens: [], papel: "cliente", hoje });
    expect(lista[0]).toMatchObject({ id: "pagar-a", nivel: "urgente" });
    expect(lista.find((a) => a.id === "pedidos")?.titulo).toBe("1 gasto esperando sua aprovação");
  });
  it("cada lembrete notifica uma vez por dia", () => {
    expect(aNotificar(["x", "y"], hoje, { x: hoje, y: "2026-11-19" })).toEqual(["y"]);
  });
  it("pagar uma conta gera a despesa com os anexos e quem pagou; recorrentes geram um mês por vez", () => {
    const anexo = {
      id: "f",
      nome: "boleto.pdf",
      caminho: "casa/f-boleto.pdf",
      tipo: "application/pdf",
      tamanho: 10,
      enviadoEm: hoje,
    };
    const r = pagarConta(
      { ...contas[1]!, anexos: [anexo] },
      hoje,
      "c1",
      "Pix",
      () => "l9",
      undefined,
      ana,
    );
    expect(r.despesa).toMatchObject({
      id: "l9",
      tipo: "despesa",
      categoria: "Educação",
      valor: 2500,
      anexos: [anexo],
      por: ana,
    });
    expect(r.conta).toMatchObject({ pagoEm: hoje, despesaId: "l9" });
    const rec: Recorrente = {
      id: "r",
      descricao: "Condomínio",
      valor: 1500,
      dia: 10,
      tipo: "Moradia",
      inicio: "2026-10",
      ativo: true,
      gerados: ["2026-10"],
      lembrarDias: 4,
    };
    let n = 0;
    const g = gerarRecorrentes([rec], [], "2026-11", () => `g${++n}`)!;
    expect(g.pagar).toEqual([
      expect.objectContaining({ vencimento: "2026-11-10", lembrarDias: 4, recorrenteId: "r" }),
    ]);
    expect(gerarRecorrentes(g.recs, g.pagar, "2026-11", () => "z")).toBeNull();
  });
});

describe("lixeira, anexos e sincronização", () => {
  it("lixeira guarda 30 dias", () => {
    const l = paraLixeira([], "lancamentos", { id: "1" }, "2026-10-01T00:00:00.000Z", ana);
    expect(limparVencidos(l, "2026-10-30T00:00:00.000Z")).toBe(l);
    expect(limparVencidos(l, "2026-11-01T00:00:00.000Z")).toEqual([]);
  });
  it("nome de arquivo vira um caminho seguro dentro da pasta da casa", () => {
    expect(caminhoDoArquivo("casa1", "ab12", "Nota Fiscal Março (1).PDF")).toBe(
      "casa1/ab12-Nota-Fiscal-Marco-1-.PDF",
    );
    expect(validarArquivo({ size: 11 * 1024 * 1024, name: "x.pdf" })).toMatch(/10 MB/);
  });
  it("as duas pessoas lançando ao mesmo tempo: nada se perde", () => {
    const base = [{ id: "1", v: 1 }];
    const daAssistente = [...base, { id: "2", v: 2 }];
    const daCliente = [...base, { id: "3", v: 3 }];
    expect(mesclar(base, daAssistente, daCliente)).toEqual([
      { id: "1", v: 1 },
      { id: "3", v: 3 },
      { id: "2", v: 2 },
    ]);
    expect(escolher("[1]", "[1,2]", true)).toBe("baixar");
    expect(sincroniza("painel-lancamentos-v1")).toBe(true);
    expect(sincroniza("painel-tema-v1")).toBe(false);
    expect(sincroniza("painel-ocultos-v1")).toBe(false);
  });
});

describe("relatório mensal", () => {
  it("monta as frases e gera um PDF de verdade", async () => {
    const lancs = [
      L({ tipo: "receita", categoria: "Salário", valor: 9000 }),
      L({ valor: 1500, categoria: "Moradia" }),
      L({ valor: 500, categoria: "Mercado", data: "2026-10-03" }),
    ];
    const pt = {
      contas: 7000,
      aReceber: 0,
      estoque: 0,
      porTipo: { investimento: 1000, imovel: 0, veiculo: 0, outro: 0 },
      bens: 1000,
      dividas: 0,
      liquido: 8000,
    };
    const d = montarRelatorio({
      mes: "2026-11",
      casa: "Casa do Rui",
      geradoEm: "01/12/2026",
      geradoPor: "Ana",
      hoje: "2026-12-01",
      lancs,
      pagar: [],
      pedidos: [],
      patrimonio: pt,
      patrimonioAnterior: { ...pt, liquido: 7000 },
      saldos: [{ nome: "Itaú", saldo: 7000 }],
      nomeConta: () => "Itaú",
    });
    const f = frasesResumo(d).map((x) => x.replace(/\u00a0/g, " "));
    expect(f[0]).toBe(
      "Em novembro de 2026 entraram R$ 9.000,00 e saíram R$ 1.500,00: sobraram R$ 7.500,00.",
    );
    expect(f.join(" ")).toContain("subiram 200.0%");
    expect(f.join(" ")).toContain("+R$ 1.000,00 no mês");
    const pdf = await gerarPDF(d);
    const txt = Buffer.from(await pdf.arrayBuffer())
      .subarray(0, 5)
      .toString();
    expect(txt).toBe("%PDF-");
  });
});
