import { createFileRoute } from "@tanstack/react-router";
import { RedefinirSenha } from "@/components/RedefinirSenha";

export const Route = createFileRoute("/redefinir-senha")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Nova senha — Painel Financeiro" },
      { name: "description", content: "Escolha uma nova senha pelo link de recuperação enviado ao seu e-mail." },
      { property: "og:title", content: "Nova senha — Painel Financeiro" },
      { property: "og:description", content: "Recupere o acesso ao seu painel financeiro com segurança." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RedefinirSenha,
});
