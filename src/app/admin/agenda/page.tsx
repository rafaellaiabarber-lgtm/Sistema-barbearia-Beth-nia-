import { headers } from "next/headers";
import Link from "next/link";
import { Calendar, Settings } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { AgendaQr } from "./agenda-qr";
import { DateNav } from "./date-nav";
import { AgendaGrid, type Bloco, type ColunaBarbeiro } from "./agenda-grid";
import { ContadoresAgenda } from "./contadores-agenda";
import { nomeServicosAgendados, precoServicosAgendados } from "@/lib/agenda";
import { meiaNoiteBrasilia, inicioDoDiaBrasilia, fimDoDiaBrasilia, diaDaSemanaBrasilia, formatarDataISOBrasilia } from "@/lib/fuso";
import { NovoAgendamentoForm } from "./novo-agendamento-form";
import { TituloSecao } from "../ui/section-heading";

export const dynamic = "force-dynamic";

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

// Minutos decorridos desde a meia-noite (em Brasília) do dia selecionado — `inicioDoDia` já é
// essa meia-noite como instante exato, então é só a diferença direta (sem depender do fuso do
// processo pra ler hora/minuto do `data`).
function minutosDaData(data: Date, inicioDoDia: Date): number {
  return Math.round((data.getTime() - inicioDoDia.getTime()) / 60000);
}

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ data?: string }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const { data: dataParam } = await searchParams;

  const agora = new Date();
  const hojeISO = formatarDataISOBrasilia(agora);

  const diaSelecionado = parseDataISO(dataParam);
  const dataISO = formatarDataISOBrasilia(diaSelecionado);
  const diaSemana = diaDaSemanaBrasilia(diaSelecionado);
  const ehHoje = dataISO === hojeISO;

  const inicioDoDia = new Date(diaSelecionado);
  const fimDoDia = fimDoDiaBrasilia(diaSelecionado);

  const [barbeiros, atendimentos, bloqueios, servicos] = await Promise.all([
    prisma.barbeiro.findMany({
      where: { barbeariaId: session.barbeariaId, ativo: true },
      include: { jornadas: true },
      orderBy: { nome: "asc" },
    }),
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        horarioAgendado: { gte: inicioDoDia, lte: fimDoDia },
      },
      include: { cliente: true, servicoAgendado: true },
      orderBy: { horarioAgendado: "asc" },
    }),
    prisma.bloqueioAgenda.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        inicio: { lte: fimDoDia },
        fim: { gte: inicioDoDia },
      },
    }),
    prisma.servico.findMany({
      where: { barbeariaId: session.barbeariaId, ativo: true },
      orderBy: { nome: "asc" },
    }),
  ]);

  const nomesPorServicoId = new Map(servicos.map((s) => [s.id, s.nome]));
  const precoPorServicoId = new Map(servicos.map((s) => [s.id, s.precoCentavos]));

  // Quem é assinante ativo hoje — cobertoPorAssinatura só é preenchido na conclusão do
  // atendimento, não serve pra quem ainda está AGUARDANDO. Olha direto nas assinaturas.
  const clienteIdsDoDia = [...new Set(atendimentos.map((a) => a.clienteId))];
  const assinaturasAtivas =
    clienteIdsDoDia.length > 0
      ? await prisma.assinatura.findMany({
          where: { barbeariaId: session.barbeariaId, clienteId: { in: clienteIdsDoDia }, status: "ATIVA" },
          select: { clienteId: true },
        })
      : [];
  const clienteIdsComClube = new Set(assinaturasAtivas.map((a) => a.clienteId));

  const contadores = {
    total: atendimentos.length,
    comClube: atendimentos.filter((a) => clienteIdsComClube.has(a.clienteId)).length,
    semClube: atendimentos.filter((a) => !clienteIdsComClube.has(a.clienteId)).length,
    chegaram: atendimentos.filter((a) => a.status === "EM_ATENDIMENTO" || a.status === "CONCLUIDO").length,
    faltaram: atendimentos.filter((a) => a.status === "CANCELADO" || a.status === "NAO_COMPARECEU").length,
    comandasAbertas: atendimentos.filter((a) => a.status === "EM_ATENDIMENTO").length,
  };

  const jornadasDoDia = barbeiros
    .map((b) => b.jornadas.find((j) => j.diaSemana === diaSemana))
    .filter((j): j is NonNullable<typeof j> => !!j);

  let colunas: ColunaBarbeiro[] = [];
  let globalStartMin = 0;
  let globalEndMin = 0;

  if (jornadasDoDia.length > 0) {
    globalStartMin = Math.floor(Math.min(...jornadasDoDia.map((j) => minutosDoHorario(j.horaInicio))) / 60) * 60;
    globalEndMin = Math.ceil(Math.max(...jornadasDoDia.map((j) => minutosDoHorario(j.horaFim))) / 60) * 60;

    colunas = barbeiros.map((b) => {
      const jornadaHoje = b.jornadas.find((j) => j.diaSemana === diaSemana);
      const atendimentosDoBarbeiro = atendimentos.filter((a) => a.barbeiroId === b.id && a.horarioAgendado);
      const bloqueiosDoBarbeiro = bloqueios.filter((bl) => bl.barbeiroId === b.id);

      const blocos: Bloco[] = [];

      for (const a of atendimentosDoBarbeiro) {
        const inicioMin = minutosDaData(a.horarioAgendado!, inicioDoDia) - globalStartMin;
        const duracao = a.duracaoMinutos ?? a.servicoAgendado?.duracaoMinutos ?? 30;
        blocos.push({
          tipo: "agendamento",
          id: a.id,
          topMin: inicioMin,
          durMin: duracao,
          horarioLabel: a.horarioAgendado!.toLocaleTimeString("pt-BR", {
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

      for (const bl of bloqueiosDoBarbeiro) {
        const inicioClip = bl.inicio < inicioDoDia ? inicioDoDia : bl.inicio;
        const fimClip = bl.fim > fimDoDia ? fimDoDia : bl.fim;
        const topMin = minutosDaData(inicioClip, inicioDoDia) - globalStartMin;
        const durMin = (fimClip.getTime() - inicioClip.getTime()) / 60000;
        if (durMin <= 0) continue;
        blocos.push({ tipo: "bloqueio", id: bl.id, topMin, durMin, motivo: bl.motivo });
      }

      const agendamentosValidos = atendimentosDoBarbeiro.filter(
        (a) => a.status !== "CANCELADO" && a.status !== "NAO_COMPARECEU"
      );
      const agendCount = agendamentosValidos.length;

      if (!jornadaHoje) {
        return { barbeiroId: b.id, nome: b.nome, trabalhaHoje: false, agendCount, ocupacaoPercent: null, blocos };
      }

      const workStartMin = minutosDoHorario(jornadaHoje.horaInicio);
      const workEndMin = minutosDoHorario(jornadaHoje.horaFim);
      const almocoInicio = jornadaHoje.almocoInicio ? minutosDoHorario(jornadaHoje.almocoInicio) : null;
      const almocoFim = jornadaHoje.almocoFim ? minutosDoHorario(jornadaHoje.almocoFim) : null;

      const minutosAlmoco = almocoInicio != null && almocoFim != null ? almocoFim - almocoInicio : 0;
      const minutosBloqueio = bloqueiosDoBarbeiro.reduce((soma, bl) => {
        const inicioClip = bl.inicio < inicioDoDia ? inicioDoDia : bl.inicio;
        const fimClip = bl.fim > fimDoDia ? fimDoDia : bl.fim;
        const dur = (fimClip.getTime() - inicioClip.getTime()) / 60000;
        return soma + Math.max(dur, 0);
      }, 0);
      const minutosDisponiveis = Math.max(workEndMin - workStartMin - minutosAlmoco - minutosBloqueio, 1);
      const minutosOcupados = agendamentosValidos.reduce(
        (soma, a) => soma + (a.duracaoMinutos ?? a.servicoAgendado?.duracaoMinutos ?? 30),
        0
      );
      const ocupacaoPercent = Math.min(100, Math.round((minutosOcupados / minutosDisponiveis) * 100));

      return {
        barbeiroId: b.id,
        nome: b.nome,
        trabalhaHoje: true,
        agendCount,
        ocupacaoPercent,
        faixaAntes: workStartMin > globalStartMin ? { topMin: 0, durMin: workStartMin - globalStartMin } : undefined,
        faixaDepois:
          workEndMin < globalEndMin
            ? { topMin: workEndMin - globalStartMin, durMin: globalEndMin - workEndMin }
            : undefined,
        almoco:
          almocoInicio != null && almocoFim != null
            ? { topMin: almocoInicio - globalStartMin, durMin: almocoFim - almocoInicio }
            : undefined,
        blocos,
      };
    });
  }

  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const protocolo = host.includes("localhost") ? "http" : "https";
  const baseUrl = `${protocolo}://${host}`;

  return (
    <div>
      <TituloSecao
        icon={Calendar}
        titulo="Agenda da barbearia"
        subtitulo="Horários marcados pelo link de agendamento, por barbeiro."
        brilho
        acao={
          <Link
            href="/admin/agenda-configuracoes"
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 dark:border-white/15 bg-white dark:bg-white/[0.06] dark:backdrop-blur-sm px-3 py-1.5 sm:px-4 sm:py-2.5 text-xs sm:text-sm font-semibold text-neutral-600 dark:text-neutral-200 shadow-sm dark:shadow-[0_4px_16px_-6px_rgba(0,0,0,0.5)] hover:text-orange-600 dark:hover:text-[var(--dourado)]"
          >
            <Settings className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-500 dark:text-orange-400" />
            Configurações do agendamento
          </Link>
        }
      />

      <DateNav dataISO={dataISO} hojeISO={hojeISO} />

      <ContadoresAgenda contadores={contadores} />

      <NovoAgendamentoForm
        barbeariaSlug={session.barbeariaSlug}
        barbeiros={barbeiros.map((b) => ({ id: b.id, nome: b.nome }))}
        servicos={servicos.map((s) => ({ id: s.id, nome: s.nome, duracaoMinutos: s.duracaoMinutos, precoCentavos: s.precoCentavos }))}
        dataInicial={dataISO}
      />

      {colunas.length > 0 ? (
        <AgendaGrid
          globalStartMin={globalStartMin}
          globalEndMin={globalEndMin}
          colunas={colunas}
          nowMin={ehHoje ? minutosDaData(agora, inicioDoDia) : null}
          dataISO={dataISO}
        />
      ) : (
        <p className="text-neutral-400 dark:text-neutral-500 mb-6">
          Nenhum barbeiro tem horário cadastrado pra esse dia da semana.
        </p>
      )}

      <div className="mt-8 max-w-xs">
        <AgendaQr baseUrl={baseUrl} barbeariaSlug={session.barbeariaSlug} />
      </div>
    </div>
  );
}
