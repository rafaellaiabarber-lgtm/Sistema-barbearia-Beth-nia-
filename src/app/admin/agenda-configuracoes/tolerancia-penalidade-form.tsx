"use client";

import { useActionState } from "react";
import { atualizarToleranciaPenalidade, type ToleranciaPenalidadeState } from "@/lib/actions/barbearia-config";

const estadoInicial: ToleranciaPenalidadeState = {};

const OPCOES_TOLERANCIA = [
  { valor: "", label: "Desativado" },
  { valor: "30", label: "30 minutos" },
  { valor: "60", label: "1 hora" },
  { valor: "120", label: "2 horas" },
  { valor: "180", label: "3 horas" },
  { valor: "360", label: "6 horas" },
  { valor: "720", label: "12 horas" },
  { valor: "1440", label: "24 horas" },
];

const OPCOES_PENALIDADE = [
  { valor: "", label: "Desativado" },
  { valor: "1", label: "1 hora" },
  { valor: "3", label: "3 horas" },
  { valor: "6", label: "6 horas" },
  { valor: "12", label: "12 horas" },
  { valor: "24", label: "24 horas" },
  { valor: "48", label: "48 horas" },
  { valor: "72", label: "72 horas" },
];

export function ToleranciaPenalidadeForm({
  toleranciaCancelamentoMinutos,
  duracaoPenalidadeHoras,
}: {
  toleranciaCancelamentoMinutos: number | null;
  duracaoPenalidadeHoras: number | null;
}) {
  const [estado, formAction, pendente] = useActionState(atualizarToleranciaPenalidade, estadoInicial);

  return (
    <form action={formAction} className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-10">
      <h2 className="font-semibold mb-1">Tolerância e penalidade</h2>
      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-4">
        O que acontece quando o cliente cancela em cima da hora (ou não aparece e você fecha o cancelamento depois).
      </p>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase text-neutral-500 dark:text-neutral-400 mb-1">
            Tolerância de cancelamento
          </label>
          <select
            name="toleranciaCancelamentoMinutos"
            defaultValue={toleranciaCancelamentoMinutos?.toString() ?? ""}
            className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
          >
            {OPCOES_TOLERANCIA.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.label}
              </option>
            ))}
          </select>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">
            Até quanto tempo antes do horário o cliente cancela sem penalidade.
          </p>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase text-neutral-500 dark:text-neutral-400 mb-1">
            Duração da penalidade
          </label>
          <select
            name="duracaoPenalidadeHoras"
            defaultValue={duracaoPenalidadeHoras?.toString() ?? ""}
            className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
          >
            {OPCOES_PENALIDADE.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.label}
              </option>
            ))}
          </select>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">
            Por quanto tempo o cliente fica sem poder agendar sozinho depois de cancelar fora da tolerância.
          </p>
        </div>
      </div>

      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="mt-4 rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Salvando..." : "Salvar"}
      </button>
      {estado.sucesso && <p className="text-green-600 text-sm mt-2">Salvo!</p>}
      {estado.erro && <p className="text-red-600 text-sm mt-2">{estado.erro}</p>}
    </form>
  );
}
