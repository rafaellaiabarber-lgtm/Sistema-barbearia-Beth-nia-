"use client";

import { useActionState, useState } from "react";
import type { Servico, Produto } from "@prisma/client";
import { concluirAtendimento, type ConcluirState } from "@/lib/actions/fila";
import { formatarReais } from "@/lib/format";
import { SeletorFormaPagamento } from "../../forma-pagamento-selector";
import { Valor } from "../../valor";

const estadoInicial: ConcluirState = {};

export function ConcluirForm({
  atendimentoId,
  servicos,
  produtos,
  planoInfo,
  barbeiros,
  barbeiroIdAtual,
}: {
  atendimentoId: string;
  servicos: Servico[];
  produtos: Produto[];
  planoInfo: { nome: string; cobertoHoje: boolean } | null;
  barbeiros?: { id: string; nome: string }[];
  barbeiroIdAtual?: string | null;
}) {
  const acaoComId = concluirAtendimento.bind(null, atendimentoId);
  const [estado, formAction, pendente] = useActionState(acaoComId, estadoInicial);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [quantidadesProduto, setQuantidadesProduto] = useState<Record<string, number>>({});
  const [cobertoPorAssinatura, setCobertoPorAssinatura] = useState(false);

  function alternarServico(id: string) {
    setSelecionados((atual) => (atual.includes(id) ? atual.filter((s) => s !== id) : [...atual, id]));
  }

  function ajustarQuantidadeProduto(id: string, delta: number) {
    setQuantidadesProduto((atual) => {
      const nova = Math.max(0, (atual[id] ?? 0) + delta);
      return { ...atual, [id]: nova };
    });
  }

  const totalServicosCentavos = servicos
    .filter((s) => selecionados.includes(s.id))
    .reduce((soma, s) => soma + s.precoCentavos, 0);

  const produtosSelecionados = produtos
    .map((p) => ({ produto: p, quantidade: quantidadesProduto[p.id] ?? 0 }))
    .filter((p) => p.quantidade > 0);
  const totalProdutosCentavos = produtosSelecionados.reduce(
    (soma, p) => soma + p.produto.precoCentavos * p.quantidade,
    0
  );

  const totalCentavos = (cobertoPorAssinatura ? 0 : totalServicosCentavos) + totalProdutosCentavos;
  const precisaFormaPagamento = !cobertoPorAssinatura || totalProdutosCentavos > 0;

  return (
    <form action={formAction}>
      {barbeiros && barbeiros.length > 0 && (
        <div className="mb-3">
          <label className="block text-neutral-700 dark:text-neutral-200 text-sm font-semibold mb-1">
            Barbeiro que atendeu:
          </label>
          <select
            name="barbeiroId"
            defaultValue={barbeiroIdAtual ?? ""}
            className="w-full rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60"
          >
            {barbeiros.map((b) => (
              <option key={b.id} value={b.id}>
                {b.nome}
              </option>
            ))}
          </select>
        </div>
      )}

      {planoInfo?.cobertoHoje && (
        <label className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950 border border-amber-300 dark:border-amber-800 rounded-xl p-3 mb-3 cursor-pointer">
          <input
            type="checkbox"
            name="cobertoPorAssinatura"
            checked={cobertoPorAssinatura}
            onChange={(e) => setCobertoPorAssinatura(e.target.checked)}
            className="mt-0.5 accent-amber-600"
          />
          <span className="text-amber-900 dark:text-amber-100 text-sm">
            <span className="font-semibold">Atendimento coberto pela assinatura</span> — não cobra pelo(s) serviço(s), entra no rateio da assinatura no fim do mês.
          </span>
        </label>
      )}

      <p className="text-neutral-700 dark:text-neutral-200 text-sm font-semibold mb-2">Serviço(s) realizado(s):</p>
      <div className="grid grid-cols-2 gap-2 mb-3">
        {servicos.map((s) => {
          const ativo = selecionados.includes(s.id);
          return (
            <button
              type="button"
              key={s.id}
              onClick={() => alternarServico(s.id)}
              style={ativo ? { borderColor: "var(--dourado)" } : undefined}
              className={`rounded-lg border-2 px-3 py-2 text-left text-sm transition-colors ${
                ativo
                  ? "bg-orange-50 dark:bg-[var(--dourado)]/10"
                  : "border-neutral-200 dark:border-white/10 bg-white dark:bg-black/25 hover:border-neutral-300 dark:hover:border-white/20"
              }`}
            >
              <span className="block text-neutral-900 dark:text-white font-medium">{s.nome}</span>
              <span className="block text-orange-600 dark:text-[var(--dourado)] text-xs">
                {cobertoPorAssinatura ? "coberto pela assinatura" : <Valor>{formatarReais(s.precoCentavos)}</Valor>}
              </span>
            </button>
          );
        })}
      </div>
      {selecionados.map((id) => (
        <input key={id} type="hidden" name="servicoIds" value={id} />
      ))}

      {produtos.length > 0 && (
        <>
          <p className="text-neutral-700 dark:text-neutral-200 text-sm font-semibold mb-2">Produto(s) vendido(s) (opcional):</p>
          <div className="space-y-2 mb-3">
            {produtos.map((p) => {
              const quantidade = quantidadesProduto[p.id] ?? 0;
              return (
                <div
                  key={p.id}
                  style={quantidade > 0 ? { borderColor: "var(--dourado)" } : undefined}
                  className={`flex items-center justify-between gap-3 rounded-lg border-2 px-3 py-2 text-sm transition-colors ${
                    quantidade > 0
                      ? "bg-orange-50 dark:bg-[var(--dourado)]/10"
                      : "border-neutral-200 dark:border-white/10 bg-white dark:bg-black/25"
                  }`}
                >
                  <div>
                    <span className="block text-neutral-900 dark:text-white font-medium">{p.nome}</span>
                    <span className="block text-orange-600 dark:text-[var(--dourado)] text-xs"><Valor>{formatarReais(p.precoCentavos)}</Valor></span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => ajustarQuantidadeProduto(p.id, -1)}
                      disabled={quantidade === 0}
                      className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-white/10 text-neutral-600 dark:text-neutral-300 disabled:opacity-40 font-bold"
                    >
                      −
                    </button>
                    <span className="w-5 text-center font-semibold text-neutral-900 dark:text-white">{quantidade}</span>
                    <button
                      type="button"
                      onClick={() => ajustarQuantidadeProduto(p.id, 1)}
                      className="w-8 h-8 rounded-lg border border-neutral-300 dark:border-white/10 text-neutral-600 dark:text-neutral-300 font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {produtosSelecionados.map((p) => (
            <span key={p.produto.id}>
              <input type="hidden" name="produtoIds" value={p.produto.id} />
              <input type="hidden" name="produtoQuantidades" value={p.quantidade} />
            </span>
          ))}
        </>
      )}

      {totalCentavos > 0 && (
        <p className="text-orange-600 dark:text-[var(--dourado)] font-semibold mb-3">Total: <Valor>{formatarReais(totalCentavos)}</Valor></p>
      )}

      {precisaFormaPagamento && (
        <>
          <p className="text-neutral-700 dark:text-neutral-200 text-sm font-semibold mb-2">Forma de pagamento:</p>
          <div className="mb-3">
            <SeletorFormaPagamento />
          </div>
        </>
      )}

      {estado.erro && <p className="text-red-600 text-sm mb-3">{estado.erro}</p>}

      <button
        type="submit"
        disabled={pendente}
        style={{ backgroundImage: "linear-gradient(to right, var(--verde-esmeralda), var(--color-emerald-600))" }}
        className="rounded-lg text-white disabled:opacity-60 px-4 py-2 font-semibold shadow-[0_10px_25px_-6px_rgba(0,214,143,0.4)]"
      >
        {pendente ? "Concluindo..." : "Concluir atendimento"}
      </button>
    </form>
  );
}
