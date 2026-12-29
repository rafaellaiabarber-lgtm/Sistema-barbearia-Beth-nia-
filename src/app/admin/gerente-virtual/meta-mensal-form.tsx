"use client";

import { useActionState } from "react";
import { atualizarMetaFaturamentoMensal } from "@/lib/actions/caixa";
import type { ConfiguracaoFinanceiraState } from "@/lib/actions/caixa";

const estadoInicial: ConfiguracaoFinanceiraState = {};

export function MetaMensalForm({ metaAtual }: { metaAtual: number | null }) {
  const [estado, formAction, pendente] = useActionState(atualizarMetaFaturamentoMensal, estadoInicial);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Meta de faturamento mensal (R$)</label>
        <input
          name="meta"
          placeholder="35000,00"
          defaultValue={metaAtual !== null ? (metaAtual / 100).toFixed(2).replace(".", ",") : ""}
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-40"
        />
      </div>
      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg text-[var(--dourado-contraste)] disabled:opacity-60 text-sm font-semibold px-4 py-2"
      >
        {pendente ? "Salvando..." : "Salvar meta"}
      </button>
      {estado.sucesso && <p className="text-green-600 text-sm">Meta atualizada!</p>}
      {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
    </form>
  );
}
