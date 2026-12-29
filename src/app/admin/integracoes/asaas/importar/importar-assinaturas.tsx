"use client";

import { useState, useTransition } from "react";
import { CheckCircle2 } from "lucide-react";
import {
  buscarCandidatosImportacaoAsaas,
  confirmarCandidatoImportacaoAsaas,
  type CandidatoImportacaoAsaas,
} from "@/lib/actions/asaas";
import { formatarReais, formatarTelefone } from "@/lib/format";
import { Valor } from "../../../../valor";

function LinhaCandidato({ candidato }: { candidato: CandidatoImportacaoAsaas }) {
  const [confirmado, setConfirmado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, startTransition] = useTransition();

  const podeConfirmar = !!candidato.clienteEncontradoId && !!candidato.assinaturaLocalId;

  function confirmar() {
    if (!candidato.clienteEncontradoId || !candidato.assinaturaLocalId) return;
    setErro(null);
    startTransition(async () => {
      const resultado = await confirmarCandidatoImportacaoAsaas(
        candidato.clienteEncontradoId!,
        candidato.assinaturaLocalId!,
        candidato.asaasCustomerId,
        candidato.asaasSubscriptionId
      );
      if (resultado.erro) setErro(resultado.erro);
      else setConfirmado(true);
    });
  }

  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-3 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium text-sm">{candidato.asaasCustomerNome}</p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs">
            {candidato.asaasCustomerTelefone ? formatarTelefone(candidato.asaasCustomerTelefone) : "sem telefone"} ·{" "}
            <Valor>{formatarReais(candidato.valorCentavos)}</Valor>/mês no Asaas
          </p>
        </div>

        {confirmado ? (
          <span className="flex items-center gap-1 text-green-600 dark:text-green-400 text-sm font-medium">
            <CheckCircle2 className="w-4 h-4" /> Vinculado
          </span>
        ) : candidato.clienteEncontradoId ? (
          <div className="text-right">
            <p className="text-sm">
              → <span className="font-medium">{candidato.clienteEncontradoNome}</span>
            </p>
            {candidato.assinaturaLocalId ? (
              <p className="text-neutral-400 dark:text-neutral-500 text-xs">plano {candidato.assinaturaLocalPlanoNome}</p>
            ) : (
              <p className="text-amber-600 dark:text-amber-400 text-xs">
                sem assinatura local esperando vínculo — cadastre a assinatura desse cliente primeiro
              </p>
            )}
          </div>
        ) : (
          <p className="text-neutral-400 dark:text-neutral-500 text-sm">Nenhum cliente daqui bateu com esse telefone</p>
        )}

        {!confirmado && (
          <button
            type="button"
            onClick={confirmar}
            disabled={!podeConfirmar || pendente}
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg disabled:opacity-40 disabled:cursor-not-allowed text-[var(--dourado-contraste)] font-semibold px-3 py-1.5 text-sm shrink-0"
          >
            {pendente ? "Vinculando..." : "Confirmar vínculo"}
          </button>
        )}
      </div>
      {erro && <p className="text-red-600 text-xs mt-2">{erro}</p>}
    </div>
  );
}

export function ImportarAssinaturas() {
  const [candidatos, setCandidatos] = useState<CandidatoImportacaoAsaas[] | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function buscar() {
    setCarregando(true);
    setErro(null);
    const resultado = await buscarCandidatosImportacaoAsaas();
    if (resultado.erro) setErro(resultado.erro);
    else setCandidatos(resultado.candidatos ?? []);
    setCarregando(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={buscar}
        disabled={carregando}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm mb-4"
      >
        {carregando ? "Buscando no Asaas..." : "Buscar assinaturas no Asaas"}
      </button>

      {erro && <p className="text-red-600 text-sm mb-4">{erro}</p>}

      {candidatos && candidatos.length === 0 && (
        <p className="text-neutral-400 dark:text-neutral-500 text-sm">
          Nenhuma assinatura pendente de vínculo encontrada — ou já está tudo vinculado, ou não há assinaturas ativas
          no Asaas.
        </p>
      )}

      {candidatos && candidatos.length > 0 && (
        <div className="space-y-2">
          {candidatos.map((c) => (
            <LinhaCandidato key={c.asaasSubscriptionId} candidato={c} />
          ))}
        </div>
      )}
    </div>
  );
}
