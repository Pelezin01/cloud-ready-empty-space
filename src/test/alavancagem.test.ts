import { describe, expect, it } from "vitest";
import {
  calcularAlavancagem,
  criarAlavancagem,
  jurosPagos,
  movimentosAlavancagem,
  parcelasAbertas,
  saidasPrevistas,
  totalDevido,
  type Alavancagem,
} from "@/lib/alavancagem";

const base = (p: Partial<Alavancagem> = {}): Alavancagem => ({
  ...criarAlavancagem({
    id: "a1",
    credor: "Banco X",
    valor: 10000,
    data: "2026-01-10",
    vencimento: "2026-07-09", // 180 dias
    juros: 2,
    multaDia: 0.1,
    parcelas: 6,
    conta: "banco",
  }),
  ...p,
});

describe("alavancagem", () => {
  it("calcula juros do prazo, total e parcelas mensais que terminam no prazo final", () => {
    const c = calcularAlavancagem(base(), "2026-02-01");
    expect(c.prazo).toBe(180);
    expect(c.jurosPrazo).toBe(1200); // 2% ao mês × 6 meses
    expect(c.contratado).toBe(11200);
    expect(c.parcela).toBeCloseTo(1866.67, 2);
    const ps = parcelasAbertas(base(), "2026-02-01");
    expect(ps.map((p) => p.vencimento)).toEqual([
      "2026-02-09",
      "2026-03-09",
      "2026-04-09",
      "2026-05-09",
      "2026-06-09",
      "2026-07-09",
    ]);
    expect(ps.reduce((s, p) => s + p.valor, 0)).toBeCloseTo(11200, 2);
  });

  it("o dinheiro entra na conta, o pagamento divide principal e juros, e só os juros viram despesa", () => {
    const a = base({ pagamentos: [{ id: "p1", data: "2026-02-09", valor: 1866.67 }] });
    const movs = movimentosAlavancagem([a], "2026-02-10", (c) => c ?? "banco");
    expect(movs[0]).toMatchObject({ conta: "banco", data: "2026-01-10", valor: 10000 });
    const principal = -movs[1]!.valor;
    const [j] = jurosPagos([a], "2026-02-10");
    expect(j).toMatchObject({ tipo: "Juros de alavancagem", conta: "banco" });
    expect(principal + j!.valor).toBeCloseTo(1866.67, 2);
    expect(j!.valor).toBeCloseTo(200, 0); // 1200/11200 de cada parcela
    expect(parcelasAbertas(a, "2026-02-10")).toHaveLength(5);
    expect(totalDevido([a], "2026-02-10")).toBeCloseTo(11200 - 1866.67, 2);
  });

  it("pagamento único vence no prazo; atrasado soma juros por dia; quitado some do fluxo", () => {
    const a = base({ parcelas: 1 });
    expect(saidasPrevistas([a], "2026-02-01")).toEqual([
      { credor: "Banco X", descricao: "pagamento", vencimento: "2026-07-09", valor: 11200 },
    ]);
    const tarde = calcularAlavancagem(a, "2026-07-19");
    expect(tarde.status).toBe("Atrasado");
    expect(tarde.jurosAtraso).toBe(100); // 0,1% × 10 dias × 10.000
    expect(saidasPrevistas([{ ...a, quitado: true }], "2026-07-19")).toEqual([]);
  });

  it("recusa dados incompletos", () => {
    expect(() =>
      criarAlavancagem({
        id: "x",
        credor: " ",
        valor: 10,
        data: "2026-01-01",
        vencimento: "2026-02-01",
        juros: 0,
        multaDia: 0,
      }),
    ).toThrow();
    expect(() =>
      criarAlavancagem({
        id: "x",
        credor: "B",
        valor: 10,
        data: "2026-03-01",
        vencimento: "2026-02-01",
        juros: 0,
        multaDia: 0,
      }),
    ).toThrow();
  });
});
