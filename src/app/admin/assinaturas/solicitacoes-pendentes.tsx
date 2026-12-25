"use client";

import { useActionState } from "react";
import { confirmarSolicitacaoAssinatura, recusarSolicitacaoAssinatura } from "@/lib/actions/marketing";
import { linkWhatsApp, formatarTelefone } from "@/lib/format";

type Solicitacao = {
  id: string;
  clienteNome: string;
  clienteTelefone: string;
  planoNome: string;
  criadoEm: string;
};

function LinhaSolicitacao({ solicitacao }: { solicitacao: Solicitacao }) {
  const acaoConfirmar = confirmarSolicitacaoAssinatura.bind(null, solicitacao.id);
  const [estado, formAction, pendente] = useActionState(acaoConfirmar, {});

  return (
    <div className="border-t border-amber-200 dark:border-amber-800 pt-3 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div>
          <p className="font-semibold">{solicitacao.clienteNome}</p>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">
            {solicitacao.planoNome} ·{" "}
            <a href={linkWhatsApp(solicitacao.clienteTelefone)} className="hover:underline" target="_blank">
              {formatarTelefone(solicitacao.clienteTelefone)}
            </a>
          </p>
        </div>
        <p className="text-neutral-400 dark:text-neutral-500 text-xs">
          {new Date(solicitacao.criadoEm).toLocaleString("pt-BR")}
        </p>
      </div>
      <form action={formAction} className="flex flex-wrap items-end gap-2">
        <div>
          <label className="block text-xs text-neutral-400 dark:text-neutral-500 mb-1">Dia de vencimento</label>
          <input
            name="diaVencimento"
            type="number"
            min={1}
            max={31}
            defaultValue={5}
            className="w-20 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-600 px-2 py-1.5 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={pendente}
          className="rounded-lg bg-green-600 hover:bg-green-700 text-white font-semibold px-3 py-1.5 text-sm disabled:opacity-60"
        >
          {pendente ? "..." : "Confirmar e liberar"}
        </button>
        <button
          type="button"
          onClick={() => recusarSolicitacaoAssinatura(solicitacao.id)}
          className="rounded-lg border border-neutral-300 dark:border-neutral-600 px-3 py-1.5 text-sm text-neutral-500 dark:text-neutral-400 hover:text-red-600"
        >
          Recusar
        </button>
      </form>
      {estado.erro && <p className="text-red-600 text-xs mt-2">{estado.erro}</p>}
    </div>
  );
}

export function SolicitacoesPendentes({ solicitacoes }: { solicitacoes: Solicitacao[] }) {
  return (
    <div className="bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-xl p-5 shadow-sm mb-6 space-y-3">
      <div>
        <h2 className="font-semibold">Solicitações do Clube pendentes</h2>
        <p className="text-amber-800 dark:text-amber-200 text-xs">
          Essas pessoas disseram que já pagaram o plano na página do clube. Confira o pagamento e confirme pra
          liberar o agendamento.
        </p>
      </div>
      {solicitacoes.map((s) => (
        <LinhaSolicitacao key={s.id} solicitacao={s} />
      ))}
    </div>
  );
}
