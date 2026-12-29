"use client";

import { useActionState } from "react";
import {
  atualizarIntervaloMinimoAgendamento,
  type IntervaloMinimoAgendamentoState,
} from "@/lib/actions/barbearia-config";

const estadoInicial: IntervaloMinimoAgendamentoState = {};

export function IntervaloMinimoAgendamentoForm({
  intervaloMinimoAgendamentoDias,
}: {
  intervaloMinimoAgendamentoDias: number | null;
}) {
  const [estado, formAction, pendente] = useActionState(atualizarIntervaloMinimoAgendamento, estadoInicial);

  return (
    <form
      action={formAction}
      className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-10"
    >
      <h2 className="font-semibold mb-1">Intervalo entre agendamentos</h2>
      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-4">
        Impede o cliente avulso de marcar vários agendamentos de uma vez pelo link público. Com isso configurado, ele
        só consegue marcar um novo horário depois que o atendimento anterior for concluído, e só depois de passar
        esse tanto de dias desde essa conclusão. Deixe vazio pra desativar (comportamento de hoje). Não afeta
        lançamentos manuais feitos por você na Agenda.
      </p>

      <div className="flex items-center gap-2 w-full sm:w-64">
        <input
          type="number"
          name="intervaloMinimoAgendamentoDias"
          min={0}
          placeholder="desativado"
          defaultValue={intervaloMinimoAgendamentoDias ?? ""}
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
