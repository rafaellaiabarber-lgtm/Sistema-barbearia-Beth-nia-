"use client";

import { useActionState, useRef, useState } from "react";
import type { Barbeiro, TemaFeedback } from "@prisma/client";
import { criarFeedback, type FeedbackState } from "@/lib/actions/feedback";
import { useAoMudar } from "@/lib/use-ao-mudar";

const estadoInicial: FeedbackState = {};

const NOTAS = Array.from({ length: 11 }, (_, i) => i);

function corNota(nota: number) {
  if (nota <= 4) return "border-red-600 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-400";
  if (nota <= 7) return "border-amber-500 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400";
  return "border-green-600 bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-400";
}

export function NovoFeedbackForm({ barbeiros, temas }: { barbeiros: Barbeiro[]; temas: TemaFeedback[] }) {
  const [estado, formAction, pendente] = useActionState(criarFeedback, estadoInicial);
  const formRef = useRef<HTMLFormElement>(null);
  const [nota, setNota] = useState<number | null>(null);

  useAoMudar(estado, (estado) => {
    if (estado.sucesso) {
      formRef.current?.reset();
      setNota(null);
    }
  });

  if (temas.length === 0) {
    return (
      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 mb-6 shadow-sm">
        <p className="text-neutral-400 dark:text-neutral-500 text-sm">Cadastre ao menos um tema acima pra poder registrar um feedback.</p>
      </div>
    );
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 mb-6 shadow-sm"
    >
      <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-3">Registrar feedback</h2>
      <div className="flex flex-wrap items-end gap-3 mb-3">
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Barbeiro</label>
          <select
            name="barbeiroId"
            required
            defaultValue=""
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 w-48"
          >
            <option value="" disabled>
              Escolha...
            </option>
            {barbeiros.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Tema</label>
          <select
            name="temaId"
            required
            defaultValue=""
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 w-48"
          >
            <option value="" disabled>
              Escolha...
            </option>
            {temas.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Periodicidade</label>
          <select
            name="periodicidade"
            required
            defaultValue="SEMANAL"
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 w-40"
          >
            <option value="SEMANAL">Semanal</option>
            <option value="MENSAL">Mensal</option>
            <option value="AVULSO">Avulsa</option>
          </select>
        </div>
      </div>

      <p className="text-neutral-700 dark:text-neutral-200 text-sm font-semibold mb-2">Nota (0 a 10):</p>
      <div className="flex flex-wrap gap-2 mb-3">
        {NOTAS.map((n) => (
          <button
            type="button"
            key={n}
            onClick={() => setNota(n)}
            className={`w-9 h-9 rounded-lg border-2 text-sm font-bold transition-colors ${
              nota === n ? corNota(n) : "border-neutral-200 dark:border-neutral-700 text-neutral-500 dark:text-neutral-400 hover:border-neutral-300"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <input type="hidden" name="nota" value={nota ?? ""} />

      <div className="mb-3">
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
          Observações da conversa (opcional)
        </label>
        <textarea
          name="observacoes"
          rows={3}
          placeholder="O que foi conversado, pontos de melhoria, combinados..."
          className="w-full rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30"
        />
      </div>

      {estado.erro && <p className="text-red-600 text-sm mb-3">{estado.erro}</p>}

      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Salvando..." : "Salvar feedback"}
      </button>
    </form>
  );
}
