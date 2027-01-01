import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../../admin/ui/section-heading";
import { DateNav } from "../../admin/agenda/date-nav";
import { AgendaGrid, type Bloco, type ColunaBarbeiro, type StatusBloco } from "../../admin/agenda/agenda-grid";
import { nomeServicosAgendados, precoServicosAgendados } from "@/lib/agenda";
import { meiaNoiteBrasilia, inicioDoDiaBrasilia, fimDoDiaBrasilia, diaDaSemanaBrasilia, formatarDataISOBrasilia } from "@/lib/fuso";

export const dynamic = "force-dynamic";

const NOMES_DIA_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

const LABEL_STATUS: Record<StatusBloco, string> = {
  AGUARDANDO: "Agendado",
  EM_ATENDIMENTO: "Em atendimento",
  CONCLUIDO: "Finalizado",
  CANCELADO: "Cancelado",
  NAO_COMPARECEU: "Não compareceu",
};

const COR_STATUS: Record<StatusBloco, string> = {
  AGUARDANDO: "bg-orange-50 text-orange-700 dark:bg-[var(--dourado)]/10 dark:text-[var(--dourado)]",
  EM_ATENDIMENTO: "bg-green-50 text-green-700 dark:bg-[var(--verde-esmeralda)]/10 dark:text-[var(--verde-esmeralda)]",
  CONCLUIDO: "bg-neutral-100 text-neutral-500 dark:bg-white/5 dark:text-neutral-400",
  CANCELADO: "bg-neutral-100 text-neutral-400 dark:bg-white/5 dark:text-neutral-500",
  NAO_COMPARECEU: "bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400",
};

function parseDataISO(valor: string | undefined): Date {
  if (valor && /^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    const [ano, mes, dia] = valor.split("-").map(Number);
    return meiaNoiteBrasilia(ano, mes, dia);
  }
  return inicioDoDiaBrasilia(new Date());
}

function minutosDoHorario(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + (m || 0);
}

// Minutos decorridos desde a meia-noite (em Brasília) do dia selecionado — ver mesma função em
// admin/agenda/page.tsx.
function minutosDaData(data: Date, inicioDoDia: Date): number {
  return Math.round((data.getTime() - inicioDoDia.getTime()) / 60000);
}

