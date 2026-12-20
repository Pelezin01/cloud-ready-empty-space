import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentType } from "react";
import { RedefinirSenha } from "@/components/RedefinirSenha";
import { Route as AuthRoute } from "@/routes/auth";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  getUser: vi.fn(),
  updateUser: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth } }));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/lib/theme", () => ({ useTema: () => ({ alternar: vi.fn() }) }));

beforeEach(() => {
  vi.clearAllMocks();
  window.history.replaceState(null, "", "/reset-password#type=recovery");
  auth.getSession.mockResolvedValue({ data: { session: { user: { id: "test" } } }, error: null });
  auth.getUser.mockResolvedValue({ data: { user: null } });
  auth.updateUser.mockResolvedValue({ error: null });
  auth.resetPasswordForEmail.mockResolvedValue({ error: null });
});
afterEach(cleanup);

async function form() {
  render(<RedefinirSenha />);
  await screen.findByRole("button", { name: "Salvar nova senha" });
}
function passwords(password: string, confirmation: string) {
  fireEvent.change(screen.getByLabelText("Nova senha"), { target: { value: password } });
  fireEvent.change(screen.getByLabelText("Repita a nova senha"), { target: { value: confirmation } });
  fireEvent.submit(screen.getByRole("button", { name: "Salvar nova senha" }).closest("form")!);
}

describe("Recuperação de senha", () => {
  it("sends the reset link to the public same-origin reset page", async () => {
    const AuthPage = AuthRoute.options.component as ComponentType;
    render(<AuthPage />);
    fireEvent.click(screen.getByRole("button", { name: "Esqueci minha senha" }));
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "conta@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Enviar link de recuperação" }));
    await screen.findByRole("status");
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("conta@example.com", {
      redirectTo: `${window.location.origin}/reset-password`,
    });
  });
  it("rejects an ordinary signed-in session without a recovery link", async () => {
    window.history.replaceState(null, "", "/reset-password");
    render(<RedefinirSenha />);
    await screen.findByText("Este link é inválido ou já expirou.");
    expect(screen.queryByRole("button", { name: "Salvar nova senha" })).not.toBeInTheDocument();
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("rejects expired links even when a session exists", async () => {
    window.history.replaceState(null, "", "/reset-password#error=access_denied&type=recovery");
    render(<RedefinirSenha />);
    await screen.findByText("Este link é inválido ou já expirou.");
    expect(auth.getSession).not.toHaveBeenCalled();
  });
  it("rejects a recovery link without a validated session", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    render(<RedefinirSenha />);
    await screen.findByText("Este link é inválido ou já expirou.");
  });
  it("requires matching passwords", async () => {
    await form();
    passwords("senha-nova-123", "senha-outra-123");
    expect(screen.getByRole("alert")).toHaveTextContent("As duas senhas não são iguais.");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("requires at least eight characters", async () => {
    await form();
    passwords("curta", "curta");
    expect(screen.getByRole("alert")).toHaveTextContent("pelo menos 8 caracteres");
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
  it("saves the recovery password without requiring the old password", async () => {
    await form();
    passwords("senha-nova-123", "senha-nova-123");
    await screen.findByText("Senha alterada. Você já está conectado.");
    expect(auth.updateUser).toHaveBeenCalledExactlyOnceWith({ password: "senha-nova-123" });
    expect(window.location.hash).toBe("");
  });
  it("keeps the form available if the service rejects the new password", async () => {
    auth.updateUser.mockResolvedValue({ error: { message: "same password" } });
    await form();
    passwords("senha-nova-123", "senha-nova-123");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("diferente da atual"));
    expect(screen.getByRole("button", { name: "Salvar nova senha" })).toBeEnabled();
  });
});
