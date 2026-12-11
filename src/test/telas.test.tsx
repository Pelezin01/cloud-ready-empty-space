import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import type { ReactNode } from "react";

// No real backend in tests: the Supabase client answers like an empty, healthy server.
vi.mock("@/integrations/supabase/client", () => {
  const vazio = { data: null, error: null };
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "update", "upsert", "delete", "insert"]) q[m] = () => q;
  q["maybeSingle"] = async () => vazio;
  q["single"] = async () => vazio;
  q["then"] = (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok);
  return {
    supabase: {
      from: () => q,
      rpc: async () => vazio,
      auth: { signOut: async () => ({}), getUser: async () => ({ data: { user: null } }) },
      storage: {
        from: () => ({
          upload: async () => vazio,
          remove: async () => vazio,
          createSignedUrl: async () => vazio,
        }),
      },
    },
  };
});

import { SessaoCtx, type Sessao } from "@/lib/casa";
import { DadosProvider } from "@/components/app/dados";
import { App } from "@/components/app/app";
import { TemaProvider } from "@/lib/theme";
import { Toaster } from "@/components/ui/sonner";

const casa = {
  id: "casa1",
  nome: "Finanças do Rui",
  codigo_convite: "AB12CD34",
  limite_aprovacao: 500,
};
const ana = { user_id: "u1", papel: "assistente" as const, nome: "Ana", email: "ana@exemplo.com" };
const rui = { user_id: "u2", papel: "cliente" as const, nome: "Rui", email: "rui@exemplo.com" };

function Casa({ eu, children }: { eu: typeof ana | typeof rui; children: ReactNode }) {
  const sessao: Sessao = { casa, eu, membros: [ana] };
  return (
    <TemaProvider>
      <SessaoCtx.Provider value={{ sessao, recarregar: async () => {} }}>
        <DadosProvider>{children}</DadosProvider>
      </SessaoCtx.Provider>
      <Toaster />
    </TemaProvider>
  );
}

const aba = (nome: RegExp) =>
  fireEvent.click(
    within(screen.getByRole("navigation", { name: "Seções" })).getByRole("button", { name: nome }),
  );
const campo = (rotulo: RegExp) => screen.getByLabelText(rotulo) as HTMLInputElement;
const digitar = (rotulo: RegExp, v: string) =>
  fireEvent.change(campo(rotulo), { target: { value: v } });

