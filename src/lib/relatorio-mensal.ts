/**
 * Monthly report for the person served: what came in, what went out (by category and the biggest
 * items), bills paid and coming, approvals of the month and the net worth, compared with the month
 * before. Built from the same lists as the Painel, so the numbers always match; the PDF loads its
 * libraries only when generated.
 */
import { brl, dataBR, mesCurto, mesLongo, pct, somarMeses } from "@/lib/formatar";
import {
  foraDoResultado,
  fimDoMes,
  inicioDoMes,
  NOME_PAPEL,
  resumoDoMes,
  ultimosMeses,
  variacao,
  type Lancamento,
  type ResumoPeriodo,
} from "@/lib/financas";
import type { ContaPagar } from "@/lib/contas-pagar";
import { NOME_STATUS, type Pedido } from "@/lib/aprovacoes";
import { NOME_TIPO_BEM, type Patrimonio, type TipoBem } from "@/lib/patrimonio";

export type DadosRelatorio = {
  mes: string;
  casa: string;
  geradoEm: string;
  geradoPor: string;
  resumo: ResumoPeriodo;
  anterior: ResumoPeriodo;
  meses: { mes: string; receitas: number; despesas: number; saldo: number }[];
  maiores: Lancamento[];
  pagas: ContaPagar[];
  aVencer: ContaPagar[];
  vencidas: ContaPagar[];
  pedidos: Pedido[];
  patrimonio: Patrimonio;
  patrimonioAnterior: Patrimonio;
  saldos: { nome: string; saldo: number }[];
  lancamentos: Lancamento[];
  nomeConta: (id: string | undefined) => string;
};

export function montarRelatorio(o: {
  mes: string;
  casa: string;
  geradoEm: string;
  geradoPor: string;
  hoje: string;
  lancs: Lancamento[];
  pagar: ContaPagar[];
  pedidos: Pedido[];
  patrimonio: Patrimonio;
  patrimonioAnterior: Patrimonio;
  saldos: { nome: string; saldo: number }[];
  nomeConta: (id: string | undefined) => string;
}): DadosRelatorio {
  const ini = inicioDoMes(o.mes),
    fim = fimDoMes(o.mes),
    proxFim = fimDoMes(somarMeses(o.mes, 1));
  const doMes = o.lancs
    .filter((l) => l.data >= ini && l.data <= fim)
    .sort((a, b) => a.data.localeCompare(b.data) || a.descricao.localeCompare(b.descricao));
  return {
    mes: o.mes,
    casa: o.casa,
    geradoEm: o.geradoEm,
    geradoPor: o.geradoPor,
    resumo: resumoDoMes(o.lancs, o.mes),
    anterior: resumoDoMes(o.lancs, somarMeses(o.mes, -1)),
    meses: ultimosMeses(o.lancs, o.mes, 6),
    maiores: doMes
      .filter((l) => l.tipo === "despesa" && !foraDoResultado(l))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 10),
    pagas: o.pagar
      .filter((c) => c.pagoEm && c.pagoEm >= ini && c.pagoEm <= fim)
      .sort((a, b) => (a.pagoEm ?? "").localeCompare(b.pagoEm ?? "")),
    aVencer: o.pagar
      .filter((c) => !c.pagoEm && c.vencimento >= o.hoje && c.vencimento <= proxFim)
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento)),
    vencidas: o.pagar
      .filter((c) => !c.pagoEm && c.vencimento < o.hoje)
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento)),
    pedidos: o.pedidos.filter(
      (p) => p.criadoEm.slice(0, 7) === o.mes || (p.decisao?.em ?? "").slice(0, 7) === o.mes,
    ),
    patrimonio: o.patrimonio,
    patrimonioAnterior: o.patrimonioAnterior,
    saldos: o.saldos,
    lancamentos: doMes,
    nomeConta: o.nomeConta,
  };
}

const varTxt = (a: number, b: number) => {
  const v = variacao(a, b);
  return v === null ? "—" : `${v >= 0 ? "+" : ""}${(v * 100).toFixed(1)}%`;
};

