import Link from "next/link";
import { LayoutGrid, ShoppingCart, Wallet, Clock, XCircle, CheckCircle2, Target, CalendarDays } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { calcularIntervalo } from "@/lib/periodo";
import { comissaoServicos, comissaoProdutos } from "@/lib/comissao";
import { buscarResumoMetaFaturamento } from "@/lib/metas-financeiras-server";
import { inicioDoDiaBrasilia, fimDoDiaBrasilia } from "@/lib/fuso";
import { nomeServicosAgendados } from "@/lib/agenda";
import { TituloSecao } from "../../admin/ui/section-heading";
import { CartaoEstatistica } from "../../admin/ui/stat-card";
import { Valor } from "../../valor";
import { BarraProgresso } from "../barra-progresso";

const LABEL_STATUS: Record<string, string> = {
  AGUARDANDO: "Agendado",
  EM_ATENDIMENTO: "Em atendimento",
  CONCLUIDO: "Finalizado",
  CANCELADO: "Cancelado",
  NAO_COMPARECEU: "Não compareceu",
};

const COR_STATUS: Record<string, string> = {
  AGUARDANDO: "bg-orange-50 text-orange-700 dark:bg-[var(--dourado)]/10 dark:text-[var(--dourado)]",
  EM_ATENDIMENTO: "bg-green-50 text-green-700 dark:bg-[var(--verde-esmeralda)]/10 dark:text-[var(--verde-esmeralda)]",
  CONCLUIDO: "bg-neutral-100 text-neutral-500 dark:bg-white/5 dark:text-neutral-400",
  CANCELADO: "bg-neutral-100 text-neutral-400 dark:bg-white/5 dark:text-neutral-500",
  NAO_COMPARECEU: "bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400",
};

export const dynamic = "force-dynamic";

type PeriodoInicio = "hoje" | "ontem" | "semana" | "mes";
const LABEL_PERIODO_INICIO: Record<PeriodoInicio, string> = {
  hoje: "hoje",
  ontem: "ontem",
  semana: "esta semana",
  mes: "este mês",
};

function intervaloOntem(agora: Date) {
  const hoje = calcularIntervalo("hoje", agora);
  const fim = new Date(hoje.inicio.getTime() - 1);
  const inicio = new Date(fim);
  inicio.setHours(0, 0, 0, 0);
  return { inicio, fim };
}

