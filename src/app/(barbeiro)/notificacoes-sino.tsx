"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Bell } from "lucide-react";
import { marcarNotificacaoLida, marcarTodasNotificacoesLidas } from "@/lib/actions/notificacoes";

export type NotificacaoItem = {
  id: string;
  mensagem: string;
  link: string | null;
  lida: boolean;
  criadaEm: Date;
};

const LARGURA_PAINEL = 320;

function tempoRelativo(data: Date): string {
  const minutos = Math.max(0, Math.floor((Date.now() - data.getTime()) / 60000));
  if (minutos < 1) return "agora mesmo";
  if (minutos < 60) return `há ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `há ${horas}h`;
  return `há ${Math.floor(horas / 24)}d`;
}

export function NotificacoesSino({ notificacoes, className = "" }: { notificacoes: NotificacaoItem[]; className?: string }) {
  const [lista, setLista] = useState(notificacoes);
  const [aberto, setAberto] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [montado, setMontado] = useState(false);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const [, iniciarTransicao] = useTransition();
  const naoLidas = lista.filter((n) => !n.lida).length;

  useEffect(() => {
    // Portal só pode renderizar depois de montado no navegador (document não existe no SSR).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMontado(true);
  }, []);

  // Calcula a posição na tela (em vez de confiar em CSS absolute) porque o sino, no sidebar
  // desktop, fica dentro de um container com overflow-hidden (pros brilhos decorativos do fundo)
  // — um dropdown normal ficaria cortado ali. Renderizado via portal, escapa desse corte.
  function alternar() {
    if (!aberto && botaoRef.current) {
      const rect = botaoRef.current.getBoundingClientRect();
      let left = rect.right - LARGURA_PAINEL;
      left = Math.max(8, Math.min(left, window.innerWidth - LARGURA_PAINEL - 8));
      setPos({ top: rect.bottom + 8, left });
    }
    setAberto((v) => !v);
  }

  function marcarUmaLida(id: string) {
    setLista((atual) => atual.map((n) => (n.id === id ? { ...n, lida: true } : n)));
    iniciarTransicao(async () => {
      await marcarNotificacaoLida(id);
    });
  }

  function marcarTodasLidas() {
    setLista((atual) => atual.map((n) => ({ ...n, lida: true })));
    iniciarTransicao(async () => {
      await marcarTodasNotificacoesLidas();
    });
  }

  return (
    <div className="relative">
      <button
        ref={botaoRef}
        type="button"
        onClick={alternar}
        aria-label="Notificações"
        title="Notificações"
        className={`relative inline-flex items-center justify-center rounded-lg p-2 transition-colors ${className}`}
      >
        <Bell className="w-5 h-5" />
        {naoLidas > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-[14px] h-[14px] px-0.5 flex items-center justify-center rounded-full bg-red-600 text-white text-[9px] font-bold leading-none">
            {naoLidas > 9 ? "9+" : naoLidas}
          </span>
        )}
      </button>

      {aberto &&
        montado &&
        pos &&
        createPortal(
          <>
            <button
              type="button"
              aria-label="Fechar notificações"
              onClick={() => setAberto(false)}
              className="fixed inset-0 z-40 cursor-default"
            />
            <div
              className="fixed z-50 max-h-[70vh] overflow-y-auto rounded-xl border border-neutral-200 dark:border-white/10 bg-white dark:bg-neutral-900 shadow-xl dark:shadow-black/50"
              style={{ top: pos.top, left: pos.left, width: LARGURA_PAINEL }}
            >
              <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-200 dark:border-white/10">
                <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-100">Notificações</p>
                {naoLidas > 0 && (
                  <button
                    type="button"
                    onClick={marcarTodasLidas}
                    className="text-xs text-orange-600 dark:text-[var(--dourado)] hover:underline"
                  >
                    Marcar todas como lidas
                  </button>
                )}
              </div>
              {lista.length === 0 ? (
                <p className="px-3 py-4 text-sm text-neutral-400 dark:text-neutral-500">Nenhuma notificação por enquanto.</p>
              ) : (
                <ul>
                  {lista.map((n) => {
                    const conteudo = (
                      <>
                        <p className={`text-sm ${n.lida ? "text-neutral-500 dark:text-neutral-400" : "text-neutral-900 dark:text-white font-medium"}`}>
                          {n.mensagem}
                        </p>
                        <p className="text-[11px] text-neutral-400 dark:text-neutral-500 mt-0.5">{tempoRelativo(n.criadaEm)}</p>
                      </>
                    );
                    return (
                      <li key={n.id} className="border-b border-neutral-100 dark:border-white/5 last:border-b-0">
                        {n.link ? (
                          <Link
                            href={n.link}
                            onClick={() => {
                              if (!n.lida) marcarUmaLida(n.id);
                              setAberto(false);
                            }}
                            className={`block px-3 py-2.5 hover:bg-neutral-50 dark:hover:bg-white/[0.04] ${!n.lida ? "bg-orange-50/60 dark:bg-[var(--dourado)]/[0.06]" : ""}`}
                          >
                            {conteudo}
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => marcarUmaLida(n.id)}
                            className={`block w-full text-left px-3 py-2.5 hover:bg-neutral-50 dark:hover:bg-white/[0.04] ${!n.lida ? "bg-orange-50/60 dark:bg-[var(--dourado)]/[0.06]" : ""}`}
                          >
                            {conteudo}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </>,
          document.body
        )}
    </div>
  );
}
