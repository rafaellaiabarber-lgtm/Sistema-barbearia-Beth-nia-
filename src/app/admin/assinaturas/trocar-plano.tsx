"use client";

import { useActionState, useState } from "react";
import { alterarPlanoAssinatura, type AlterarPlanoState } from "@/lib/actions/assinaturas";

const estadoInicial: AlterarPlanoState = {};

type PlanoOpcao = { id: string; nome: string };

export function TrocarPlano({
  assinaturaId,
  planoAtualId,
  planos,
}: {
  assinaturaId: string;
  planoAtualId: string;
  planos: PlanoOpcao[];
}) {
  const [aberto, setAberto] = useState(false);
  const acao = alterarPlanoAssinatura.bind(null, assinaturaId);
  const [estado, formAction, pendente] = useActionState(acao, estadoInicial);

  if (estado.sucesso) {
    return <span className="text-green-600 dark:text-green-400 text-sm">Plano alterado ✓</span>;
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="text-sm text-neutral-400 dark:text-neutral-500 hover:text-orange-600 dark:hover:text-[var(--dourado)]"
      >
        Trocar plano
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <select
        name="planoId"
        defaultValue={planoAtualId}
        className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-2 py-1.5 text-sm"
      >
        {planos.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-3 py-1.5 text-sm"
      >
        {pendente ? "Salvando..." : "Salvar"}
      </button>
      <button type="button" onClick={() => setAberto(false)} className="text-sm text-neutral-400 dark:text-neutral-500">
        Cancelar
      </button>
      {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
    </form>
  );
}
