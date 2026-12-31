"use client";

import { useActionState } from "react";
import { Users, CalendarCheck } from "lucide-react";
import { atualizarModoOperacao, type ModoOperacaoState } from "@/lib/actions/barbearia-config";

const estadoInicial: ModoOperacaoState = {};

const OPCOES = [
  {
    valor: "ORDEM_CHEGADA" as const,
    icon: Users,
    titulo: "Ordem de chegada",
    descricao: "O cliente entra na fila de espera. O barbeiro chama o próximo direto pelo painel dele.",
  },
  {
    valor: "AGENDAMENTO" as const,
    icon: CalendarCheck,
    titulo: "Agendamento",
    descricao: "O cliente marca um horário certo. O barbeiro acompanha a própria agenda do dia no painel dele.",
  },
];

export function ModoOperacaoForm({ modoAtual }: { modoAtual: "ORDEM_CHEGADA" | "AGENDAMENTO" }) {
  const [estado, formAction, pendente] = useActionState(atualizarModoOperacao, estadoInicial);

  return (
    <form action={formAction} className="mb-8">
      <h2 className="text-lg font-semibold mb-1">Como a barbearia funciona</h2>
      <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-3">
        Isso só muda o painel do barbeiro — o histórico de atendimentos e os dados que já existem continuam intactos
        do mesmo jeito, não importa a opção escolhida.
      </p>
      <div className="grid sm:grid-cols-2 gap-3 mb-3">
        {OPCOES.map(({ valor, icon: Icon, titulo, descricao }) => (
          <label
            key={valor}
            className="flex items-start gap-3 cartao-painel bg-white dark:bg-black/25 border-2 border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm cursor-pointer has-[:checked]:border-orange-400 dark:has-[:checked]:border-[var(--dourado)] has-[:checked]:bg-orange-50 dark:has-[:checked]:bg-[var(--dourado)]/10"
          >
            <input
              type="radio"
              name="modoOperacao"
              value={valor}
              defaultChecked={modoAtual === valor}
              className="sr-only"
            />
            <span className="shrink-0 w-10 h-10 rounded-xl flex items-center justify-center bg-orange-50 dark:bg-[var(--dourado)]/15 text-orange-600 dark:text-[var(--dourado)]">
              <Icon className="w-5 h-5" />
            </span>
            <span>
              <span className="block font-semibold">{titulo}</span>
              <span className="block text-neutral-500 dark:text-neutral-400 text-xs mt-0.5">{descricao}</span>
            </span>
          </label>
        ))}
      </div>
      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Salvando..." : "Salvar"}
      </button>
      {estado.sucesso && <span className="ml-3 text-green-600 dark:text-green-400 text-sm">Salvo ✓</span>}
      {estado.erro && <p className="text-red-600 text-sm mt-2">{estado.erro}</p>}
    </form>
  );
}
