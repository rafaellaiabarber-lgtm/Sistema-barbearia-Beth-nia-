"use client";

import { useActionState } from "react";
import { atualizarLimiteDiasAgendamento, type LimiteDiasAgendamentoState } from "@/lib/actions/barbearia-config";

const estadoInicial: LimiteDiasAgendamentoState = {};

const OPCOES_LIMITE = [
  { valor: "3", label: "3 dias" },
  { valor: "5", label: "5 dias" },
  { valor: "7", label: "7 dias" },
  { valor: "14", label: "14 dias (padrão)" },
  { valor: "20", label: "20 dias" },
  { valor: "30", label: "30 dias" },
  { valor: "45", label: "45 dias" },
  { valor: "60", label: "60 dias" },
];

export function LimiteDiasAgendamentoForm({ limiteDiasAgendamento }: { limiteDiasAgendamento: number | null }) {
  const [estado, formAction, pendente] = useActionState(atualizarLimiteDiasAgendamento, estadoInicial);

  return (
    <form
      action={formAction}
      className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm mb-10"
    >
      <h2 className="font-semibold mb-1">Janela de agendamento</h2>
      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-4">
        Até quantos dias no futuro o cliente avulso (pelo link público) pode marcar horário sozinho. Não afeta
        lançamentos manuais feitos por você na Agenda.
      </p>

      <select
        name="limiteDiasAgendamento"
        defaultValue={limiteDiasAgendamento?.toString() ?? "14"}
        className="w-full sm:w-64 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-600 px-3 py-2 text-sm"
      >
        {OPCOES_LIMITE.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.label}
          </option>
        ))}
      </select>

      <button
        type="submit"
        disabled={pendente}
        className="block mt-4 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Salvando..." : "Salvar"}
      </button>
      {estado.sucesso && <p className="text-green-600 text-sm mt-2">Salvo!</p>}
      {estado.erro && <p className="text-red-600 text-sm mt-2">{estado.erro}</p>}
    </form>
  );
}
