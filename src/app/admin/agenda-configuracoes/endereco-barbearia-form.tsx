"use client";

import { useActionState, useState } from "react";
import { atualizarEnderecoBarbearia, type EnderecoBarbeariaState } from "@/lib/actions/barbearia-config";

const estadoInicial: EnderecoBarbeariaState = {};

export function EnderecoBarbeariaForm({ enderecoAtual }: { enderecoAtual: string | null }) {
  const [estado, formAction, pendente] = useActionState(atualizarEnderecoBarbearia, estadoInicial);
  const [aberto, setAberto] = useState(!enderecoAtual);

  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold mb-1">Endereço da barbearia</h2>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">
            {enderecoAtual
              ? enderecoAtual
              : "Ainda não configurado — aparece pro cliente na tela de agendamento concluído."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAberto((a) => !a)}
          className="text-orange-600 dark:text-[var(--dourado)] text-sm hover:underline shrink-0"
        >
          {aberto ? "Fechar" : enderecoAtual ? "Editar" : "Configurar"}
        </button>
      </div>

      {aberto && (
        <form action={formAction} className="mt-4 flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[240px]">
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Endereço completo</label>
            <input
              name="endereco"
              defaultValue={enderecoAtual ?? ""}
              placeholder="Rua Exemplo, 123 - Centro"
              className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={pendente}
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
          >
            {pendente ? "Salvando..." : "Salvar"}
          </button>
          {estado.sucesso && <p className="text-green-600 text-sm w-full">Salvo!</p>}
          {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
        </form>
      )}
    </div>
  );
}
