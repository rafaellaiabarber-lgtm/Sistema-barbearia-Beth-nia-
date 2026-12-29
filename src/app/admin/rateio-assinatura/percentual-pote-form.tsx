"use client";

import { useActionState } from "react";
import { atualizarPercentualPoteAssinatura, type PercentualPoteState } from "@/lib/actions/pote";

const estadoInicial: PercentualPoteState = {};

export function PercentualPoteForm({ percentualAtual }: { percentualAtual: number }) {
  const [estado, formAction, pendente] = useActionState(atualizarPercentualPoteAssinatura, estadoInicial);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3">
      <div>
        <label className="block text-xs text-neutral-400 dark:text-neutral-500 mb-1">Percentual (%)</label>
        <input
          name="percentual"
          type="number"
          min={1}
          max={100}
          defaultValue={percentualAtual}
          className="w-28 rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-2 py-1.5 text-sm"
        />
      </div>
      <button
        type="submit"
        disabled={pendente}
        className="text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline disabled:opacity-60 py-1.5"
      >
        {pendente ? "..." : "Salvar"}
      </button>
      {estado.erro && <p className="text-red-600 text-xs w-full">{estado.erro}</p>}
      {estado.sucesso && <p className="text-green-600 text-xs w-full">Salvo — vale a partir da próxima distribuição.</p>}
    </form>
  );
}
