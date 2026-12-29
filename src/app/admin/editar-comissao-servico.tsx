"use client";

import { useActionState, useEffect, useState } from "react";
import { editarComissaoServico, type EditarComissaoServicoState } from "@/lib/actions/atendimentos";

const estadoInicial: EditarComissaoServicoState = {};

export function EditarComissaoServico({
  atendimentoServicoId,
  valorAtualCentavos,
  aoCorrigir,
}: {
  atendimentoServicoId: string;
  valorAtualCentavos: number;
  // Chamado quando a correção é salva com sucesso — usado por telas (ex. Comandas) que guardam os
  // dados numa lista no estado do componente, e não seriam atualizadas sozinhas só pelo
  // revalidatePath da Server Action.
  aoCorrigir?: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const acao = editarComissaoServico.bind(null, atendimentoServicoId);
  const [estado, formAction, pendente] = useActionState(acao, estadoInicial);

  useEffect(() => {
    if (estado.sucesso) aoCorrigir?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);

  if (estado.sucesso) {
    return <span className="text-green-600 dark:text-green-400 text-xs">Corrigido ✓</span>;
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="text-neutral-400 dark:text-neutral-500 hover:text-orange-600 dark:hover:text-[var(--dourado)] text-xs"
      >
        Corrigir valor
      </button>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <label className="text-xs text-neutral-500 dark:text-neutral-400">Valor do serviço (R$)</label>
      <input
        name="valor"
        required
        defaultValue={(valorAtualCentavos / 100).toFixed(2).replace(".", ",")}
        className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-2 py-1 text-xs w-20"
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
