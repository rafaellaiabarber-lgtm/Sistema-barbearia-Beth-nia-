"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Trophy, Lock } from "lucide-react";
import type { Servico } from "@prisma/client";
import {
  atualizarServico,
  alternarAtivoServico,
  alternarPontuaRanking,
  alternarCategoriaServico,
  alternarOcultarValorCliente,
  excluirServico,
  type ServicoState,
} from "@/lib/actions/servicos";
import { formatarReais } from "@/lib/format";
import { useAoMudar } from "@/lib/use-ao-mudar";
import { ComissaoServicoForm } from "./comissao-servico-form";
import { CustoServicoForm } from "./custo-servico-form";
import { FichasServicoForm } from "./fichas-servico-form";
import { Valor } from "../../valor";

const estadoInicial: ServicoState = {};

export function ServicoRow({ servico, comissoesPadrao }: { servico: Servico; comissoesPadrao: number[] }) {
  const [editando, setEditando] = useState(false);
  const acaoComId = atualizarServico.bind(null, servico.id);
  const [estado, formAction, pendente] = useActionState(acaoComId, estadoInicial);
  const formRef = useRef<HTMLFormElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useAoMudar(estado, (estado) => {
    if (estado.sucesso) {
      setEditando(false);
    }
  });

  useEffect(() => {
    if (editando) {
      rowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [editando]);

  const margemCentavos = servico.precoCentavos - servico.custoCentavos;

  const percentuaisAplicaveis = servico.comissaoPercentual !== null ? [servico.comissaoPercentual] : comissoesPadrao;
  const comissaoValoresCentavos = percentuaisAplicaveis.map((p) => Math.round((servico.precoCentavos * p) / 100));
  const comissaoMinCentavos = comissaoValoresCentavos.length > 0 ? Math.min(...comissaoValoresCentavos) : null;
  const comissaoMaxCentavos = comissaoValoresCentavos.length > 0 ? Math.max(...comissaoValoresCentavos) : null;

  return (
    <div
      ref={rowRef}
      className={`flex flex-wrap items-center justify-between gap-3 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm scroll-mt-20 ${
        !servico.ativo ? "opacity-50" : ""
      }`}
    >
      {editando ? (
        <form ref={formRef} action={formAction} className="flex flex-wrap items-end gap-3 w-full">
          <div className="w-full sm:w-auto">
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Nome</label>
            <input
              name="nome"
              required
              defaultValue={servico.nome}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-full sm:w-40"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Preço (R$)</label>
            <input
              name="preco"
              required
              defaultValue={(servico.precoCentavos / 100).toFixed(2).replace(".", ",")}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-24"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Duração (min)</label>
            <input
              name="duracao"
              type="number"
              defaultValue={servico.duracaoMinutos}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-20"
            />
          </div>
          <button
            type="submit"
            disabled={pendente}
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg text-[var(--dourado-contraste)] disabled:opacity-60 text-sm font-semibold px-3 py-2"
          >
            {pendente ? "Salvando..." : "Salvar"}
          </button>
          <button
            type="button"
            onClick={() => setEditando(false)}
            className="text-sm text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 px-2 py-2"
          >
            Cancelar
          </button>
          {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
        </form>
      ) : (
        <>
          <div>
            <p className="font-semibold">{servico.nome}</p>
            <p className="text-neutral-500 dark:text-neutral-400 text-sm">
              preço <Valor>{formatarReais(servico.precoCentavos)}</Valor> · custo <Valor>{formatarReais(servico.custoCentavos)}</Valor> ·
              margem{" "}
              <span className={margemCentavos < 0 ? "text-red-600 font-medium" : "text-green-600 font-medium"}>
                <Valor>{formatarReais(margemCentavos)}</Valor>
              </span>{" "}
              · {servico.duracaoMinutos} min ·{" "}
              {servico.comissaoPercentual !== null
                ? `comissão própria: ${servico.comissaoPercentual}%`
                : "comissão: padrão do barbeiro"}{" "}
              {comissaoMinCentavos !== null && (
                <span className="text-green-700 dark:text-green-400 font-medium">
                  (
                  {comissaoMinCentavos === comissaoMaxCentavos ? (
                    <Valor>{formatarReais(comissaoMinCentavos)}</Valor>
                  ) : (
                    <>
                      <Valor>{formatarReais(comissaoMinCentavos)}</Valor>–<Valor>{formatarReais(comissaoMaxCentavos!)}</Valor>
                    </>
                  )}
                  )
                </span>
              )}{" "}
              · {servico.fichas} ficha(s)
              {" · "}
              <span className={servico.categoria === "EXTRA" ? "text-amber-600 dark:text-amber-400" : "text-neutral-500 dark:text-neutral-400"}>
                {servico.categoria === "EXTRA" ? "serviço extra" : "corte/barba (principal)"}
              </span>
              {servico.ocultarValorCliente && (
                <>
                  {" · "}
                  <span className="text-blue-600 dark:text-blue-400">valor oculto pro cliente</span>
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="flex flex-col items-start gap-1">
              <span className="text-xs text-neutral-400 dark:text-neutral-500">Custo</span>
              <CustoServicoForm servicoId={servico.id} custoCentavos={servico.custoCentavos} />
            </div>
            <div className="flex flex-col items-start gap-1">
              <span className="text-xs text-neutral-400 dark:text-neutral-500">Comissão</span>
              <ComissaoServicoForm servicoId={servico.id} comissaoPercentual={servico.comissaoPercentual} />
            </div>
            <div className="flex flex-col items-start gap-1">
              <span className="text-xs text-neutral-400 dark:text-neutral-500" title="Usado na Distribuição das assinaturas pra dividir o fundo proporcionalmente">
                Fichas
              </span>
              <FichasServicoForm servicoId={servico.id} fichas={servico.fichas} />
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => setEditando(true)}
                className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]"
              >
                Editar
              </button>
              <form
                action={alternarCategoriaServico.bind(
                  null,
                  servico.id,
                  servico.categoria === "EXTRA" ? "PRINCIPAL" : "EXTRA"
                )}
              >
                <button
                  className={`text-sm ${servico.categoria === "EXTRA" ? "text-amber-600 dark:text-amber-400 hover:text-amber-800" : "text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]"}`}
                  title="Usado no resumo dos '3 motores' na Visão geral: Corte/Barba, Produtos e Serviços extras"
                >
                  {servico.categoria === "EXTRA" ? "Marcar como principal" : "Marcar como extra"}
                </button>
              </form>
              <form action={alternarPontuaRanking.bind(null, servico.id, !servico.pontuaRanking)}>
                <button
                  className={`flex items-center gap-1 text-sm ${servico.pontuaRanking ? "text-orange-600 dark:text-[var(--dourado)] hover:text-orange-800" : "text-neutral-400 dark:text-neutral-500 hover:text-orange-600 dark:hover:text-[var(--dourado)]"}`}
                  title="Se conta pontos no Ranking dos barbeiros quando esse serviço é feito"
                >
                  {servico.pontuaRanking && <Trophy className="w-3.5 h-3.5" />}
                  {servico.pontuaRanking ? "Conta no ranking" : "Não conta no ranking"}
                </button>
              </form>
              <form action={alternarOcultarValorCliente.bind(null, servico.id, !servico.ocultarValorCliente)}>
                <button
                  className={`flex items-center gap-1 text-sm ${servico.ocultarValorCliente ? "text-blue-600 dark:text-blue-400 hover:text-blue-800" : "text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]"}`}
                  title="No agendamento público o cliente vê R$ 0,00 pra esse serviço — pra equipe (admin, comissão, relatórios) o valor continua normal"
                >
                  {servico.ocultarValorCliente && <Lock className="w-3.5 h-3.5" />}
                  {servico.ocultarValorCliente ? "Valor oculto pro cliente" : "Ocultar valor pro cliente"}
                </button>
              </form>
              <form action={alternarAtivoServico.bind(null, servico.id, !servico.ativo)}>
                <button className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]">
                  {servico.ativo ? "Desativar" : "Ativar"}
                </button>
              </form>
              <form action={excluirServico.bind(null, servico.id)}>
                <button className="text-sm text-neutral-400 dark:text-neutral-500 hover:text-red-600">Excluir</button>
              </form>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
