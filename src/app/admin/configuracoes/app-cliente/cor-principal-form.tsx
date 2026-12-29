"use client";

import { useActionState, useState } from "react";
import { atualizarCorPrincipalAppCliente, type ConfiguracaoAppClienteState } from "@/lib/actions/app-cliente";
import { corTextoContraste } from "@/lib/cor";

const estadoInicial: ConfiguracaoAppClienteState = {};
const COR_PADRAO = "#a3e635";

export function CorPrincipalForm({ corAtual }: { corAtual: string | null }) {
  const [estado, formAction, pendente] = useActionState(atualizarCorPrincipalAppCliente, estadoInicial);
  const [cor, setCor] = useState(corAtual ?? COR_PADRAO);
  const corTexto = corTextoContraste(cor);

  return (
    <form action={formAction} className="space-y-4">
      <div className="flex items-center gap-3">
        <input
          type="color"
          name="corPrincipal"
          value={cor}
          onChange={(e) => setCor(e.target.value)}
          className="w-12 h-12 rounded-lg border border-neutral-300 dark:border-white/10 cursor-pointer bg-transparent"
        />
        <input
          value={cor}
          onChange={(e) => setCor(e.target.value)}
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-32 font-mono"
        />
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          style={{ backgroundColor: cor, color: corTexto }}
          className="rounded-xl font-bold px-4 py-3 pointer-events-none"
        >
          Novo agendamento
        </button>
        <span className="text-xs text-neutral-400 dark:text-neutral-500">
          O texto {corTexto === "#ffffff" ? "branco" : "preto"} aparece bem sobre essa cor.
        </span>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pendente}
          style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
          className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
        >
          {pendente ? "Salvando..." : "Salvar"}
        </button>
        <button
          type="button"
          onClick={() => setCor(COR_PADRAO)}
          className="text-sm text-neutral-500 dark:text-neutral-400 hover:text-red-600"
        >
          Voltar pro padrão
        </button>
      </div>
      {estado.erro && <p className="text-red-600 text-xs">{estado.erro}</p>}
      {estado.sucesso && <p className="text-green-600 text-xs">Salvo.</p>}
    </form>
  );
}