/** Plain-language summary for the top of the report (and to paste in a message). */
export function frasesResumo(d: DadosRelatorio): string[] {
  const r = d.resumo,
    out: string[] = [];
  out.push(
    `Em ${mesLongo(d.mes)} entraram ${brl(r.receitas)} e saíram ${brl(r.despesas)}: ${r.saldo >= 0 ? `sobraram ${brl(r.saldo)}` : `faltaram ${brl(-r.saldo)}`}.`,
  );
  const vd = variacao(r.despesas, d.anterior.despesas);
  if (vd !== null)
    out.push(
      `Os gastos ${vd >= 0 ? "subiram" : "caíram"} ${pct(Math.abs(vd))} em relação a ${mesLongo(somarMeses(d.mes, -1))}.`,
    );
  const top = r.porCategoria[0];
  if (top && r.despesas)
    out.push(
      `O maior gasto foi com ${top.categoria}: ${brl(top.valor)} (${pct(top.valor / r.despesas)} do total).`,
    );
  if (r.aplicado || r.resgatado)
    out.push(
      `Foram aplicados ${brl(r.aplicado)} e resgatados ${brl(r.resgatado)} em investimentos.`,
    );
  const vp = d.patrimonio.liquido - d.patrimonioAnterior.liquido;
  out.push(
    `O patrimônio líquido fechou o mês em ${brl(d.patrimonio.liquido)} (${vp >= 0 ? "+" : "−"}${brl(Math.abs(vp))} no mês).`,
  );
  if (d.vencidas.length)
    out.push(
      `Atenção: ${d.vencidas.length} conta${d.vencidas.length > 1 ? "s" : ""} vencida${d.vencidas.length > 1 ? "s" : ""} em aberto.`,
    );
  return out;
}