export default async function MinhaAgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ data?: string; visao?: string }>;
}) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);
  const { data: dataParam, visao: visaoParam } = await searchParams;
  const visao = visaoParam === "semana" ? "semana" : "dia";

  if (!session.barbeiroId) {
    return (
      <div className="p-4 md:p-8">
        <TituloSecao icon={CalendarDays} titulo="Minha Agenda" brilho />
        <p className="text-neutral-500 dark:text-neutral-400">Essa área é só para o perfil de barbeiro.</p>
      </div>
    );
  }

  const agora = new Date();
  const hojeISO = formatarDataISOBrasilia(agora);

  const diaSelecionado = parseDataISO(dataParam);
  const dataISO = formatarDataISOBrasilia(diaSelecionado);
  const diaSemana = diaDaSemanaBrasilia(diaSelecionado);
  const ehHoje = dataISO === hojeISO;

  const inicioDoDia = new Date(diaSelecionado);
  const fimDoDia = fimDoDiaBrasilia(diaSelecionado);

  const toggleVisao = (
    <div className="inline-flex rounded-full bg-neutral-100 dark:bg-white/[0.06] border border-neutral-200 dark:border-white/10 p-1 text-sm font-semibold mb-4">
      {(["dia", "semana"] as const).map((v) => (
        <Link
          key={v}
          href={`/minha-agenda?data=${dataISO}&visao=${v}`}
          style={visao === v ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
          className={`rounded-full px-4 py-1.5 transition-colors ${
            visao === v ? "text-[var(--dourado-contraste)]" : "text-neutral-500 dark:text-neutral-300 hover:text-neutral-700 dark:hover:text-white"
          }`}
        >
          {v === "dia" ? "Dia" : "Semana"}
        </Link>
      ))}
    </div>
  );

  if (visao === "semana") {
    const [ano, mes, dia] = dataISO.split("-").map(Number);
    const inicioSemana = meiaNoiteBrasilia(ano, mes, dia - diaSemana);
    const fimSemana = fimDoDiaBrasilia(meiaNoiteBrasilia(ano, mes, dia - diaSemana + 6));

    const atendimentosSemana = await prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroId: session.barbeiroId,
        horarioAgendado: { gte: inicioSemana, lte: fimSemana },
        status: { not: "CANCELADO" },
      },
      include: { cliente: true, servicoAgendado: true },
      orderBy: { horarioAgendado: "asc" },
    });

    const idsServicosSemana = [...new Set(atendimentosSemana.flatMap((a) => a.servicosAgendadosIds))];
    const servicosSemana =
      idsServicosSemana.length > 0
        ? await prisma.servico.findMany({ where: { id: { in: idsServicosSemana } }, select: { id: true, nome: true } })
        : [];
    const nomesPorServicoIdSemana = new Map(servicosSemana.map((s) => [s.id, s.nome]));

    const porDia = new Map<string, typeof atendimentosSemana>();
    for (const a of atendimentosSemana) {
      if (!a.horarioAgendado) continue;
      const chave = formatarDataISOBrasilia(a.horarioAgendado);
      porDia.set(chave, [...(porDia.get(chave) ?? []), a]);
    }

    const dias = Array.from({ length: 7 }, (_, i) => {
      const data = meiaNoiteBrasilia(ano, mes, dia - diaSemana + i);
      const iso = formatarDataISOBrasilia(data);
      return { iso, data, nome: NOMES_DIA_SEMANA[i], itens: porDia.get(iso) ?? [] };
    });

    return (
      <div className="p-4 md:p-8">
        <TituloSecao
          icon={CalendarDays}
          titulo="Minha Agenda"
          subtitulo="Seus horários marcados — toque num agendamento no dia pra confirmar, iniciar ou marcar que o cliente não veio."
          brilho
        />

        {toggleVisao}

        <DateNav dataISO={dataISO} hojeISO={hojeISO} basePath="/minha-agenda" />

        <div className="space-y-3">
          {dias.map((d) => (
            <div
              key={d.iso}
              className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm"
            >
              <div className="flex items-center justify-between mb-2">
                <Link
                  href={`/minha-agenda?data=${d.iso}&visao=dia`}
                  className="font-semibold text-neutral-900 dark:text-white hover:text-orange-600 dark:hover:text-[var(--dourado)]"
                >
                  {d.nome} · {d.iso.split("-").reverse().join("/")}
                  {d.iso === hojeISO && (
                    <span className="ml-2 text-[10px] font-bold uppercase text-orange-600 dark:text-[var(--dourado)]">hoje</span>
                  )}
                </Link>
                <span className="text-neutral-400 dark:text-neutral-500 text-xs">{d.itens.length} agend.</span>
              </div>
              {d.itens.length === 0 ? (
                <p className="text-neutral-400 dark:text-neutral-500 text-sm">Nenhum horário marcado.</p>
              ) : (
                <div className="space-y-1.5">
                  {d.itens.map((a) => (
                    <div key={a.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="text-neutral-700 dark:text-neutral-200">
                        <span className="font-semibold tabular-nums">
                          {a.horarioAgendado?.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
                        </span>{" "}
                        · {a.cliente.nome} · {nomeServicosAgendados(a.servicosAgendadosIds, nomesPorServicoIdSemana, a.servicoAgendado?.nome)}
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${COR_STATUS[a.status]}`}>
                        {LABEL_STATUS[a.status]}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  const [barbeiro, atendimentos, bloqueios] = await Promise.all([
    prisma.barbeiro.findUnique({
      where: { id: session.barbeiroId },
      include: { jornadas: true },
    }),
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroId: session.barbeiroId,
        horarioAgendado: { gte: inicioDoDia, lte: fimDoDia },
      },
      include: { cliente: true, servicoAgendado: true },
      orderBy: { horarioAgendado: "asc" },
    }),
    prisma.bloqueioAgenda.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroId: session.barbeiroId,
        inicio: { lte: fimDoDia },
        fim: { gte: inicioDoDia },
      },
    }),
  ]);

  const idsServicosDoDia = [...new Set(atendimentos.flatMap((a) => a.servicosAgendadosIds))];
  const servicosDoDia =
    idsServicosDoDia.length > 0
      ? await prisma.servico.findMany({
          where: { id: { in: idsServicosDoDia } },
          select: { id: true, nome: true, precoCentavos: true },
        })
      : [];
  const nomesPorServicoId = new Map(servicosDoDia.map((s) => [s.id, s.nome]));
  const precoPorServicoId = new Map(servicosDoDia.map((s) => [s.id, s.precoCentavos]));

  const jornadaHoje = barbeiro?.jornadas.find((j) => j.diaSemana === diaSemana);

  let colunas: ColunaBarbeiro[] = [];
  let globalStartMin = 0;
  let globalEndMin = 0;

  if (barbeiro && jornadaHoje) {
    const workStartMin = minutosDoHorario(jornadaHoje.horaInicio);
    const workEndMin = minutosDoHorario(jornadaHoje.horaFim);
    globalStartMin = Math.floor(workStartMin / 60) * 60;
    globalEndMin = Math.ceil(workEndMin / 60) * 60;

    const almocoInicio = jornadaHoje.almocoInicio ? minutosDoHorario(jornadaHoje.almocoInicio) : null;
    const almocoFim = jornadaHoje.almocoFim ? minutosDoHorario(jornadaHoje.almocoFim) : null;

    const blocos: Bloco[] = [];

    for (const a of atendimentos) {
      if (!a.horarioAgendado) continue;
      const inicioMin = minutosDaData(a.horarioAgendado, inicioDoDia) - globalStartMin;
      const duracao = a.duracaoMinutos ?? a.servicoAgendado?.duracaoMinutos ?? 30;
      blocos.push({
        tipo: "agendamento",
        id: a.id,
        topMin: inicioMin,
        durMin: duracao,
        horarioLabel: a.horarioAgendado.toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "America/Sao_Paulo",
        }),
        clienteNome: a.cliente.nome,
        clienteTelefone: a.cliente.telefone,
        servicoNome: nomeServicosAgendados(a.servicosAgendadosIds, nomesPorServicoId, a.servicoAgendado?.nome),
        status: a.status,
        precoCentavos:
          a.status === "CONCLUIDO"
            ? a.precoTotalCentavos
            : precoServicosAgendados(a.servicosAgendadosIds, precoPorServicoId, a.servicoAgendado?.precoCentavos),
        observacao: a.observacao,
        confirmadoEm: a.confirmadoEm,
      });
    }

    let minutosBloqueio = 0;
    for (const bl of bloqueios) {
      const inicioClip = bl.inicio < inicioDoDia ? inicioDoDia : bl.inicio;
      const fimClip = bl.fim > fimDoDia ? fimDoDia : bl.fim;
      const topMin = minutosDaData(inicioClip, inicioDoDia) - globalStartMin;
      const durMin = (fimClip.getTime() - inicioClip.getTime()) / 60000;
      if (durMin <= 0) continue;
      minutosBloqueio += durMin;
      blocos.push({ tipo: "bloqueio", id: bl.id, topMin, durMin, motivo: bl.motivo });
    }

    const agendamentosValidos = atendimentos.filter((a) => a.status !== "CANCELADO" && a.status !== "NAO_COMPARECEU");
    const minutosAlmoco = almocoInicio != null && almocoFim != null ? almocoFim - almocoInicio : 0;
    const minutosDisponiveis = Math.max(workEndMin - workStartMin - minutosAlmoco - minutosBloqueio, 1);
    const minutosOcupados = agendamentosValidos.reduce(
      (soma, a) => soma + (a.duracaoMinutos ?? a.servicoAgendado?.duracaoMinutos ?? 30),
      0
    );

    colunas = [
      {
        barbeiroId: barbeiro.id,
        nome: barbeiro.nome,
        trabalhaHoje: true,
        agendCount: agendamentosValidos.length,
        ocupacaoPercent: Math.min(100, Math.round((minutosOcupados / minutosDisponiveis) * 100)),
        almoco:
          almocoInicio != null && almocoFim != null
            ? { topMin: almocoInicio - globalStartMin, durMin: almocoFim - almocoInicio }
            : undefined,
        blocos,
      },
    ];
  }

  return (
    <div className="p-4 md:p-8">
      <TituloSecao
        icon={CalendarDays}
        titulo="Minha Agenda"
        subtitulo="Seus horários marcados — toque num agendamento pra confirmar, iniciar ou marcar que o cliente não veio."
        brilho
      />

      {toggleVisao}

      <DateNav dataISO={dataISO} hojeISO={hojeISO} basePath="/minha-agenda" />

      {colunas.length > 0 ? (
        <AgendaGrid
          globalStartMin={globalStartMin}
          globalEndMin={globalEndMin}
          colunas={colunas}
          nowMin={ehHoje ? minutosDaData(agora, inicioDoDia) : null}
          ehAdmin={false}
          dataISO={dataISO}
          permiteBloqueio={session.role === "ADMIN"}
        />
      ) : (
        <p className="text-neutral-400 dark:text-neutral-500 mb-6">Você não tem horário cadastrado pra esse dia.</p>
      )}
    </div>
  );
}
