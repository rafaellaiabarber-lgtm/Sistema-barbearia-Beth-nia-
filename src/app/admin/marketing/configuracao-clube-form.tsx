"use client";

import { useActionState } from "react";
import { atualizarConfiguracaoClube, type ConfiguracaoClubeState } from "@/lib/actions/marketing";

const estadoInicial: ConfiguracaoClubeState = {};

export function ConfiguracaoClubeForm({
  ativo,
  titulo,
  descricao,
}: {
  ativo: boolean;
  titulo: string;
  descricao: string;
}) {
  const [estado, formAction, pendente] = useActionState(atualizarConfiguracaoClube, estadoInicial);

  return (
    <form action={formAction} className="space-y-4">
      <label className="flex items-center gap-2">
        <input type="checkbox" name="ativo" defaultChecked={ativo} className="w-4 h-4 accent-[var(--dourado)]" />
        <span className="font-semibold">Mostrar o convite do clube pro cliente agendar</span>
      </label>
      <p className="text-neutral-400 dark:text-neutral-500 text-xs -mt-2">
        Desmarcado, ninguém vê essa página — o agendamento continua igual é hoje.
      </p>

      <div>
        <label className="block text-xs text-neutral-400 dark:text-neutral-500 mb-1">Título</label>
        <input
          name="titulo"
          defaultValue={titulo}
          placeholder="Conheça o nosso Clube"
          className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
        />
      </div>

      <div>
        <label className="block text-xs text-neutral-400 dark:text-neutral-500 mb-1">Como funciona</label>
        <textarea
          name="descricao"
          defaultValue={descricao}
          rows={4}
          placeholder="Explique rapidinho o que o cliente ganha assinando o clube."
          className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
        />
      </div>

      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm disabled:opacity-60"
      >
        {pendente ? "Salvando..." : "Salvar"}
      </button>
      {estado.erro && <p className="text-red-600 text-xs">{estado.erro}</p>}
      {estado.sucesso && <p className="text-green-600 text-xs">Salvo.</p>}
    </form>
  );
}
