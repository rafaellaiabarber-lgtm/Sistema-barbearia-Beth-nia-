"use client";

import { useActionState, useState } from "react";
import { editarCompetenciaPagamento, type EditarCompetenciaPagamentoState } from "@/lib/actions/pote";

const estadoInicial: EditarCompetenciaPagamentoState = {};

export function EditarPagamento({ pagamentoId, dataAtual }: { pagamentoId: string; dataAtual: string }) {
  const [aberto, setAberto] = useState(false);
  const acao = editarCompetenciaPagamento.bind(null, pagamentoId);
  const [estado, formAction, pendente] = useActionState(acao, estadoInicial);

  if (estado.sucesso) {
    return <span className="text-green-600 dark:text-green-400 text-xs">Data corrigida ✓</span>;
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="text-neutral-400 dark:text-neutral-500 hover:text-orange-600 dark:hover:text-orange-400 text-xs"
      >
        Corrigir data
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <input
        name="data"
        type="date"
        required
        defaultValue={dataAtual}
        className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-2 py-1 text-xs"
      />
      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg text-[var(--dourado-contraste)] disabled:opacity-60 font-semibold px-2 py-1 text-xs"
      >
        {pendente ? "Salvando..." : "Salvar"}
      </button>
      <button type="button" onClick={() => setAberto(false)} className="text-neutral-400 dark:text-neutral-500 text-xs">
        Cancelar
      </button>
      {estado.erro && <p className="text-red-600 text-xs w-full">{estado.erro}</p>}
    </form>
  );
}
