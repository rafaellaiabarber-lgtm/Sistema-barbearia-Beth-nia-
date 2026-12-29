"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { Barbeiro, Usuario } from "@prisma/client";
import { atualizarBarbeiro, alternarAtivoBarbeiro, excluirBarbeiro, type BarbeiroState } from "@/lib/actions/barbeiros";
import { formatarReais } from "@/lib/format";
import { useAoMudar } from "@/lib/use-ao-mudar";
import { FotoBarbeiroForm } from "./foto-barbeiro-form";

const estadoInicial: BarbeiroState = {};

export function BarbeiroRow({ barbeiro }: { barbeiro: Barbeiro & { usuario: Usuario | null } }) {
  const [editando, setEditando] = useState(false);
  const acaoComId = atualizarBarbeiro.bind(null, barbeiro.id);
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
      className={`cartao-painel flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm scroll-mt-20 ${
        !barbeiro.ativo ? "opacity-50" : ""
      }`}
    >
      {editando ? (
        <form ref={formRef} action={formAction} className="flex flex-wrap items-end gap-3 w-full">
          <div className="w-full sm:w-auto">
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Nome</label>
            <input
              name="nome"
              required
              defaultValue={barbeiro.nome}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 w-full sm:w-40"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Telefone</label>
            <input
              name="telefone"
              defaultValue={barbeiro.telefone ?? ""}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 w-36"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Comissão (%)</label>
            <input
              name="comissao"
              type="number"
              min={0}
              max={100}
              required
              defaultValue={barbeiro.comissaoPercentual}
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 w-20"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Meta mensal de comissão (R$)</label>
            <input
              name="metaFaturamento"
              inputMode="decimal"
              placeholder="ex: 2500,00"
              defaultValue={
                barbeiro.metaFaturamentoCentavos != null ? (barbeiro.metaFaturamentoCentavos / 100).toFixed(2).replace(".", ",") : ""
              }
              className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 w-28"
            />
            <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-1 w-40">
              Quanto ele deve receber de comissão no mês — não o preço cheio cobrado do cliente.
            </p>
          </div>
          {barbeiro.usuario && (
            <>
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Usuário (login)</label>
                <input
                  name="login"
                  required
                  defaultValue={barbeiro.usuario.login}
                  className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 w-32"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Nova senha</label>
                <input
                  name="senha"
                  type="password"
                  placeholder="deixe em branco pra manter"
                  autoComplete="new-password"
                  className="rounded-lg bg-white dark:bg-black/30 border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60 w-44"
                />
              </div>
            </>
          )}
          <button
            type="submit"
            disabled={pendente}
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg text-[var(--dourado-contraste)] text-sm font-semibold px-3 py-2 disabled:opacity-60"
          >
            {pendente ? "Salvando..." : "Salvar"}
          </button>
          <button
            type="button"
            onClick={() => setEditando(false)}
            className="text-sm text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white px-2 py-2"
          >
            Cancelar
          </button>
          {estado.erro && <p className="text-red-600 text-sm w-full">{estado.erro}</p>}
        </form>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <FotoBarbeiroForm barbeiroId={barbeiro.id} nome={barbeiro.nome} fotoUrl={barbeiro.fotoUrl} />
            <div>
              <p className="font-semibold">{barbeiro.nome}</p>
              <p className="text-neutral-500 dark:text-neutral-400 text-sm">
                {barbeiro.telefone ?? "sem telefone"} · comissão {barbeiro.comissaoPercentual}% · login:{" "}
                {barbeiro.usuario?.login}
                {barbeiro.metaFaturamentoCentavos != null && (
                  <> · meta mensal de comissão {formatarReais(barbeiro.metaFaturamentoCentavos)}</>
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => setEditando(true)}
              className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]"
            >
              Editar
            </button>
            <form action={alternarAtivoBarbeiro.bind(null, barbeiro.id, !barbeiro.ativo)}>
              <button className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-orange-600 dark:hover:text-[var(--dourado)]">
                {barbeiro.ativo ? "Desativar" : "Ativar"}
              </button>
            </form>
            {!barbeiro.ativo && (
              <form
                action={excluirBarbeiro.bind(null, barbeiro.id)}
                onSubmit={(e) => {
                  if (!confirm(`Excluir ${barbeiro.nome}? Se ele já tiver atendimentos ou comissões no histórico, ele só continuará desativado.`)) {
                    e.preventDefault();
                  }
                }}
              >
                <button type="submit" className="text-sm text-neutral-400 dark:text-neutral-500 hover:text-red-600">
                  Excluir
                </button>
              </form>
            )}
          </div>
        </>
      )}
    </div>
  );
}
