"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Plano } from "@prisma/client";
import {
  atualizarPlano,
  alternarAtivoPlano,
  alternarOcultoNaVitrinePlano,
  excluirPlano,
  type PlanoState,
} from "@/lib/actions/planos";
import { formatarReais } from "@/lib/format";
import { NOMES_DIAS_SEMANA, formatarDiasSemana } from "@/lib/assinaturas";
import { useAoMudar } from "@/lib/use-ao-mudar";
import { Valor } from "../../valor";

const estadoInicial: PlanoState = {};

export function PlanoRow({
  plano,
  servicos,
  servicosInclusosIds,
}: {
  plano: Plano;
  servicos: { id: string; nome: string }[];
  servicosInclusosIds: string[];
}) {
  const [editando, setEditando] = useState(false);
  const acaoComId = atualizarPlano.bind(null, plano.id);
  const [estado, formAction, pendente] = useActionState(acaoComId, estadoInicial);
  const formRef = useRef<HTMLFormElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useAoMudar(estado, (estado) => {
    if (estado.sucesso) setEditando(false);
  });

  useEffect(() => {
    if (editando) rowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [editando]);

  return (
    <div
      ref={rowRef}
      className={`flex flex-wrap items-center justify-between gap-3 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm scroll-mt-20 ${
        !plano.ativo ? "opacity-50" : ""
      }`}
    >
      {editando ? (
        <form ref={formRef} action={formAction} className="flex flex-wrap items-end gap-3 w-full">
          <div className="w-full sm:w-auto">
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Nome</label>
            <input
              name="nome"
              required
              defaultValue={plano.nome}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full sm:w-40"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Preço mensal (R$)</label>
            <input
              name="preco"
              required
              defaultValue={(plano.precoCentavos / 100).toFixed(2).replace(".", ",")}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-24"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Serviços/mês</label>
            <input
              name="cota"
              type="number"
              min={1}
              required
              defaultValue={plano.servicosIncluidosPorMes}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-20"
            />
          </div>
          <div className="w-full">
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
              Dias que o plano cobre (deixe tudo desmarcado pra valer todo dia)
            </label>
            <div className="flex flex-wrap gap-2">
              {NOMES_DIAS_SEMANA.map((nome, i) => (
                <label
                  key={i}
                  className="flex items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-white/10 px-2.5 py-1.5 text-sm cursor-pointer has-[:checked]:bg-orange-50 has-[:checked]:border-orange-400 dark:has-[:checked]:bg-orange-950"
                >
                  <input
                    type="checkbox"
                    name="diasSemana"
                    value={i}
                    defaultChecked={plano.diasSemana.includes(i)}
                    className="accent-[var(--dourado)]"
                  />
                  {nome}
                </label>
              ))}
            </div>
          </div>
          <div className="w-full">
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
              Serviços inclusos nesse plano (aparecem como &quot;serviços para assinantes&quot; no agendamento público)
            </label>
            <div className="flex flex-wrap gap-2">
              {servicos.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center gap-1.5 rounded-lg border border-neutral-300 dark:border-white/10 px-2.5 py-1.5 text-sm cursor-pointer has-[:checked]:bg-orange-50 has-[:checked]:border-orange-400 dark:has-[:checked]:bg-orange-950"
                >
                  <input
                    type="checkbox"
                    name="servicosInclusos"
                    value={s.id}
                    defaultChecked={servicosInclusosIds.includes(s.id)}
                    className="accent-[var(--dourado)]"
                  />
                  {s.nome}
                </label>
              ))}
              {servicos.length === 0 && (
                <p className="text-neutral-400 dark:text-neutral-500 text-sm">Nenhum serviço ativo cadastrado ainda.</p>
              )}
            </div>
          </div>
          <details className="w-full">
            <summary className="cursor-pointer text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline select-none">
              Mais opções (vagas, destaque, descontos...)
            </summary>
            <div className="mt-3 grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Limite de vagas</label>
                <input
                  name="vagasLimite"
                  type="number"
                  min={1}
                  defaultValue={plano.vagasLimite ?? ""}
                  placeholder="deixe vazio pra sem limite"
                  className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
                />
              </div>
              <label className="flex items-center gap-2 self-end pb-2">
                <input type="checkbox" name="maisVendido" defaultChecked={plano.maisVendido} className="w-4 h-4" />
                <span className="text-sm">Mostrar selo &quot;Mais vendido&quot;</span>
              </label>
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                  Desconto em serviços extras (%)
                </label>
                <input
                  name="descontoServicosExtraPercent"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={plano.descontoServicosExtraPercent ?? ""}
                  className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                  Desconto em produtos (%)
                </label>
                <input
                  name="descontoProdutosPercent"
                  type="number"
                  min={0}
                  max={100}
                  defaultValue={plano.descontoProdutosPercent ?? ""}
                  className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                  Antecedência mínima pra agendar (dias)
                </label>
                <input
                  name="antecedenciaMinimaDias"
                  type="number"
                  min={0}
                  defaultValue={plano.antecedenciaMinimaDias ?? ""}
                  className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                  Serviços simultâneos permitidos
                </label>
                <input
                  name="maxServicosSimultaneos"
                  type="number"
                  min={1}
                  defaultValue={plano.maxServicosSimultaneos ?? ""}
                  className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                  Benefícios do plano (um por linha — aparecem na página pública, em &quot;Confira as vantagens&quot;)
                </label>
                <textarea
                  name="beneficios"
                  rows={4}
                  defaultValue={plano.beneficios ?? ""}
                  placeholder={"Ex:\nToalha quentinha\nBebida cortesia\nPrioridade na fila"}
                  className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                  Termos de uso — suba um PDF ou cole um link
                </label>
                {plano.termosUrl && (
                  <a
                    href={plano.termosUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs text-orange-600 dark:text-[var(--dourado)] hover:underline mb-1.5"
                  >
                    Ver termos atuais
                  </a>
                )}
                <input
                  name="termosArquivo"
                  type="file"
                  accept="application/pdf"
                  className="block w-full text-sm text-neutral-600 dark:text-neutral-300 mb-1.5 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-600 dark:file:bg-[var(--dourado)] file:text-white dark:file:text-neutral-900 file:text-sm file:font-semibold file:px-3 file:py-1.5 hover:file:bg-orange-700 dark:hover:file:bg-[var(--dourado-claro)]"
                />
                <input
                  name="termosUrl"
                  defaultValue={plano.termosUrl ?? ""}
                  placeholder="ou cole um link: https://..."
                  className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
                />
              </div>
            </div>
          </details>

          <button
            type="submit"
            disabled={pendente}
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] text-sm font-semibold px-3 py-2"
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
            <p className="font-semibold">
              {plano.nome}
              {plano.maisVendido && (
                <span className="ml-2 align-middle text-[10px] font-bold uppercase bg-blue-600 text-white px-1.5 py-0.5 rounded">
                  Mais vendido
                </span>
              )}
              {plano.ocultoNaVitrine && (
                <span className="ml-2 align-middle text-[10px] font-bold uppercase bg-neutral-500 text-white px-1.5 py-0.5 rounded">
                  Oculto da página
                </span>
              )}
            </p>
            <p className="text-neutral-500 dark:text-neutral-400 text-sm">
              <Valor>{formatarReais(plano.precoCentavos)}</Valor>/mês · {plano.servicosIncluidosPorMes} serviço(s)
              incluído(s) por mês · cobre {formatarDiasSemana(plano.diasSemana)}
              {plano.vagasLimite !== null && <> · limite de {plano.vagasLimite} vaga(s)</>}
              {servicosInclusosIds.length > 0 && (
                <>
                  {" · "}
                  serviços do plano:{" "}
                  {servicos
                    .filter((s) => servicosInclusosIds.includes(s.id))
                    .map((s) => s.nome)
                    .join(", ")}
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setEditando(true)}
              className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]"
            >
              Editar
            </button>
            <form action={alternarAtivoPlano.bind(null, plano.id, !plano.ativo)}>
              <button className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]">
                {plano.ativo ? "Desativar" : "Ativar"}
              </button>
            </form>
            <form action={alternarOcultoNaVitrinePlano.bind(null, plano.id, !plano.ocultoNaVitrine)}>
              <button
                title="Plano continua ativo, só não aparece na página pública do clube"
                className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]"
              >
                {plano.ocultoNaVitrine ? "Mostrar na página" : "Ocultar da página"}
              </button>
            </form>
            <form action={excluirPlano.bind(null, plano.id)}>
              <button className="text-sm text-neutral-400 dark:text-neutral-500 hover:text-red-600">Excluir</button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
