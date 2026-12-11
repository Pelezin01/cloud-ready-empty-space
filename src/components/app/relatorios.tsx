import { useState } from "react";
import { FileDown, Copy, FileSpreadsheet } from "lucide-react";
import { useDados } from "@/components/app/dados";
import { btn, btn2, Card, inp } from "@/components/app/ui";
import { useSessao } from "@/lib/casa";
import { brl, dataBR, mesCurto, mesLongo, somarMeses } from "@/lib/formatar";
import { foraDoResultado, saldosDasContas } from "@/lib/financas";
import { patrimonioEm } from "@/lib/patrimonio";
import { frasesResumo, gerarPDF, montarRelatorio } from "@/lib/relatorio-mensal";
import { baixarArquivo, paraXLSX } from "@/lib/exportar";
import { avisar } from "@/lib/avisar";

export function RelatoriosTab() {
  const d = useDados();
  const { sessao } = useSessao();
  const [mes, setMes] = useState(() =>
    somarMeses(d.hoje.slice(0, 7), d.hoje.slice(8) <= "05" ? -1 : 0),
  );
  const [gerando, setGerando] = useState(false);
  const fim = `${mes}-31`,
    fimAnt = `${somarMeses(mes, -1)}-31`;

  const dados = () =>
    montarRelatorio({
      mes,
      casa: sessao.casa.nome,
      geradoEm: new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }),
      geradoPor: sessao.eu.nome,
      hoje: d.hoje,
      lancs: d.lancs,
      pagar: d.pagar,
      pedidos: d.pedidos,
      patrimonio: patrimonioEm(fim, d.saldoContasEm(fim), d.bens, d.dividas, d.extrasEm(fim)),
      patrimonioAnterior: patrimonioEm(
        fimAnt,
        d.saldoContasEm(fimAnt),
        d.bens,
        d.dividas,
        d.extrasEm(fimAnt),
      ),
      saldos: saldosDasContas(d.contas, d.lancs, d.transf).map((s) => ({
        nome: s.nome,
        saldo: s.saldo,
      })),
      nomeConta: d.nomeConta,
    });
  const previa = dados();

  async function pdf() {
    setGerando(true);
    try {
      baixarArquivo(await gerarPDF(dados()), `relatorio-${mes}.pdf`);
      avisar("sucesso", "Relatório gerado", `Arquivo relatorio-${mes}.pdf baixado.`);
    } catch {
      avisar("erro", "Não foi possível gerar o PDF");
    }
    setGerando(false);
  }
  async function planilha() {
    const r = dados();
    const blob = await paraXLSX([
      {
        nome: "Lançamentos",
        colunas: ["Data", "Tipo", "Descrição", "Categoria", "Conta", "Valor", "Lançado por"],
        moeda: [5],
        linhas: r.lancamentos.map((l) => [
          dataBR(l.data),
          l.tipo === "receita" ? "Entrada" : "Gasto",
          l.descricao,
          l.categoria,
          d.nomeConta(l.conta),
          l.tipo === "receita" ? l.valor : -l.valor,
          l.por?.nome ?? "",
        ]),
      },
      {
        nome: "Gastos por categoria",
        colunas: ["Categoria", "Valor"],
        moeda: [1],
        linhas: r.resumo.porCategoria.map((c) => [c.categoria, c.valor]),
      },
      {
        nome: "Contas pagas",
        colunas: ["Pago em", "Descrição", "Valor"],
        moeda: [2],
        linhas: r.pagas.map((c) => [dataBR(c.pagoEm ?? ""), c.descricao, c.valor]),
      },
    ]);
    baixarArquivo(blob, `relatorio-${mes}.xlsx`);
  }
  async function copiar() {
    const txt = [`Resumo de ${mesLongo(mes)}`, ...frasesResumo(previa)].join("\n");
    try {
      await navigator.clipboard.writeText(txt);
      avisar("sucesso", "Resumo copiado", "Cole no WhatsApp ou e-mail.");
    } catch {
      avisar("erro", "Não foi possível copiar");
    }
  }

  const r = previa.resumo;
  const gastosSemInvest = previa.lancamentos.filter(
    (l) => l.tipo === "despesa" && !foraDoResultado(l),
  ).length;
  return (
    <div className="space-y-4">
      <Card
        titulo="Relatório mensal"
        acao={
          <input
            type="month"
            value={mes}
            max={d.hoje.slice(0, 7)}
            onChange={(e) => e.target.value && setMes(e.target.value)}
            className={`${inp} w-auto`}
          />
        }
      >
        <p className="mb-3 text-sm text-muted-foreground">
          Um PDF para a pessoa atendida com o resumo de {mesLongo(mes)}: entradas, gastos por
          categoria, maiores gastos, contas pagas e a vencer, aprovações e patrimônio, comparando
          com {mesCurto(somarMeses(mes, -1))}.
        </p>
        <div className="rounded-lg bg-muted/50 p-4">
          <ul className="space-y-1.5 text-sm">
            {frasesResumo(previa).map((f) => (
              <li key={f}>• {f}</li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            {previa.lancamentos.length} lançamentos ({gastosSemInvest} gastos) ·{" "}
            {previa.pagas.length} contas pagas · {previa.pedidos.length} pedidos de aprovação ·
            entradas {brl(r.receitas)} · gastos {brl(r.despesas)}
          </p>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className={btn} onClick={() => void pdf()} disabled={gerando}>
            <FileDown size={15} />
            {gerando ? "Gerando…" : "Baixar PDF"}
          </button>
          <button className={btn2} onClick={() => void planilha()}>
            <FileSpreadsheet size={15} />
            Planilha
          </button>
          <button className={btn2} onClick={() => void copiar()}>
            <Copy size={15} />
            Copiar resumo
          </button>
        </div>
      </Card>
    </div>
  );
}
