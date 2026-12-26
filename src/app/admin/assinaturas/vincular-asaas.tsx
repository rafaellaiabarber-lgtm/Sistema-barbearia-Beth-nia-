"use client";

import { useActionState } from "react";
import { vincularAssinaturaAsaas, type VincularAssinaturaAsaasState } from "@/lib/actions/asaas";

const estadoInicial: VincularAssinaturaAsaasState = {};

export function VincularAsaas({
  assinaturaId,
  asaasSubscriptionIdAtual,
}: {
  assinaturaId: string;
  asaasSubscriptionIdAtual: string | null;
}) {
  const acaoComId = vincularAssinaturaAsaas.bind(null, assinaturaId);
  const [estado, formAction, pendente] = useActionState(acaoComId, estadoInicial);

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
          ID da assinatura no Asaas (pra liberar o pagamento automático)
        </label>
        <input
          name="asaasSubscriptionId"
          defaultValue={asaasSubscriptionIdAtual ?? ""}
          placeholder="sub_xxxxxxxxxxxx"
          className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-600 px-3 py-1.5 text-sm w-56"
        />
      </div>
      <button
        type="submit"
        disabled={pendente}
        className="rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-600 px-3 py-1.5 text-sm font-medium hover:border-orange-400 disabled:opacity-60"
      >
        {pendente ? "Salvando..." : "Vincular"}
      </button>
      {asaasSubscriptionIdAtual && (
        <span className="text-green-600 text-xs">✓ vinculado</span>
      )}
      {estado.erro && <p className="text-red-600 text-xs w-full">{estado.erro}</p>}
    </form>
  );
}
