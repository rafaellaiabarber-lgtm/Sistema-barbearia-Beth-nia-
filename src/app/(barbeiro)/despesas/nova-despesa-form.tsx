"use client";

import { useActionState, useEffect, useRef } from "react";
import { criarDespesaBarbeiro, type DespesaBarbeiroState } from "@/lib/actions/despesas-barbeiro";

const estadoInicial: DespesaBarbeiroState = {};

function hoje() {
  return new Date().toISOString().slice(0, 10);
}

export function NovaDespesaForm() {
  const [estado, formAction, pendente] = useActionState(criarDespesaBarbeiro, estadoInicial);
  const formRef = useRef<HTMLFormElement>(null);
  const dataRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!estado.erro && !pendente) {
      formRef.current?.reset();
      if (dataRef.current) dataRef.current.value = hoje();
    }
  }, [estado, pendente]);

  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 mb-6 shadow-sm">
      <p className="font-semibold text-neutral-800 dark:text-neutral-100 mb-3">Nova despesa</p>
      <form ref={formRef} action={formAction} className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Descrição</label>
          <input
            name="descricao"
            required
            placeholder="Gasolina, pomada, almoço..."
            className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-56"
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Valor (R$)</label>
          <input
            name="valor"
            required
            inputMode="decimal"
            placeholder="0,00"
            className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-28"
          />
        </div>
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Data</label>
          <input
            ref={dataRef}
            name="data"
            type="date"
            required
            defaultValue={hoje()}
            className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={pendente}
          style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
          className="rounded-lg text-[var(--dourado-contraste)] disabled:opacity-60 font-semibold px-4 py-2 text-sm"
        >
          {pendente ? "Salvando..." : "Adicionar despesa"}
        </button>
        {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
      </form>
    </div>
  );
}