function formatarDataBR(data: string) {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano}`;
}

export default async function InicioBarbeiroPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; dataInicio?: string; dataFim?: string }>;
}) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  if (!session.barbeiroId) {
    return (
      <div className="p-4 md:p-8">
        <TituloSecao icon={LayoutGrid} titulo="Início" brilho />
        <p className="text-neutral-500 dark:text-neutral-400">Essa área é pessoal de cada barbeiro.</p>
      </div>
    );
  }

  const { periodo: periodoParam, dataInicio, dataFim } = await searchParams;
  const periodoSelecionado: PeriodoInicio =
    periodoParam === "ontem" || periodoParam === "semana" || periodoParam === "mes" ? periodoParam : "hoje";

  const agora = new Date();
  const inicioDoDia = inicioDoDiaBrasilia(agora);
  const fimDoDia = fimDoDiaBrasilia(agora);
  const dataTexto = agora.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    timeZone: "America/Sao_Paulo",
  });

  const personalizado = dataInicio ? calcularIntervalo("personalizado", agora, { dataInicio, dataFim }) : null;
  const intervaloSelecionado =
    personalizado ?? (periodoSelecionado === "ontem" ? intervaloOntem(agora) : calcularIntervalo(periodoSelecionado, agora));
  const labelPeriodo = personalizado
    ? `${formatarDataBR(dataInicio!)}${dataFim ? ` até ${formatarDataBR(dataFim)}` : ""}`
    : LABEL_PERIODO_INICIO[periodoSelecionado];

  const [barbeiro, atendimentosHoje, atendimentosPeriodo, vendasProdutoPeriodo, resumoMeta] = await Promise.all([
    prisma.barbeiro.findUnique({ where: { id: session.barbeiroId } }),
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroId: session.barbeiroId,
        horarioAgendado: { gte: inicioDoDia, lte: fimDoDia },
      },
      include: { cliente: true, servicoAgendado: true, servicos: true },
      orderBy: { horarioAgendado: "asc" },
    }),
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroId: session.barbeiroId,
        status: "CONCLUIDO",
        concluidoEm: { gte: intervaloSelecionado.inicio, lte: intervaloSelecionado.fim },
      },
      include: { servicos: true },
    }),
    prisma.vendaProduto.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroId: session.barbeiroId,
        criadoEm: { gte: intervaloSelecionado.inicio, lte: intervaloSelecionado.fim },
      },
    }),
    buscarResumoMetaFaturamento(session.barbeariaId, session.barbeiroId, agora),
  ]);

  const idsServicosHoje = [...new Set(atendimentosHoje.flatMap((a) => a.servicosAgendadosIds))];
  const servicosHoje =
    idsServicosHoje.length > 0
      ? await prisma.servico.findMany({ where: { id: { in: idsServicosHoje } }, select: { id: true, nome: true } })
      : [];
  const nomesPorServicoId = new Map(servicosHoje.map((s) => [s.id, s.nome]));

  const pendentes = atendimentosHoje.filter((a) => a.status === "AGUARDANDO" || a.status === "EM_ATENDIMENTO");
  const faltaram = atendimentosHoje.filter((a) => a.status === "CANCELADO" || a.status === "NAO_COMPARECEU");

  const faturamentoCentavos = atendimentosPeriodo.reduce((soma, a) => soma + a.precoTotalCentavos, 0);
  const comissaoCentavos =
    comissaoServicos(
      atendimentosPeriodo.flatMap((a) => a.servicos),
      barbeiro?.comissaoPercentual ?? 0
    ) + comissaoProdutos(vendasProdutoPeriodo);
  const ticketMedioCentavos = atendimentosPeriodo.length > 0 ? Math.round(faturamentoCentavos / atendimentosPeriodo.length) : 0;

  const metaDiaria = resumoMeta
    ? {
        metaCentavos: resumoMeta.proRata.metaDiariaCentavos,
        realizadoCentavos: resumoMeta.faturamentoHojeCentavos,
      }
    : null;
  const metaPercentual =
    metaDiaria && metaDiaria.metaCentavos > 0 ? (metaDiaria.realizadoCentavos / metaDiaria.metaCentavos) * 100 : 0;
  const metaBatida = !!metaDiaria && metaDiaria.metaCentavos > 0 && metaDiaria.realizadoCentavos >= metaDiaria.metaCentavos;
  const metaFaltaCentavos = metaDiaria ? Math.max(metaDiaria.metaCentavos - metaDiaria.realizadoCentavos, 0) : 0;

  return (
    <div className="p-4 md:p-8">
      <TituloSecao
        icon={LayoutGrid}
        titulo="Olá,"
        destaque={barbeiro?.nome?.split(" ")[0] ?? ""}
        subtitulo={`Resumo de hoje, ${dataTexto}.`}
        brilho
      />

      <div className="mb-4">
        <div className="inline-flex flex-wrap rounded-full bg-neutral-100 dark:bg-white/[0.06] border border-neutral-200 dark:border-white/10 p-1 gap-1 mb-3 text-sm font-semibold shadow-sm dark:shadow-[0_4px_14px_-6px_rgba(0,0,0,0.5)]">
          {(["hoje", "ontem", "semana", "mes"] as const).map((p) => (
            <Link
              key={p}
              href={`/inicio?periodo=${p}`}
              style={
                !personalizado && periodoSelecionado === p
                  ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }
                  : undefined
              }
              className={`rounded-full px-3 py-1.5 transition-colors ${
                !personalizado && periodoSelecionado === p
                  ? "text-[var(--dourado-contraste)] shadow-sm font-bold"
                  : "text-neutral-500 dark:text-neutral-300 hover:text-neutral-700 dark:hover:text-white"
              }`}
            >
              {p === "hoje" ? "Hoje" : p === "ontem" ? "Ontem" : p === "semana" ? "Esta semana" : "Este mês"}
            </Link>
          ))}
        </div>

        <details className="mb-1" open={!!personalizado}>
          <summary className="cursor-pointer text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline select-none">
            Personalizar por data
          </summary>
          <form
            method="get"
            className="cartao-painel flex flex-wrap items-end gap-3 mt-2 bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-3"
          >
            <div>
              <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">De</label>
              <input
                type="date"
                name="dataInicio"
                defaultValue={dataInicio}
                required
                className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-500 dark:text-neutral-400 mb-1">Até</label>
              <input
                type="date"
                name="dataFim"
                defaultValue={dataFim}
                className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-2 text-sm bg-white dark:bg-black/30 focus:outline-none focus:ring-2 focus:ring-[var(--dourado)]/40 focus:border-[var(--dourado)]/60"
              />
            </div>
            <button
              type="submit"
              style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
              className="rounded-lg text-[var(--dourado-contraste)] font-semibold px-4 py-2 text-sm"
            >
              Ver por data
            </button>
            {personalizado && (
              <Link href="/inicio" className="text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-white text-sm">
                Limpar
              </Link>
            )}
          </form>
        </details>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <CartaoEstatistica
          icon={ShoppingCart}
          label={`Faturamento — ${labelPeriodo}`}
          valor={<Valor>{formatarReais(faturamentoCentavos)}</Valor>}
          gradienteDe="var(--dourado-claro)"
          gradienteVia="var(--dourado)"
          gradienteAte="var(--color-orange-700)"
          corTexto="var(--dourado-contraste)"
        />
        <CartaoEstatistica
          icon={Wallet}
          label={`Comissão — ${labelPeriodo}`}
          valor={<Valor>{formatarReais(comissaoCentavos)}</Valor>}
          gradienteDe="var(--verde-esmeralda)"
          gradienteVia="var(--color-emerald-600)"
          gradienteAte="var(--color-emerald-900)"
        />
        <CartaoEstatistica
          icon={CheckCircle2}
          label={`Atendimentos — ${labelPeriodo}`}
          valor={atendimentosPeriodo.length}
          gradienteDe="var(--azul-eletrico)"
          gradienteVia="var(--color-blue-600)"
          gradienteAte="var(--roxo-premium)"
        />
        <CartaoEstatistica
          icon={Target}
          label="Ticket médio"
          valor={<Valor>{formatarReais(ticketMedioCentavos)}</Valor>}
          gradienteDe="var(--roxo-premium)"
          gradienteVia="var(--color-purple-600)"
          gradienteAte="var(--color-purple-900)"
        />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6">
        <CartaoEstatistica
          icon={Clock}
          label="Pendentes hoje"
          valor={pendentes.length}
          gradienteDe="var(--color-neutral-500)"
          gradienteVia="var(--color-neutral-600)"
          gradienteAte="var(--color-neutral-800)"
        />
        <CartaoEstatistica
          icon={XCircle}
          label="Faltaram hoje"
          valor={faltaram.length}
          gradienteDe="var(--vermelho-premium)"
          gradienteVia="var(--color-red-700)"
          gradienteAte="#450a0a"
        />
      </div>

      {metaDiaria && (
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-6">
          <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-3">Meta de comissão — hoje</p>
          <p className="text-2xl font-bold text-neutral-900 dark:text-white mb-1">
            <Valor>{formatarReais(metaDiaria.realizadoCentavos)}</Valor>
            <span className="text-neutral-400 dark:text-neutral-500 text-base font-normal">
              {" "}
              / <Valor>{formatarReais(metaDiaria.metaCentavos)}</Valor>
            </span>
          </p>
          <BarraProgresso percentual={metaPercentual} emRisco={!metaBatida && metaPercentual < 50} />
          <p className="text-sm mt-2">
            {metaBatida ? (
              <span className="text-green-600 dark:text-green-400 font-medium">Meta do dia batida! 🎉</span>
            ) : (
              <>
                <span className="text-neutral-500 dark:text-neutral-400">Falta </span>
                <span className="font-semibold text-neutral-700 dark:text-neutral-200">
                  <Valor>{formatarReais(metaFaltaCentavos)}</Valor>
                </span>
                <span className="text-neutral-500 dark:text-neutral-400"> ({metaPercentual.toFixed(0)}%)</span>
              </>
            )}
          </p>
          <Link
            href="/minhas-metas"
            className="inline-block mt-3 text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline"
          >
            Ver minhas metas completas →
          </Link>
        </div>
      )}

      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold">Agendamentos de hoje ({atendimentosHoje.length})</h2>
        <Link href="/minha-agenda" className="text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline shrink-0">
          Ver agenda completa →
        </Link>
      </div>
      {atendimentosHoje.length === 0 ? (
        <p className="text-neutral-400 dark:text-neutral-500">Você não tem horário marcado pra hoje.</p>
      ) : (
        <div className="space-y-1.5">
          {atendimentosHoje.map((a) => (
            <div
              key={a.id}
              className="cartao-painel flex items-center justify-between gap-2 bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl px-4 py-3 shadow-sm text-sm"
            >
              <span className="text-neutral-700 dark:text-neutral-200 truncate">
                <span className="font-semibold tabular-nums">
                  {a.horarioAgendado?.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
                </span>{" "}
                · {a.cliente.nome} ·{" "}
                {nomeServicosAgendados(a.servicosAgendadosIds, nomesPorServicoId, a.servicoAgendado?.nome)}
              </span>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${COR_STATUS[a.status]}`}>
                {LABEL_STATUS[a.status]}
              </span>
            </div>
          ))}
        </div>
      )}

      <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-6 flex items-center gap-1.5">
        <CalendarDays className="w-3.5 h-3.5" />
        Pra confirmar presença, iniciar ou finalizar um atendimento, use a Minha Agenda.
      </p>
    </div>
  );
}
