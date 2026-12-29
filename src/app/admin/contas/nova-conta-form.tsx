"use client";

import { useActionState, useRef, useEffect } from "react";
import { criarConta, type ContaState } from "@/lib/actions/contas";
import { LABEL_CATEGORIA_DESPESA } from "@/lib/format";

const estadoInicial: ContaState = {};

export function NovaContaForm({ tipo }: { tipo: "PAGAR" | "RECEBER" }) {
  const acao = criarConta.bind(null, tipo);
  const [estado, formAction, pendente] = useActionState(acao, estadoInicial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!estado.erro && !pendente) {
      formRef.current?.reset();
    }
  }, [estado, pendente]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 mb-4 flex flex-wrap items-end gap-3 shadow-sm"
    >
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Descrição</label>
        <input
          name="descricao"
          required
          placeholder={tipo === "PAGAR" ? "Ex: aluguel, fornecedor..." : "Ex: cliente, parceria..."}
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-56"
        />
      </div>
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Valor (R$)</label>
        <input
          name="valor"
          required
          placeholder="100,00"
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-28"
        />
      </div>
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Vencimento</label>
        <input
          name="vencimento"
          type="date"
          required
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm"
        />
      </div>
      {tipo === "PAGAR" && (
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Categoria</label>
          <select
            name="categoria"
            required
            defaultValue=""
            className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm"
          >
            <option value="" disabled>
              Escolha
            </option>
            {Object.entries(LABEL_CATEGORIA_DESPESA).map(([valor, label]) => (
              <option key={valor} value={valor}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}
      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg text-[var(--dourado-contraste)] disabled:opacity-60 font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Lançando..." : tipo === "PAGAR" ? "Adicionar conta a pagar" : "Adicionar conta a receber"}
      </button>
      {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
    </form>
  );
}
