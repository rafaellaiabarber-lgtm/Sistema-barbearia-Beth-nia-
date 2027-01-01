"use client";

import { useState, useTransition, type MouseEvent } from "react";
import { X, Trash2, Ban, Check, UserX } from "lucide-react";
import {
  iniciarAgendamento,
  excluirBloqueioAgenda,
  apagarAgendamento,
  alterarDuracaoAgendamento,
  confirmarPresenca,
  criarBloqueioRapido,
} from "@/lib/actions/agenda";
import { cancelarAtendimento, marcarNaoCompareceu } from "@/lib/actions/fila";
import { formatarReais } from "@/lib/format";
import { Valor } from "../../valor";

const PASSO_DURACAO_MINUTOS = 5;

const PX_POR_MINUTO = 1.6;

export type StatusBloco = "AGUARDANDO" | "EM_ATENDIMENTO" | "CONCLUIDO" | "CANCELADO" | "NAO_COMPARECEU";

export type BlocoAgendamento = {
  tipo: "agendamento";
  id: string;
  topMin: number;
  durMin: number;
  horarioLabel: string;
  clienteNome: string;
  clienteTelefone: string | null;
  servicoNome: string;
  status: StatusBloco;
  precoCentavos?: number;
  observacao?: string | null;
  confirmadoEm?: Date | null;
};

export type BlocoBloqueio = {
  tipo: "bloqueio";
  id: string;
  topMin: number;
  durMin: number;
  motivo: string | null;
};

export type Bloco = BlocoAgendamento | BlocoBloqueio;

export type ColunaBarbeiro = {
  barbeiroId: string;
  nome: string;
  trabalhaHoje: boolean;
  agendCount: number;
  ocupacaoPercent: number | null;
  faixaAntes?: { topMin: number; durMin: number };
  faixaDepois?: { topMin: number; durMin: number };
  almoco?: { topMin: number; durMin: number };
  blocos: Bloco[];
};

function Faixa({ topMin, durMin, label }: { topMin: number; durMin: number; label?: string }) {
  return (
    <div
      className="absolute left-0 right-0 bg-neutral-200/80 dark:bg-black/35 flex items-center justify-center"
      style={{ top: topMin * PX_POR_MINUTO, height: durMin * PX_POR_MINUTO }}
    >
      {label && durMin * PX_POR_MINUTO > 20 && (
        <span className="text-neutral-500 dark:text-neutral-400 text-[10px] uppercase tracking-wide">{label}</span>
      )}
    </div>
  );
}

const LABEL_STATUS: Record<StatusBloco, string> = {
  AGUARDANDO: "Agendado",
  EM_ATENDIMENTO: "Em atendimento",
  CONCLUIDO: "Finalizado",
  CANCELADO: "Cancelado",
  NAO_COMPARECEU: "Não compareceu",
};

