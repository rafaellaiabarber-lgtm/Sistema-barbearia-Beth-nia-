"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Produto } from "@prisma/client";
import { atualizarProduto, alternarAtivoProduto, excluirProduto, type ProdutoState } from "@/lib/actions/produtos";
import { formatarReais } from "@/lib/format";
import { useAoMudar } from "@/lib/use-ao-mudar";
import { ComissaoProdutoForm } from "./comissao-produto-form";
import { Valor } from "../../valor";

const estadoInicial: ProdutoState = {};

export function ProdutoRow({ produto }: { produto: Produto }) {
  const [editando, setEditando] = useState(false);
  const acaoComId = atualizarProduto.bind(null, produto.id);
  const [estado, formAction, pendente] = useActionState(acaoComId, estadoInicial);
  const rowRef = useRef<HTMLDivElement>(null);

  useAoMudar(estado, (estado) => {
    if (estado.sucesso) setEditando(false);
  });

  useEffect(() => {
    if (editando) rowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [editando]);

  const margemCentavos = produto.precoCentavos - produto.custoCentavos;

  return (
    <div
      ref={rowRef}
      className={`flex flex-wrap items-center justify-between gap-3 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm scroll-mt-20 ${
        !produto.ativo ? "opacity-50" : ""
      }`}
    >
      {editando ? (
        <form action={formAction} className="flex flex-wrap items-end gap-3 w-full">
          <div className="w-full sm:w-auto">
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Nome</label>
            <input
              name="nome"
              required
              defaultValue={produto.nome}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-full sm:w-40"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Preço (R$)</label>
            <input
              name="preco"
              required
              defaultValue={(produto.precoCentavos / 100).toFixed(2).replace(".", ",")}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-24"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Custo (R$)</label>
            <input
              name="custo"
              defaultValue={(produto.custoCentavos / 100).toFixed(2).replace(".", ",")}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 px-3 py-2 text-sm w-24"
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
            <p className="font-semibold">{produto.nome}</p>
            <p className="text-neutral-500 dark:text-neutral-400 text-sm">
              preço <Valor>{formatarReais(produto.precoCentavos)}</Valor> · custo <Valor>{formatarReais(produto.custoCentavos)}</Valor> · margem{" "}
              <span className={margemCentavos < 0 ? "text-red-600 font-medium" : "text-green-600 font-medium"}>
                <Valor>{formatarReais(margemCentavos)}</Valor>
              </span>{" "}
              ·{" "}
              {produto.comissaoPercentual !== null
                ? `comissão: ${produto.comissaoPercentual}%`
                : "sem comissão pro barbeiro"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <div className="flex flex-col items-start gap-1">
              <span className="text-xs text-neutral-400 dark:text-neutral-500">Comissão</span>
              <ComissaoProdutoForm produtoId={produto.id} comissaoPercentual={produto.comissaoPercentual} />
            </div>
            <button
              type="button"
              onClick={() => setEditando(true)}
              className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]"
            >
              Editar
            </button>
            <form action={alternarAtivoProduto.bind(null, produto.id, !produto.ativo)}>
              <button className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]">
                {produto.ativo ? "Desativar" : "Ativar"}
              </button>
            </form>
            <form action={excluirProduto.bind(null, produto.id)}>
              <button className="text-sm text-neutral-400 dark:text-neutral-500 hover:text-red-600">Excluir</button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}
