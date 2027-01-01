"use client";

import { excluirBloqueioAgenda } from "@/lib/actions/agenda";
import { formatarDataISOBrasilia, minutosDoDiaBrasilia } from "@/lib/fuso";

const FUSO = { timeZone: "America/Sao_Paulo" } as const;

function formatarPeriodo(inicio: Date, fim: Date) {
  const mesmoDia = formatarDataISOBrasilia(inicio) === formatarDataISOBrasilia(fim);
  const diaTodo = minutosDoDiaBrasilia(inicio) === 0 && minutosDoDiaBrasilia(fim) === 23 * 60 + 59;
  const dataInicio = inicio.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", ...FUSO });
  const dataFim = fim.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", ...FUSO });
  if (diaTodo && mesmoDia) return `${dataInicio} (dia todo)`;
  if (diaTodo) return `${dataInicio} até ${dataFim} (dias todos)`;
  const horaInicio = inicio.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", ...FUSO });
  const horaFim = fim.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", ...FUSO });
  if (mesmoDia) return `${dataInicio}, ${horaInicio}–${horaFim}`;
  return `${dataInicio} ${horaInicio} até ${dataFim} ${horaFim}`;
}

export function BloqueioRow({
  id,
  inicio,
  fim,
  motivo,
  barbeiroNome,
}: {
  id: string;
  inicio: Date;
  fim: Date;
  motivo: string | null;
  barbeiroNome?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
      <div>
        <p className="font-semibold">
          {barbeiroNome && <span className="text-neutral-500 dark:text-neutral-400 font-normal">{barbeiroNome} · </span>}
          {formatarPeriodo(inicio, fim)}
        </p>
        {motivo && <p className="text-neutral-500 dark:text-neutral-400 text-sm">{motivo}</p>}
      </div>
      <form action={excluirBloqueioAgenda.bind(null, id)}>
        <button className="text-sm text-neutral-400 dark:text-neutral-500 hover:text-red-600">Excluir</button>
      </form>
    </div>
  );
}
