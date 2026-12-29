"use client";

import { useActionState, useEffect, useRef } from "react";
import { criarPlano, type PlanoState } from "@/lib/actions/planos";
import { NOMES_DIAS_SEMANA } from "@/lib/assinaturas";

const estadoInicial: PlanoState = {};

export function NovoPlanoForm({ servicos }: { servicos: { id: string; nome: string }[] }) {
  const [estado, formAction, pendente] = useActionState(criarPlano, estadoInicial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.sucesso) {
      formRef.current?.reset();
    }
  }, [estado]);

  return (
    <form
      ref={formRef}
      action={formAction}
      className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 mb-6 flex flex-wrap items-end gap-3 shadow-sm"
    >
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Nome do plano</label>
        <input
          name="nome"
          required
          placeholder="Ex: Plano Mensal"
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-48"
        />
      </div>
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Preço mensal (R$)</label>
        <input
          name="preco"
          required
          placeholder="99,00"
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-28"
        />
      </div>
      <div>
        <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Serviços incluídos/mês</label>
        <input
          name="cota"
          type="number"
          min={1}
          required
          placeholder="4"
          className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-32"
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
              <input type="checkbox" name="diasSemana" value={i} className="accent-[var(--dourado)]" />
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
              <input type="checkbox" name="servicosInclusos" value={s.id} className="accent-[var(--dourado)]" />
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
              placeholder="deixe vazio pra sem limite"
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
            />
          </div>
          <label className="flex items-center gap-2 self-end pb-2">
            <input type="checkbox" name="maisVendido" className="w-4 h-4" />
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
              placeholder="ex: 10"
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Desconto em produtos (%)</label>
            <input
              name="descontoProdutosPercent"
              type="number"
              min={0}
              max={100}
              placeholder="ex: 10"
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
              placeholder="ex: 7"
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
              placeholder="ex: 2"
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
              placeholder={"Ex:\nToalha quentinha\nBebida cortesia\nPrioridade na fila"}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm w-full"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">
              Termos de uso — suba um PDF ou cole um link
            </label>
            <input
              name="termosArquivo"
              type="file"
              accept="application/pdf"
              className="block w-full text-sm text-neutral-600 dark:text-neutral-300 mb-1.5 file:mr-3 file:rounded-lg file:border-0 file:bg-orange-600 dark:file:bg-[var(--dourado)] file:text-white dark:file:text-neutral-900 file:text-sm file:font-semibold file:px-3 file:py-1.5 hover:file:bg-orange-700 dark:hover:file:bg-[var(--dourado-claro)]"
            />
            <input
              name="termosUrl"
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
        className="rounded-lg disabled:opacity-60 text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
      >
        {pendente ? "Adicionando..." : "Adicionar plano"}
      </button>
      {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
    </form>
  );
}
