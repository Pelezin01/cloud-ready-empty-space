/**
 * The assistant layer on top of the panel: every record shows who made it, expenses go straight
 * into the accounts (there is no approval step), and the assistant tabs open.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

const tabela = () => {
  const r = { data: [] as unknown[], error: null };
  const chain: Record<string, unknown> = {};
  for (const m of [
    "select",
    "order",
    "range",
    "limit",
    "eq",
    "insert",
    "delete",
    "update",
    "upsert",
    "single",
    "maybeSingle",
  ])
    chain[m] = () => chain;
  chain["then"] = (ok: (v: typeof r) => unknown) => Promise.resolve(r).then(ok);
  return chain;
};
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => tabela(),
    auth: {
      getUser: async () => ({ data: { user: { id: "u1", email: "ana@exemplo.com" } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
      signOut: async () => ({}),
    },
  },
}));
vi.mock("@/hooks/usePurchaseOrders", () => {
  const mut = { mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false };
  return {
    usePurchaseOrders: () => ({
      orders: [],
      isLoading: false,
      isSuccess: true,
      addOrder: mut,
      updateOrder: mut,
      updateStatus: mut,
      deleteOrder: mut,
    }),
  };
});
vi.mock("@/lib/marketing-summary.functions", () => ({ gerarResumoSemanal: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@tanstack/react-router", async (orig) => ({
  ...(await orig<object>()),
  useNavigate: () => vi.fn(),
}));

import { Route } from "@/routes/_authenticated/index";

type S = {
  casa: { limite_aprovacao: number };
  eu: { user_id: string; papel: string; nome: string; email: string };
};
const sessao = () => (globalThis as unknown as { __sessaoTeste: S }).__sessaoTeste;
const ANA = { user_id: "u1", papel: "assistente", nome: "Ana", email: "ana@exemplo.com" };
const RUI = { user_id: "u2", papel: "cliente", nome: "Rui", email: "rui@exemplo.com" };

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  window.confirm = () => true;
});
afterEach(() => {
  sessao().casa.limite_aprovacao = 0;
  sessao().eu = ANA;
});

const Painel = Route.options.component!;
async function abrir() {
  let r!: ReturnType<typeof render>;
  await act(async () => {
    r = render(<Painel />);
    await new Promise((x) => setTimeout(x, 30));
  });
  return r;
}
const nav = () => within(screen.getByRole("navigation", { name: "Seções do painel" }));
const irPara = (aba: string) =>
  fireEvent.click(
    nav().getByRole("button", { name: (n) => n.replace(/\s*\(?\d+\)?$/, "").trim() === aba }),
  );

describe("camada da assistente", () => {
  it("um gasto alto entra direto, sem pedido de aprovação, e não existe aba de aprovações", async () => {
    localStorage.clear();
    localStorage.setItem("painel-exemplos-removidos-v1", "1");
    localStorage.setItem("painel-exemplos-removidos-v1-estoque", "1");
    localStorage.setItem("painel-compras-reclassificadas-v1", "1");
    sessao().casa.limite_aprovacao = 500;
    await abrir();
    expect(nav().queryByRole("button", { name: /Aprovações/ })).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /Nova transação|Novo lançamento/ })[0]!);
    fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "despesa" } });
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Notebook novo" } });
    fireEvent.change(screen.getByLabelText(/^Valor/), { target: { value: "1200" } });
    expect(screen.queryByText(/precisa de aprovação/)).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Salvar transação" }));
    });
    expect(JSON.parse(localStorage.getItem("painel-financeiro-v1")!).despesas[0]).toMatchObject({
      descricao: "Notebook novo",
      valor: 1200,
      por: { nome: "Ana", papel: "assistente" },
    });
    expect(localStorage.getItem("painel-aprovacoes-v1")).toBeNull();
  });

  it("o gasto entra assinado por quem lançou; as abas novas abrem", async () => {
    localStorage.clear();
    localStorage.setItem("painel-exemplos-removidos-v1", "1");
    localStorage.setItem("painel-exemplos-removidos-v1-estoque", "1");
    localStorage.setItem("painel-compras-reclassificadas-v1", "1");
    sessao().casa.limite_aprovacao = 500;
    await abrir();
    fireEvent.click(screen.getAllByRole("button", { name: /Nova transação|Novo lançamento/ })[0]!);
    fireEvent.change(screen.getByLabelText("Tipo"), { target: { value: "despesa" } });
    fireEvent.change(screen.getByLabelText("Descrição"), { target: { value: "Mercado" } });
    fireEvent.change(screen.getByLabelText(/^Valor/), { target: { value: "80" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Salvar transação" }));
    });
    expect(JSON.parse(localStorage.getItem("painel-financeiro-v1")!).despesas[0]).toMatchObject({
      descricao: "Mercado",
      por: { nome: "Ana" },
    });

    irPara("Patrimônio");
    expect(screen.getByText("Patrimônio líquido")).toBeTruthy();
    irPara("Acesso e equipe");
    expect(screen.getByText("AB12CD34")).toBeTruthy();
  });

  it("alavancagem: o valor pego entra na conta, assinado por quem lançou, e aparece no patrimônio como dívida", async () => {
    localStorage.clear();
    localStorage.setItem("painel-exemplos-removidos-v1", "1");
    localStorage.setItem("painel-exemplos-removidos-v1-estoque", "1");
    localStorage.setItem("painel-compras-reclassificadas-v1", "1");
    localStorage.setItem("painel-contas-v1", JSON.stringify({ contas: [{ id: "banco", nome: "Banco PJ", tipo: "Banco", inicial: 0 }], transf: [] }));
    await abrir();
    irPara("Alavancagem");
    fireEvent.change(screen.getByLabelText("De quem foi pego"), { target: { value: "Banco X" } });
    fireEvent.change(screen.getByLabelText("Valor pego (R$)"), { target: { value: "10000" } });
    const venc = new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 10);
    fireEvent.change(screen.getByLabelText("Prazo para pagar"), { target: { value: venc } });
    fireEvent.change(screen.getByLabelText("Juros % ao mês"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("Parcelas"), { target: { value: "6" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Adicionar alavancagem" })); });
    const [a] = JSON.parse(localStorage.getItem("painel-alavancagem-v1")!);
    expect(a).toMatchObject({ credor: "Banco X", valor: 10000, juros: 2, parcelas: 6, conta: "banco", por: { nome: "Ana" } });
    expect(screen.getAllByText("Banco X").length).toBeGreaterThan(0);

    irPara("Contas");
    expect(screen.getAllByText("R$ 10.000,00").length).toBeGreaterThan(0);
    irPara("Patrimônio");
    expect(screen.getByText(/Alavancagem R\$/)).toBeTruthy();
  });
});
