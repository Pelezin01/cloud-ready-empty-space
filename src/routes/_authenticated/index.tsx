import { createFileRoute } from "@tanstack/react-router";
import { DadosProvider } from "@/components/app/dados";
import { App } from "@/components/app/app";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "Casa em Dia" },
      {
        name: "description",
        content: "Gastos, contas, aprovações e patrimônio da pessoa atendida.",
      },
    ],
  }),
  component: () => (
    <DadosProvider>
      <App />
    </DadosProvider>
  ),
});
