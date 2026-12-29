"use client";

import { useActionState, useState } from "react";
import { salvarJornada, type JornadaState } from "@/lib/actions/jornada";
import { NOMES_DIAS_SEMANA } from "@/lib/assinaturas";
import { formatarJornada, type JornadaDia } from "@/lib/jornada";

const estadoInicial: JornadaState = {};

export function JornadaForm({ barbeiroId, jornadas }: { barbeiroId: string; jornadas: JornadaDia[] }) {
  const acaoComId = salvarJornada.bind(null, barbeiroId);
  const [estado, formAction, pendente] = useActionState(acaoComId, estadoInicial);
  const porDia = new Map(jornadas.map((j) => [j.diaSemana, j]));
  const [ativos, setAtivos] = useState<Record<number, boolean>>(
    Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, porDia.has(d)]))
  );

  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline select-none">
        Horário de trabalho — {formatarJornada(jornadas)}
      </summary>
      <form action={formAction} className="mt-3 space-y-2">
        {[1, 2, 3, 4, 5, 6, 0].map((dia) => {
          const jornada = porDia.get(dia);
          return (
            <div key={dia} className="flex flex-wrap items-center gap-3 text-sm">
              <label className="flex items-center gap-2 w-24 shrink-0">
                <input
                  type="checkbox"
                  name={`ativo-${dia}`}
                  defaultChecked={ativos[dia]}
                  onChange={(e) => setAtivos((atual) => ({ ...atual, [dia]: e.target.checked }))}
                  className="accent-[var(--dourado)]"
                />
                {NOMES_DIAS_SEMANA[dia]}
              </label>
              <input
                type="time"
                name={`inicio-${dia}`}
                defaultValue={jornada?.horaInicio ?? "09:00"}
                disabled={!ativos[dia]}
                className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 disabled:opacity-40"
              />
              <span className="text-neutral-400">até</span>
              <input
                type="time"
                name={`fim-${dia}`}
                defaultValue={jornada?.horaFim ?? "18:00"}
                disabled={!ativos[dia]}
                className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 disabled:opacity-40"
              />
              <span className="text-neutral-400 text-xs ml-2">almoço</span>
              <input
                type="time"
                name={`almoco-inicio-${dia}`}
                defaultValue={jornada?.almocoInicio ?? ""}
                disabled={!ativos[dia]}
                className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 disabled:opacity-40"
              />
              <span className="text-neutral-400">até</span>
              <input
                type="time"
                name={`almoco-fim-${dia}`}
                defaultValue={jornada?.almocoFim ?? ""}
                disabled={!ativos[dia]}
                className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 disabled:opacity-40"
              />
            </div>
          );
        })}
        <p className="text-neutral-400 dark:text-neutral-500 text-xs">
          Almoço é opcional — deixe os dois campos em branco se o barbeiro não tiver horário fixo de almoço nesse dia.
        </p>
        <p className="text-neutral-400 dark:text-neutral-500 text-xs">
          Marcando pelo menos um dia aqui, o totem passa a mostrar esse barbeiro só nos dias marcados — nos outros
          dias ele some sozinho, sem precisar pausar manualmente. Sem nenhum dia marcado, continua aparecendo todo
          dia (como hoje).
        </p>
        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={pendente}
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg text-[var(--dourado-contraste)] text-sm font-semibold px-3 py-1.5 disabled:opacity-60"
          >
            {pendente ? "Salvando..." : "Salvar horário"}
          </button>
          {estado.erro && <p className="text-red-600 text-xs">{estado.erro}</p>}
          {estado.sucesso && <p className="text-green-600 text-xs">Horário salvo!</p>}
        </div>
      </form>
    </details>
  );
}