beforeEach(() => {
  localStorage.clear();
  location.hash = "";
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

describe("telas", () => {
  it("todas as abas abrem sem erro", async () => {
    render(
      <Casa eu={ana}>
        <App />
      </Casa>,
    );
    expect(await screen.findByText(/Olá, Ana/)).toBeInTheDocument();
    for (const [n, texto] of [
      [/Lançamentos/, /Nenhum lançamento neste período/],
      [/Contas a pagar/, /Nenhuma conta a pagar/],
      [/Aprovações/, /Nada esperando aprovação/],
      [/Contas bancárias/, /Conta principal/],
      [/Empréstimos/, /dinheiro emprestado a juros/],
      [/Produtos/, /Cadastre os produtos/],
      [/Câmbio/, /compra e venda de moeda/],
      [/Patrimônio/, /Evolução do patrimônio/],
      [/Relatório/, /Relatório mensal/],
      [/Configurações/, /AB12CD34/],
    ] as const) {
      aba(n);
      expect(await screen.findAllByText(texto)).not.toHaveLength(0);
    }
  });

  it("gasto acima do limite vira pedido; a pessoa atendida aprova; a assistente registra", async () => {
    const { unmount } = render(
      <Casa eu={ana}>
        <App />
      </Casa>,
    );
    await screen.findByText(/Olá, Ana/);
    fireEvent.click(screen.getAllByRole("button", { name: /Lançar/ })[0]!);
    digitar(/Valor \(R\$\)/, "1.200,00");
    digitar(/Descrição/, "Geladeira nova");
    expect(await screen.findByText(/pedido de aprovação/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Pedir aprovação" }));
    await act(async () => {});
    unmount();

    // Same browser data, now as the person served.
    const r2 = render(
      <Casa eu={rui}>
        <App />
      </Casa>,
    );
    expect(await screen.findByText(/1 gasto esperando sua aprovação/)).toBeInTheDocument();
    aba(/Aprovações/);
    expect(screen.getByText("Geladeira nova")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Aprovar/ }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Aprovar" }),
    );
    await act(async () => {});
    r2.unmount();
    location.hash = "";

    render(
      <Casa eu={ana}>
        <App />
      </Casa>,
    );
    await screen.findByText(/Olá, Ana/);
    aba(/Aprovações/);
    fireEvent.click(await screen.findByRole("button", { name: /Registrar o gasto/ }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Registrar" }),
    );
    await act(async () => {});
    aba(/Lançamentos/);
    expect(await screen.findByText(/Geladeira nova/)).toBeInTheDocument();
    expect(screen.getByText(/✓ aprovado/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("painel-lancamentos-v1")!)[0]).toMatchObject({
      valor: 1200,
      pedidoId: expect.any(String),
      por: { nome: "Ana" },
    });
  });

  it("conta a pagar: cadastra, aparece no aviso, paga e vira gasto", async () => {
    render(
      <Casa eu={ana}>
        <App />
      </Casa>,
    );
    await screen.findByText(/Olá, Ana/);
    aba(/Contas a pagar/);
    fireEvent.click(screen.getByRole("button", { name: /Nova conta/ }));
    digitar(/Descrição/, "Escola");
    digitar(/Valor \(R\$\)/, "2500");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Salvar" }));
    await act(async () => {});
    expect(screen.getByText(/vence hoje/)).toBeInTheDocument();
    aba(/Painel/);
    expect(await screen.findByText(/Escola: R\$/)).toBeInTheDocument();
    aba(/Contas a pagar/);
    fireEvent.click(screen.getByRole("button", { name: /Paguei/ }));
    fireEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", {
        name: /Confirmar pagamento/,
      }),
    );
    await act(async () => {});
    const l = JSON.parse(localStorage.getItem("painel-lancamentos-v1")!);
    expect(l[0]).toMatchObject({ descricao: "Escola", valor: 2500, tipo: "despesa" });
  });

  it("patrimônio: cadastra um imóvel e o líquido soma", async () => {
    render(
      <Casa eu={rui}>
        <App />
      </Casa>,
    );
    await screen.findByText(/Olá, Rui/);
    aba(/Patrimônio/);
    fireEvent.click(screen.getByRole("button", { name: /Adicionar$/ }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Imóveis" }));
    digitar(/^Nome/, "Apartamento");
    digitar(/Valor pago/, "500000");
    digitar(/Valor hoje/, "650000");
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Salvar" }));
    await act(async () => {});
    expect(screen.getAllByText(/650\.000,00/).length).toBeGreaterThan(0);
    expect(screen.getByText(/\+30\.0% desde a compra/)).toBeInTheDocument();
  });

  it("empréstimo, venda de produto e câmbio entram nas contas; só o ganho conta", async () => {
    render(
      <Casa eu={ana}>
        <App />
      </Casa>,
    );
    await screen.findByText(/Olá, Ana/);
    const dialogo = async () => within(await screen.findByRole("dialog"));

    aba(/Empréstimos/);
    fireEvent.click(screen.getByRole("button", { name: /Novo empréstimo/ }));
    digitar(/Para quem/, "João");
    digitar(/Valor emprestado/, "1.000");
    digitar(/Juros % ao mês/, "10");
    fireEvent.click((await dialogo()).getByRole("button", { name: "Salvar" }));
    fireEvent.click(await screen.findByRole("button", { name: /Receber/ }));
    digitar(/Valor recebido/, "1.100");
    expect((await dialogo()).getByText(/são juros/)).toBeInTheDocument();
    fireEvent.click((await dialogo()).getByRole("button", { name: "Registrar" }));
    await act(async () => {});

    aba(/Produtos/);
    fireEvent.click(screen.getByRole("button", { name: /Novo produto/ }));
    digitar(/^Nome/, "Vela");
    digitar(/Preço de venda/, "30");
    digitar(/Estoque inicial/, "10");
    digitar(/Custo por unidade/, "10");
    fireEvent.click((await dialogo()).getByRole("button", { name: "Salvar" }));
    await act(async () => {});
    fireEvent.click(screen.getAllByRole("button", { name: "Vender" })[0]!);
    digitar(/Quantidade/, "2");
    fireEvent.click((await dialogo()).getByRole("button", { name: "Registrar venda" }));
    await act(async () => {});
    expect(await screen.findByText(/lucro R\$\s40,00/)).toBeInTheDocument();

    aba(/Câmbio/);
    fireEvent.click(screen.getByRole("button", { name: /Nova operação/ }));
    digitar(/Quantia/, "1000");
    digitar(/Cotação de compra/, "5,40");
    digitar(/Cotação de venda/, "5,60");
    fireEvent.click((await dialogo()).getByRole("button", { name: "Salvar" }));
    await act(async () => {});

    aba(/Lançamentos/);
    expect(await screen.findByText(/Juros · João/)).toBeInTheDocument();
    expect(screen.getByText(/Lucro da venda · Vela/)).toBeInTheDocument();
    expect(screen.getByText(/Lucro do câmbio/)).toBeInTheDocument();
    // Interest 100 + sale margin 40 + exchange spread 200 is the only income.
    const norm = (t: string | null) => (t ?? "").replace(/\u00a0/g, " ");
    expect(screen.getAllByText(/R\$ 340,00/, { normalizer: norm }).length).toBeGreaterThan(0);

    aba(/Contas bancárias/);
    // 0 − 1000 lent + 1100 back + 60 sale (stock was already owned) + 5600 client − 5400 supplier
    expect(screen.getAllByText(/R\$ 360,00/, { normalizer: norm }).length).toBeGreaterThan(0);

    aba(/Empréstimos/);
    fireEvent.click(screen.getByRole("button", { name: /Mostrar/ }));
    fireEvent.click(screen.getByRole("button", { name: "Excluir empréstimo" }));
    await act(async () => {});
    aba(/Lançamentos/);
    expect(screen.queryByText(/Juros · João/)).not.toBeInTheDocument();
  });
});
