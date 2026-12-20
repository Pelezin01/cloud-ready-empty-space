/**
 * Gold pieces in Produtos: karat + weight per piece, the cost per gram follows from what was paid,
 * and the sale price can be typed per gram.
 */
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { ProdutosTab, type Produto } from "@/components/produtos";
import type { Despesa } from "@/lib/partner-withdrawals";
import { gramasEmEstoque, porGrama } from "@/lib/ouro";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

function Tela({ inicial = [], compras }: { inicial?: Produto[]; compras: Despesa[] }) {
  const [itens, setItens] = useState<Produto[]>(inicial);
  (globalThis as unknown as { __itens: Produto[] }).__itens = itens;
  return (
    <ProdutosTab
      itens={itens}
      setItens={setItens}
      contas={[{ id: "banco", nome: "Banco" }]}
      formas={["Pix"]}
      hoje={() => "2026-12-20"}
      compra="Compra de estoque"
      onCompra={(d) => compras.push(d)}
    />
  );
}
const itens = () => (globalThis as unknown as { __itens: Produto[] }).__itens;

describe("produtos de ouro", () => {
  it("pulseira 18k de 10 g paga R$ 4.900 vira R$ 490 por grama", () => {
    const compras: Despesa[] = [];
    render(<Tela compras={compras} />);
    fireEvent.click(screen.getByRole("button", { name: /Novo produto/ }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Pulseira de ouro" } });
    fireEvent.click(screen.getByLabelText(/Peça de ouro/));
    fireEvent.change(screen.getByLabelText("Quilate"), { target: { value: "18k" } });
    fireEvent.change(screen.getByLabelText("Peso da peça (g)"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText(/Valor pago pela peça/), { target: { value: "4900" } });
    expect(screen.getByText("R$ 490,00")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Preço de venda por g (R$)"), {
      target: { value: "600" },
    });
    expect((screen.getByLabelText(/Preço de venda da peça/) as HTMLInputElement).value).toBe(
      "6000",
    );
    fireEvent.change(screen.getByLabelText("Pago com a conta"), { target: { value: "banco" } });
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar produto" }));

    expect(itens()[0]).toMatchObject({
      produto: "Pulseira de ouro",
      qtd: 1,
      custo: 4900,
      preco: 6000,
      minimo: 0,
      ouro: { quilate: "18k", gramas: 10 },
    });
    expect(compras[0]).toMatchObject({ valor: 4900, conta: "banco" });
    expect(screen.getByText("Ouro 18k · 10 g")).toBeTruthy();
    expect(screen.getByText("10 g de ouro")).toBeTruthy();
    expect(screen.queryByText("Estoque baixo")).toBeNull();
  });

  it("produto comum continua sem peso nem quilate", () => {
    render(<Tela compras={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /Novo produto/ }));
    fireEvent.change(screen.getByLabelText("Nome"), { target: { value: "Caixa" } });
    fireEvent.change(screen.getByLabelText("Preço de venda (R$)"), { target: { value: "20" } });
    fireEvent.click(screen.getByRole("button", { name: "Cadastrar produto" }));
    expect(itens()[0]!.ouro).toBeUndefined();
    expect(screen.queryByText(/de ouro$/)).toBeNull();
  });

  it("contas por grama", () => {
    expect(porGrama(4900, { quilate: "18k", gramas: 10 })).toBe(490);
    expect(porGrama(4900, undefined)).toBeNull();
    expect(
      gramasEmEstoque([
        { qtd: 2, ouro: { quilate: "18k", gramas: 3.5 } },
        { qtd: 5 },
        { qtd: -1, ouro: { quilate: "10k", gramas: 9 } },
      ]),
    ).toBe(7);
  });
});
