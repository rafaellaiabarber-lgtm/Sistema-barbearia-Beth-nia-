"use client";

import { useState, useTransition } from "react";
import { Ban } from "lucide-react";
import { bloquearClienteParaBarbeiro, desbloquearClienteParaBarbeiro } from "@/lib/actions/clientes";

type Barbeiro = { id: string; nome: string };

export function BloqueioBarbeiros({
  clienteId,
  barbeiros,
  bloqueadosIniciais,
}: {
  clienteId: string;
  barbeiros: Barbeiro[];
  bloqueadosIniciais: string[];
}) {
  const [bloqueados, setBloqueados] = useState(new Set(bloqueadosIniciais));
  const [pendente, startTransition] = useTransition();
  const [aberto, setAberto] = useState(false);

  function alternar(barbeiroId: string) {
    const estaBloqueado = bloqueados.has(barbeiroId);
    setBloqueados((atual) => {
      const novo = new Set(atual);
      if (estaBloqueado) novo.delete(barbeiroId);
      else novo.add(barbeiroId);
      return novo;
    });
    startTransition(async () => {
      if (estaBloqueado) await desbloquearClienteParaBarbeiro(clienteId, barbeiroId);
      else await bloquearClienteParaBarbeiro(clienteId, barbeiroId);
    });
  }

  if (barbeiros.length === 0) return null;

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 text-sm font-medium px-3 py-1.5"
      >
        <Ban className="w-4 h-4" />
        {bloqueados.size > 0 ? `${bloqueados.size} barbeiro(s) bloqueado(s)` : "Bloquear agendamento com barbeiro"}
      </button>
    );
  }

  return (
    <div className="border border-black/5 dark:border-white/10 rounded-lg p-3">
      <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-2">
        Marcado = esse cliente não consegue agendar sozinho (link público) com esse barbeiro. Só aparecem os outros
        pra ele. Você ainda pode lançar manualmente, se precisar.
      </p>
      <div className="flex flex-wrap gap-2">
        {barbeiros.map((b) => {
          const bloqueado = bloqueados.has(b.id);
          return (
            <button
              key={b.id}
              type="button"
              disabled={pendente}
              onClick={() => alternar(b.id)}
              className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-sm font-medium disabled:opacity-60 ${
                bloqueado
                  ? "bg-red-600 border-red-600 text-white"
                  : "border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200"
              }`}
            >
              {bloqueado && <Ban className="w-3.5 h-3.5" />}
              {b.nome}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => setAberto(false)} className="mt-2 text-xs text-neutral-400 hover:text-neutral-600">
        Fechar
      </button>
    </div>
  );
}
