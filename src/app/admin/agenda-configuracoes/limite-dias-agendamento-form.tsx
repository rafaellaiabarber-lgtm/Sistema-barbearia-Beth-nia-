"use client";

import { useActionState } from "react";
import { atualizarLimiteDiasAgendamento, type LimiteDiasAgendamentoState } from "@/lib/actions/barbearia-config";

const estadoInicial: LimiteDiasAgendamentoState = {};

export function LimiteDiasAgendamentoForm({ limiteDiasAgendamento }: { limiteDiasAgendamento: number | null }) {
  const [estado, formAction, pendente] = useActionState(atualizarLimiteDiasAgendamento, estadoInicial);

  return (
    <form
      action={formAction}
      className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-10"
    >
      <h2 className="font-semibold mb-1">Janela de agendamento</h2>
      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-4">
        Até quantos dias no futuro o cliente avulso (pelo link público) pode marcar horário sozinho. Não afeta
        lançamentos manuais feitos por você na Agenda.
      </p>

      <div className="flex items-center gap-2 w-full sm:w-64">
        <input
          type="number"
          name="limiteDiasAgendamento"
          min={1}
          defaultValue={limiteDiasAgendamento ?? 14}
          className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
        />
        <span className="text-neutral-500 dark:text-neutral-400 text-sm shrink-0">dias</span>
      </div>

      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="block mt-4 rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Salvando..." : "Salvar"}
      </button>
      {estado.sucesso && <p className="text-green-600 text-sm mt-2">Salvo!</p>}
      {estado.erro && <p className="text-red-600 text-sm mt-2">{estado.erro}</p>}
    </form>
  );
}