export async function gerarPDF(d: DadosRelatorio): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const larg = doc.internal.pageSize.getWidth();
  const cor: [number, number, number] = [31, 155, 98];
  let y = 48;
  const fimTabela = () =>
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y;
  const titulo = (t: string) => {
    if (y > 720) {
      doc.addPage();
      y = 48;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(30);
    doc.text(t, 40, y);
    y += 8;
  };
  const tabela = (head: string[], body: (string | number)[][], direita: number[] = []) => {
    autoTable(doc, {
      startY: y,
      head: [head],
      body: body.length ? body : [[{ content: "Nada no período", colSpan: head.length }]],
      theme: "grid",
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: cor, textColor: 255 },
      columnStyles: Object.fromEntries(direita.map((i) => [i, { halign: "right" }])),
      margin: { left: 40, right: 40 },
    });
    y = fimTabela() + 22;
  };

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(20);
  doc.text("Relatório financeiro do mês", 40, y);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(90);
  doc.text(`${d.casa} · ${mesLongo(d.mes).replace(/^./, (c) => c.toUpperCase())}`, 40, y + 18);
  doc.setFontSize(8);
  doc.text(`Gerado em ${d.geradoEm}${d.geradoPor ? ` por ${d.geradoPor}` : ""}`, larg - 40, y, {
    align: "right",
  });
  y += 40;
  doc.setFontSize(10);
  doc.setTextColor(40);
  for (const f of frasesResumo(d)) {
    const linhas = doc.splitTextToSize(`• ${f}`, larg - 80) as string[];
    doc.text(linhas, 40, y);
    y += linhas.length * 13;
  }
  y += 14;

  const r = d.resumo,
    a = d.anterior;
  titulo("Resumo do mês");
  tabela(
    ["", mesCurto(d.mes), "Mês anterior", "Variação"],
    [
      ["Entradas", brl(r.receitas), brl(a.receitas), varTxt(r.receitas, a.receitas)],
      ["Gastos", brl(r.despesas), brl(a.despesas), varTxt(r.despesas, a.despesas)],
      ["Sobra do mês", brl(r.saldo), brl(a.saldo), varTxt(r.saldo, a.saldo)],
      ["Aplicado em investimentos", brl(r.aplicado), brl(a.aplicado), ""],
      ["Resgatado de investimentos", brl(r.resgatado), brl(a.resgatado), ""],
    ],
    [1, 2, 3],
  );
  titulo("Gastos por categoria");
  tabela(
    ["Categoria", "Valor", "% dos gastos", "Mês anterior"],
    r.porCategoria.map((c) => [
      c.categoria,
      brl(c.valor),
      r.despesas ? pct(c.valor / r.despesas) : "—",
      brl(a.porCategoria.find((x) => x.categoria === c.categoria)?.valor ?? 0),
    ]),
    [1, 2, 3],
  );
  titulo("Entradas por categoria");
  tabela(
    ["Categoria", "Valor"],
    r.receitasPorCategoria.map((c) => [c.categoria, brl(c.valor)]),
    [1],
  );
  titulo("Maiores gastos");
  tabela(
    ["Data", "Descrição", "Categoria", "Valor"],
    d.maiores.map((l) => [dataBR(l.data), l.descricao, l.categoria, brl(l.valor)]),
    [3],
  );
  titulo("Evolução (últimos 6 meses)");
  tabela(
    ["Mês", "Entradas", "Gastos", "Sobra"],
    d.meses.map((m) => [mesCurto(m.mes), brl(m.receitas), brl(m.despesas), brl(m.saldo)]),
    [1, 2, 3],
  );
  titulo("Contas pagas no mês");
  tabela(
    ["Pago em", "Descrição", "Valor"],
    d.pagas.map((c) => [dataBR(c.pagoEm ?? ""), c.descricao, brl(c.valor)]),
    [2],
  );
  if (d.vencidas.length) {
    titulo("Contas vencidas em aberto");
    tabela(
      ["Venceu em", "Descrição", "Valor"],
      d.vencidas.map((c) => [dataBR(c.vencimento), c.descricao, brl(c.valor)]),
      [2],
    );
  }
  titulo("Próximos vencimentos (até o fim do mês seguinte)");
  tabela(
    ["Vencimento", "Descrição", "Valor"],
    d.aVencer.map((c) => [dataBR(c.vencimento), c.descricao, brl(c.valor)]),
    [2],
  );
  titulo("Pedidos de aprovação do mês");
  tabela(
    ["Pedido em", "Descrição", "Valor", "Situação", "Comentário"],
    d.pedidos.map((p) => [
      dataBR(p.criadoEm.slice(0, 10)),
      p.descricao,
      brl(p.valor),
      NOME_STATUS[p.status],
      p.decisao?.comentario ?? "",
    ]),
    [2],
  );
  titulo("Patrimônio no fim do mês");
  const pa = d.patrimonioAnterior,
    pt = d.patrimonio;
  tabela(
    ["", "Fim do mês", "Mês anterior", "Variação"],
    [
      ["Contas bancárias", brl(pt.contas), brl(pa.contas), varTxt(pt.contas, pa.contas)],
      ...(pt.aReceber || pa.aReceber
        ? [
            [
              "Empréstimos a receber",
              brl(pt.aReceber),
              brl(pa.aReceber),
              varTxt(pt.aReceber, pa.aReceber),
            ],
          ]
        : []),
      ...(pt.estoque || pa.estoque
        ? [
            [
              "Estoque de produtos",
              brl(pt.estoque),
              brl(pa.estoque),
              varTxt(pt.estoque, pa.estoque),
            ],
          ]
        : []),
      ...(Object.keys(NOME_TIPO_BEM) as TipoBem[])
        .filter((t) => pt.porTipo[t] || pa.porTipo[t])
        .map((t) => [
          NOME_TIPO_BEM[t],
          brl(pt.porTipo[t]),
          brl(pa.porTipo[t]),
          varTxt(pt.porTipo[t], pa.porTipo[t]),
        ]),
      ["(−) Dívidas", brl(pt.dividas), brl(pa.dividas), varTxt(pt.dividas, pa.dividas)],
      ["= Patrimônio líquido", brl(pt.liquido), brl(pa.liquido), varTxt(pt.liquido, pa.liquido)],
    ],
    [1, 2, 3],
  );
  titulo("Saldo das contas hoje");
  tabela(
    ["Conta", "Saldo"],
    [
      ...d.saldos.map((s) => [s.nome, brl(s.saldo)]),
      ["Total", brl(d.saldos.reduce((t, s) => t + s.saldo, 0))],
    ],
    [1],
  );
  titulo("Todos os lançamentos do mês");
  tabela(
    ["Data", "Descrição", "Categoria", "Conta", "Por", "Valor"],
    d.lancamentos.map((l) => [
      dataBR(l.data),
      l.descricao,
      l.categoria,
      d.nomeConta(l.conta),
      l.por ? NOME_PAPEL[l.por.papel] : "",
      `${l.tipo === "receita" ? "+" : "−"} ${brl(l.valor)}`,
    ]),
    [5],
  );

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text(
      `${d.casa} · ${mesCurto(d.mes)} · página ${i} de ${paginas}`,
      larg / 2,
      doc.internal.pageSize.getHeight() - 20,
      { align: "center" },
    );
  }
  return doc.output("blob");
}
