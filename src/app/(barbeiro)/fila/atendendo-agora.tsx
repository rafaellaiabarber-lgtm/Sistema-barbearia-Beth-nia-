"use client";

import { useEffect, useState } from "react";
import type { Servico, Produto } from "@prisma/client";
import { desfazerInicioAtendimento } from "@/lib/actions/fila";
import { marcarGiroResgatado } from "@/lib/actions/roleta";
import { itemCompleto, type ItemProgresso } from "@/lib/campanhas";
import { ConcluirForm } from "./concluir-form";

function formatarDuracao(segundos: number) {
  const m = Math.floor(segundos / 60);
  const s = segundos % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

export function AtendendoAgora({
  atendimentoId,
  clienteNome,
  chamadoEm,
  servicos,
  produtos,
  campanhas,
  comAvisoFixo,
  planoInfo,
  premiosPendentes,
  barbeiros,
  barbeiroIdAtual,
}: {
  atendimentoId: string;
  clienteNome: string;
  chamadoEm: Date;
  servicos: Servico[];
  produtos: Produto[];
  campanhas: { id: string; titulo: string | null; itens: ItemProgresso[] }[];
  comAvisoFixo?: boolean;
  planoInfo: { nome: string; cobertoHoje: boolean } | null;
  premiosPendentes: { id: string; ofertaNome: string }[];
  barbeiros?: { id: string; nome: string }[];
  barbeiroIdAtual?: string | null;
}) {
  // Começa igual ao horário do servidor (0s decorridos) pra não divergir na hidratação —
  // Date.now() direto no primeiro render ficaria diferente entre servidor e cliente.
  const [agora, setAgora] = useState(() => chamadoEm.getTime());
  const [finalizando, setFinalizando] = useState(false);

  useEffect(() => {
    const intervalo = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(intervalo);
  }, [chamadoEm]);

  const segundos = Math.max(0, Math.floor((agora - chamadoEm.getTime()) / 1000));
  const horaInicio = chamadoEm.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });

  if (finalizando) {
    return (
      <div className={`min-h-[70vh] flex flex-col items-center justify-center px-4 ${comAvisoFixo ? "pb-16" : ""}`}>
        <div className="w-full max-w-md">
          <p className="text-neutral-500 dark:text-neutral-400 text-center mb-4">
            Finalizando atendimento de <span className="font-semibold text-neutral-900 dark:text-white">{clienteNome}</span>
          </p>
          {planoInfo?.cobertoHoje && (
            <div className="bg-amber-50 dark:bg-amber-950 border border-amber-300 dark:border-amber-800 rounded-xl p-3 mb-4 text-center">
              <p className="text-amber-900 dark:text-amber-100 text-sm font-semibold">
                🎫 Este cliente tem o plano {planoInfo.nome} ativo
              </p>
              <p className="text-amber-800 dark:text-amber-200 text-xs mt-1">
                Confirme se é mesmo um corte avulso antes de cobrar.
              </p>
            </div>
          )}
          {planoInfo && !planoInfo.cobertoHoje && (
            <div className="bg-orange-50 dark:bg-orange-950 border border-orange-300 dark:border-orange-800 rounded-xl p-3 mb-4 text-center">
              <p className="text-orange-900 dark:text-orange-100 text-sm font-semibold">
                🎫 Este cliente tem o plano {planoInfo.nome}, mas hoje não é dia coberto
              </p>
              <p className="text-orange-800 dark:text-orange-200 text-xs mt-1">Pode cobrar avulso normalmente.</p>
            </div>
          )}
          {premiosPendentes.map((p) => (
            <div
              key={p.id}
              className="bg-lime-50 dark:bg-lime-950 border border-lime-300 dark:border-lime-800 rounded-xl p-3 mb-4 text-center"
            >
              <p className="text-lime-900 dark:text-lime-100 text-sm font-semibold">🎁 Ganhou na Roleta: {p.ofertaNome}</p>
              <p className="text-lime-800 dark:text-lime-200 text-xs mt-1 mb-2">
                Aplique o desconto manualmente e marque como resgatado.
              </p>
              <form action={marcarGiroResgatado.bind(null, p.id)}>
                <button className="text-xs rounded-lg bg-lime-600 hover:bg-lime-700 text-white font-semibold px-3 py-1.5">
                  Marcar prêmio como resgatado
                </button>
              </form>
            </div>
          ))}
          <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
            <ConcluirForm
              atendimentoId={atendimentoId}
              servicos={servicos}
              produtos={produtos}
              planoInfo={planoInfo}
              barbeiros={barbeiros}
              barbeiroIdAtual={barbeiroIdAtual}
            />
          </div>
          <button
            type="button"
            onClick={() => setFinalizando(false)}
            className="mt-4 w-full text-center text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 text-sm"
          >
            Voltar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-[70vh] flex flex-col items-center justify-center text-center px-4 ${comAvisoFixo ? "pb-16" : ""}`}>
      <p className="text-neutral-500 dark:text-neutral-400 text-lg mb-2">Atendendo agora</p>
      <p className="text-4xl font-black text-neutral-900 dark:text-white mb-2">{clienteNome}</p>
      {planoInfo?.cobertoHoje && (
        <p className="inline-block rounded-full bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400 text-sm font-medium px-3 py-1 mb-2">
          🎫 Assinante — plano {planoInfo.nome}
        </p>
      )}
      {planoInfo && !planoInfo.cobertoHoje && (
        <p className="inline-block rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 text-sm font-medium px-3 py-1 mb-2">
          🎫 Assinante (plano {planoInfo.nome}) — hoje é avulso
        </p>
      )}
      {premiosPendentes.length > 0 && (
        <p className="inline-block rounded-full bg-lime-100 dark:bg-lime-950 text-lime-700 dark:text-lime-400 text-sm font-medium px-3 py-1 mb-2">
          🎁 Ganhou na Roleta: {premiosPendentes.map((p) => p.ofertaNome).join(", ")}
        </p>
      )}
      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-1">Iniciado às {horaInicio}</p>
      <p
        className="text-3xl font-bold mb-8 tabular-nums text-orange-600 dark:text-[var(--dourado)]"
        style={{ textShadow: "0 0 24px color-mix(in srgb, var(--dourado) 50%, transparent)" }}
      >
        {formatarDuracao(segundos)}
      </p>

      {campanhas.map((c) => (
        <div
          key={c.id}
          className="w-full max-w-sm bg-amber-50 dark:bg-amber-950 border border-amber-200 rounded-xl p-4 mb-6 text-left"
        >
          <p className="text-amber-800 font-semibold text-sm mb-2">
            💡 {c.titulo ? c.titulo : "Aproveita e ofereça:"}
          </p>
          <ul className="space-y-1">
            {c.itens.map((item) => {
              const feito = itemCompleto(item);
              return (
                <li
                  key={item.itemId}
                  className={`flex items-center justify-between text-sm ${feito ? "text-green-700 dark:text-green-400 line-through" : "text-amber-900 dark:text-amber-100"}`}
                >
                  <span>{feito ? "✓ " : ""}{item.nome}</span>
                  <span className="font-semibold tabular-nums">
                    {item.quantidadeAtual}/{item.quantidadeAlvo}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <button
        type="button"
        onClick={() => setFinalizando(true)}
        style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
        className="w-full max-w-sm rounded-xl text-[var(--dourado-contraste)] font-bold text-lg py-4 mb-3 transition-all hover:brightness-[1.06] shadow-[0_10px_25px_-6px_rgba(255,185,40,0.45)]"
      >
        Finalizar atendimento
      </button>

      <form action={desfazerInicioAtendimento.bind(null, atendimentoId)}>
        <button type="submit" className="text-neutral-400 dark:text-neutral-500 hover:text-red-600 text-sm">
          Desfazer início
        </button>
      </form>
    </div>
  );
}