function BlocoAgendamentoView({
  bloco,
  readOnly,
  ehAdmin = true,
}: {
  bloco: BlocoAgendamento;
  readOnly?: boolean;
  ehAdmin?: boolean;
}) {
  const estilos: Record<StatusBloco, string> = {
    AGUARDANDO: "border-orange-400 bg-orange-50 dark:bg-[var(--dourado)]/10 dark:border-[var(--dourado)]/50",
    EM_ATENDIMENTO: "border-green-400 bg-green-50 dark:bg-[var(--verde-esmeralda)]/10 dark:border-[var(--verde-esmeralda)]/50",
    CONCLUIDO: "border-neutral-300 bg-neutral-50 dark:bg-white/[0.04] dark:border-white/10 opacity-80",
    CANCELADO: "border-dashed border-neutral-300 bg-neutral-50 dark:bg-white/[0.02] dark:border-white/10 opacity-50",
    NAO_COMPARECEU: "border-dashed border-red-300 bg-red-50 dark:bg-red-950/20 dark:border-red-800/50 opacity-70",
  };
  const titulo = `${bloco.horarioLabel} · ${bloco.clienteNome}${bloco.clienteTelefone ? " · " + bloco.clienteTelefone : ""} · ${bloco.servicoNome}`;
  const podeAgir = !readOnly && bloco.status === "AGUARDANDO";
  const podeEditarDuracao = !readOnly && (bloco.status === "AGUARDANDO" || bloco.status === "EM_ATENDIMENTO");
  const podeApagar = !readOnly && ehAdmin && (bloco.status === "AGUARDANDO" || bloco.status === "CANCELADO" || bloco.status === "NAO_COMPARECEU");
  const temDetalhe = podeEditarDuracao || podeApagar || podeAgir || bloco.observacao || bloco.precoCentavos !== undefined;
  const duracaoMenor = Math.max(PASSO_DURACAO_MINUTOS, bloco.durMin - PASSO_DURACAO_MINUTOS);
  const duracaoMaior = bloco.durMin + PASSO_DURACAO_MINUTOS;

  return (
    <div
      className={`absolute left-0.5 right-0.5 rounded-md border px-1.5 py-1 ${estilos[bloco.status]}`}
      style={{ top: bloco.topMin * PX_POR_MINUTO, height: Math.max(bloco.durMin * PX_POR_MINUTO, 20) }}
      title={titulo}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-[11px] font-semibold text-neutral-900 dark:text-white truncate">{bloco.horarioLabel}</span>
        {podeAgir && (
          <span className="flex items-center gap-1 shrink-0">
            <form action={iniciarAgendamento.bind(null, bloco.id)}>
              <button
                type="submit"
                title="Iniciar atendimento"
                style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
                className="w-4 h-4 flex items-center justify-center rounded text-[var(--dourado-contraste)] text-[9px] leading-none"
              >
                ▶
              </button>
            </form>
            <form action={cancelarAtendimento.bind(null, bloco.id)}>
              <button
                type="submit"
                title="Cancelar"
                className="w-4 h-4 flex items-center justify-center rounded bg-neutral-300 hover:bg-red-500 hover:text-white text-neutral-600 dark:bg-neutral-700"
              >
                <X className="w-2.5 h-2.5" strokeWidth={3} />
              </button>
            </form>
          </span>
        )}
        {bloco.status === "EM_ATENDIMENTO" && (
          <span className="shrink-0 text-[9px] rounded-full bg-green-600 text-white px-1 leading-tight">●</span>
        )}
      </div>
      <p className="text-[11px] text-neutral-700 dark:text-neutral-200 truncate leading-tight">{bloco.clienteNome}</p>
      <p className="text-[10px] text-neutral-400 dark:text-neutral-500 truncate leading-tight">{bloco.servicoNome}</p>
      {bloco.status === "AGUARDANDO" && bloco.confirmadoEm && (
        <p className="flex items-center gap-0.5 text-[9px] text-green-600 dark:text-green-400 leading-tight">
          <Check className="w-2.5 h-2.5" /> confirmado
        </p>
      )}

      {temDetalhe && (
        <details className="relative z-10">
          <summary className="list-none cursor-pointer text-[9px] text-neutral-500 dark:text-neutral-400 hover:underline select-none">
            detalhes ⋯
          </summary>
          <div className="absolute left-0 top-full mt-1 w-48 bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-white/10 rounded-lg shadow-lg dark:shadow-black/50 p-2.5 space-y-2.5">
            <div className="text-[10px] text-neutral-500 dark:text-neutral-400 space-y-0.5">
              <p className="font-semibold text-neutral-700 dark:text-neutral-200">{LABEL_STATUS[bloco.status]}</p>
              {bloco.clienteTelefone && <p>📞 {bloco.clienteTelefone}</p>}
              {bloco.precoCentavos !== undefined && (
                <p>
                  💰 <Valor>{formatarReais(bloco.precoCentavos)}</Valor>
                </p>
              )}
              <p>⏱ {bloco.durMin} min</p>
              {bloco.observacao && <p className="italic">&quot;{bloco.observacao}&quot;</p>}
            </div>

            {podeAgir && (
              <div className="space-y-1.5 pt-1.5 border-t border-neutral-200 dark:border-white/10">
                {!bloco.confirmadoEm && (
                  <form action={confirmarPresenca.bind(null, bloco.id)}>
                    <button
                      type="submit"
                      className="w-full flex items-center justify-center gap-1 rounded border border-green-300 dark:border-green-800 text-green-700 dark:text-green-400 text-[10px] font-medium py-1 hover:bg-green-50 dark:hover:bg-green-950"
                    >
                      <Check className="w-3 h-3" /> Confirmar presença
                    </button>
                  </form>
                )}
                <form action={marcarNaoCompareceu.bind(null, bloco.id)}>
                  <button
                    type="submit"
                    className="w-full flex items-center justify-center gap-1 rounded border border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-400 text-[10px] font-medium py-1 hover:bg-amber-50 dark:hover:bg-amber-950"
                  >
                    <UserX className="w-3 h-3" /> Cliente não compareceu
                  </button>
                </form>
              </div>
            )}

            {podeEditarDuracao && (
              <div className="pt-1.5 border-t border-neutral-200 dark:border-white/10">
                <p className="text-[9px] text-neutral-400 dark:text-neutral-500 mb-1">Duração: {bloco.durMin} min</p>
                <div className="flex items-center gap-1">
                  <form action={alterarDuracaoAgendamento.bind(null, bloco.id, duracaoMenor)}>
                    <button
                      type="submit"
                      className="w-6 h-6 flex items-center justify-center rounded border border-neutral-300 dark:border-white/10 text-neutral-600 dark:text-neutral-300 font-bold text-xs"
                    >
                      −
                    </button>
                  </form>
                  <form action={alterarDuracaoAgendamento.bind(null, bloco.id, duracaoMaior)}>
                    <button
                      type="submit"
                      className="w-6 h-6 flex items-center justify-center rounded border border-neutral-300 dark:border-white/10 text-neutral-600 dark:text-neutral-300 font-bold text-xs"
                    >
                      +
                    </button>
                  </form>
                  <span className="text-[9px] text-neutral-400 dark:text-neutral-500">{PASSO_DURACAO_MINUTOS} min</span>
                </div>
              </div>
            )}
            {podeApagar && (
              <form action={apagarAgendamento.bind(null, bloco.id)} className="pt-1.5 border-t border-neutral-200 dark:border-white/10">
                <button
                  type="submit"
                  className="w-full flex items-center justify-center gap-1 rounded border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 text-[10px] font-medium py-1 hover:bg-red-50 dark:hover:bg-red-950"
                >
                  <Trash2 className="w-3 h-3" /> Apagar
                </button>
              </form>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

function BlocoBloqueioView({
  bloco,
  readOnly,
  permiteBloqueio,
}: {
  bloco: BlocoBloqueio;
  readOnly?: boolean;
  permiteBloqueio?: boolean;
}) {
  return (
    <div
      className="absolute left-0.5 right-0.5 rounded-md border border-dashed border-neutral-400 dark:border-neutral-600 px-1.5 py-1 overflow-hidden"
      style={{
        top: bloco.topMin * PX_POR_MINUTO,
        height: Math.max(bloco.durMin * PX_POR_MINUTO, 20),
        backgroundImage:
          "repeating-linear-gradient(45deg, rgba(120,120,120,0.12) 0, rgba(120,120,120,0.12) 6px, transparent 6px, transparent 12px)",
      }}
      title={`Bloqueado${bloco.motivo ? " — " + bloco.motivo : ""}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="flex items-center gap-1 text-[10px] font-semibold text-neutral-500 dark:text-neutral-400 truncate">
          <Ban className="w-2.5 h-2.5 shrink-0" /> {bloco.motivo || "Bloqueado"}
        </span>
        {!readOnly && permiteBloqueio && (
          <form action={excluirBloqueioAgenda.bind(null, bloco.id)}>
            <button
              type="submit"
              title="Remover bloqueio"
              className="w-4 h-4 flex items-center justify-center rounded bg-neutral-300 hover:bg-red-500 hover:text-white text-neutral-600 dark:bg-neutral-700 shrink-0"
            >
              <X className="w-2.5 h-2.5" strokeWidth={3} />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

function formatarHoraMin(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

const DURACOES_RAPIDAS = [15, 30, 60];

function NovoBloqueioPopup({
  barbeiroId,
  dataISO,
  inicioMin,
  topMin,
  onFechar,
}: {
  barbeiroId: string;
  dataISO: string;
  inicioMin: number;
  topMin: number;
  onFechar: () => void;
}) {
  const [duracaoMin, setDuracaoMin] = useState(30);
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciarTransicao] = useTransition();

  function bloquear() {
    iniciarTransicao(async () => {
      const resultado = await criarBloqueioRapido({ barbeiroId, dataISO, inicioMin, duracaoMin, motivo: motivo.trim() || null });
      if (resultado.erro) setErro(resultado.erro);
      else onFechar();
    });
  }

  return (
    <div
      className="absolute left-0.5 right-0.5 z-20 rounded-lg border border-neutral-300 dark:border-white/15 bg-white dark:bg-neutral-900 shadow-lg dark:shadow-black/50 p-2.5 space-y-2"
      style={{ top: topMin * PX_POR_MINUTO }}
    >
      <p className="text-[11px] font-semibold text-neutral-700 dark:text-neutral-200">
        Bloquear a partir de {formatarHoraMin(inicioMin)}
      </p>
      <div className="flex items-center gap-1 flex-wrap">
        {DURACOES_RAPIDAS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setDuracaoMin(d)}
            className={`rounded px-1.5 py-0.5 text-[10px] font-medium border ${
              duracaoMin === d
                ? "text-[var(--dourado-contraste)] border-transparent"
                : "border-neutral-300 dark:border-white/15 text-neutral-500 dark:text-neutral-400"
            }`}
            style={duracaoMin === d ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
          >
            {d} min
          </button>
        ))}
      </div>
      <input
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        placeholder="Motivo (opcional)"
        className="w-full rounded border border-neutral-300 dark:border-white/15 bg-white dark:bg-black/30 px-1.5 py-1 text-[10px]"
      />
      {erro && <p className="text-[10px] text-red-600">{erro}</p>}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={bloquear}
          disabled={pendente}
          style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
          className="flex-1 rounded text-[var(--dourado-contraste)] disabled:opacity-60 text-[10px] font-semibold py-1"
        >
          {pendente ? "Bloqueando..." : "Bloquear"}
        </button>
        <button
          type="button"
          onClick={onFechar}
          className="rounded border border-neutral-300 dark:border-white/15 text-neutral-500 dark:text-neutral-400 text-[10px] px-2 py-1"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

export function AgendaGrid({
  globalStartMin,
  globalEndMin,
  colunas,
  nowMin,
  readOnly,
  ehAdmin = true,
  dataISO,
  permiteBloqueio = true,
}: {
  globalStartMin: number;
  globalEndMin: number;
  colunas: ColunaBarbeiro[];
  nowMin: number | null;
  readOnly?: boolean;
  ehAdmin?: boolean;
  dataISO?: string;
  permiteBloqueio?: boolean;
}) {
  const totalMin = globalEndMin - globalStartMin;
  const alturaTotal = totalMin * PX_POR_MINUTO;
  const horas: number[] = [];
  for (let h = Math.floor(globalStartMin / 60); h <= Math.ceil(globalEndMin / 60); h++) horas.push(h);
  const [popup, setPopup] = useState<{ barbeiroId: string; inicioMin: number } | null>(null);
  const PASSO_CLIQUE_MINUTOS = 15;

  function aoClicarNaGrade(e: MouseEvent<HTMLDivElement>, barbeiroId: string) {
    const rect = e.currentTarget.getBoundingClientRect();
    const minutoClicado = globalStartMin + (e.clientY - rect.top) / PX_POR_MINUTO;
    const inicioMin = Math.round(minutoClicado / PASSO_CLIQUE_MINUTOS) * PASSO_CLIQUE_MINUTOS;
    setPopup({ barbeiroId, inicioMin });
  }

  return (
    <div className="cartao-painel overflow-x-auto overscroll-x-contain bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl shadow-sm dark:shadow-[0_20px_40px_-12px_rgba(0,0,0,0.55)] [contain:layout_paint]">
      <div className="min-w-fit">
        <div className="grid" style={{ gridTemplateColumns: `56px repeat(${colunas.length}, minmax(140px, 1fr))` }}>
          <div />
          {colunas.map((c) => (
            <div
              key={c.barbeiroId}
              className="px-2 py-2 text-center font-semibold text-sm text-neutral-900 dark:text-white border-l border-neutral-200 dark:border-white/10"
            >
              {c.nome}
              {c.trabalhaHoje ? (
                <span className="block text-[10px] font-normal text-neutral-400 dark:text-neutral-500">
                  {c.agendCount} agend. · {c.ocupacaoPercent}% ocupado
                </span>
              ) : (
                <span className="block text-[10px] font-normal text-neutral-400 dark:text-neutral-500">não atende hoje</span>
              )}
            </div>
          ))}
        </div>

        <div className="relative" style={{ height: alturaTotal }}>
          <div className="grid absolute inset-0" style={{ gridTemplateColumns: `56px repeat(${colunas.length}, minmax(140px, 1fr))` }}>
            <div className="relative">
              {horas.map((h) => (
                <span
                  key={h}
                  className="absolute right-1.5 -translate-y-1/2 text-[10px] text-neutral-400 dark:text-neutral-500"
                  style={{ top: (h * 60 - globalStartMin) * PX_POR_MINUTO }}
                >
                  {String(h).padStart(2, "0")}h
                </span>
              ))}
            </div>
            {colunas.map((c) => (
              <div key={c.barbeiroId} className="relative border-l border-neutral-200 dark:border-white/10">
                {!readOnly && permiteBloqueio && dataISO && c.trabalhaHoje && (
                  <div
                    className="absolute inset-0 cursor-crosshair"
                    title="Clique pra bloquear esse horário"
                    onClick={(e) => aoClicarNaGrade(e, c.barbeiroId)}
                  />
                )}
                {horas.map((h) => (
                  <div
                    key={h}
                    className="absolute left-0 right-0 border-t border-neutral-200/70 dark:border-white/[0.06]"
                    style={{ top: (h * 60 - globalStartMin) * PX_POR_MINUTO }}
                  />
                ))}
                {!c.trabalhaHoje && (
                  <div className="absolute inset-0 bg-neutral-50 dark:bg-white/[0.03]" />
                )}
                {c.faixaAntes && <Faixa {...c.faixaAntes} label="fora do expediente" />}
                {c.faixaDepois && <Faixa {...c.faixaDepois} label="fora do expediente" />}
                {c.almoco && <Faixa {...c.almoco} label="almoço" />}
                {c.blocos.map((b) =>
                  b.tipo === "agendamento" ? (
                    <BlocoAgendamentoView key={b.id} bloco={b} readOnly={readOnly} ehAdmin={ehAdmin} />
                  ) : (
                    <BlocoBloqueioView key={b.id} bloco={b} readOnly={readOnly} permiteBloqueio={permiteBloqueio} />
                  )
                )}
                {popup && popup.barbeiroId === c.barbeiroId && dataISO && (
                  <NovoBloqueioPopup
                    barbeiroId={c.barbeiroId}
                    dataISO={dataISO}
                    inicioMin={popup.inicioMin}
                    topMin={popup.inicioMin - globalStartMin}
                    onFechar={() => setPopup(null)}
                  />
                )}
              </div>
            ))}
          </div>

          {nowMin !== null && nowMin >= globalStartMin && nowMin <= globalEndMin && (
            <div
              className="absolute left-14 right-0 h-px bg-red-500 z-10 pointer-events-none"
              style={{ top: (nowMin - globalStartMin) * PX_POR_MINUTO }}
            >
              <span className="absolute -left-1 -translate-x-full -translate-y-1/2 text-[9px] text-red-500 font-semibold">agora</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
