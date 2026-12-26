"use client";

import { useActionState, useState } from "react";
import { salvarConfigAsaas, type ConfigAsaasState } from "@/lib/actions/asaas";

const estadoInicial: ConfigAsaasState = {};

export function ConfigAsaasForm({
  ambienteAtual,
  temChaveConfigurada,
}: {
  ambienteAtual: string;
  temChaveConfigurada: boolean;
}) {
  const [estado, formAction, pendente] = useActionState(salvarConfigAsaas, estadoInicial);
  const [ambiente, setAmbiente] = useState(ambienteAtual);

  return (
    <form
      action={formAction}
      className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm space-y-4"
    >
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-2">Ambiente</label>
        <div className="flex gap-2">
          <label
            className={`flex-1 text-center rounded-lg border px-3 py-2 text-sm cursor-pointer ${
              ambiente === "SANDBOX"
                ? "border-orange-400 bg-orange-50 dark:bg-orange-950"
                : "border-neutral-300 dark:border-neutral-600"
            }`}
          >
            <input
              type="radio"
              name="ambiente"
              value="SANDBOX"
              checked={ambiente === "SANDBOX"}
              onChange={() => setAmbiente("SANDBOX")}
              className="sr-only"
            />
            Sandbox (testes)
          </label>
          <label
            className={`flex-1 text-center rounded-lg border px-3 py-2 text-sm cursor-pointer ${
              ambiente === "PRODUCAO"
                ? "border-orange-400 bg-orange-50 dark:bg-orange-950"
                : "border-neutral-300 dark:border-neutral-600"
            }`}
          >
            <input
              type="radio"
              name="ambiente"
              value="PRODUCAO"
              checked={ambiente === "PRODUCAO"}
              onChange={() => setAmbiente("PRODUCAO")}
              className="sr-only"
            />
            Produção (real)
          </label>
        </div>
      </div>

      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
          Chave de API ({ambiente === "SANDBOX" ? "do Sandbox" : "de Produção"})
        </label>
        <input
          type="password"
          name="apiKey"
          placeholder={temChaveConfigurada ? "•••••••••••••••• (já configurada — deixe em branco pra manter)" : "Cole a chave de API aqui"}
          className="w-full rounded-lg bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-600 px-3 py-2 text-sm"
        />
        <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1">
          Fica em{" "}
          <strong>Integrações → Chaves de API</strong> no painel do Asaas — copie a chave do ambiente que você
          escolheu acima.
        </p>
      </div>

      <button
        type="submit"
        disabled={pendente}
        className="rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-60 text-white font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Salvando..." : "Salvar"}
      </button>
      {estado.sucesso && <p className="text-green-600 text-sm">Salvo!</p>}
      {estado.erro && <p className="text-red-600 text-sm">{estado.erro}</p>}
    </form>
  );
}
