import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Wallet, Target, Quote, ListChecks, BookOpen } from "lucide-react";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { chamarProximo, chamarCliente, cancelarAtendimento, pausarDisponibilidadeHoje, retomarDisponibilidadeHoje } from "@/lib/actions/fila";
import { formatarReais } from "@/lib/format";
import { calcularIntervalo, estaPausadoHoje } from "@/lib/periodo";
import { comissaoServicos, comissaoProdutos } from "@/lib/comissao";
import { buscarCampanhasAtivasComProgresso } from "@/lib/campanhas-server";
import { itemCompleto, quantidadeFaltando, valorPotencialCentavos } from "@/lib/campanhas";
import { diaCobertoHoje } from "@/lib/assinaturas";
import { textoPremioRoleta } from "@/lib/roleta";
import { LABEL_TIPO_META, formatarValorMeta, calcularNiveisAtingidos, nivelAtual, proximoNivel } from "@/lib/metas";
import { calcularProgressoMeta } from "@/lib/metas-server";
import { fraseDoDia } from "@/lib/frases";
import { atividadeDoDia } from "@/lib/atividades-dia";
import { versiculoDoDia } from "@/lib/versiculos";
import { identificarJanelaBaixaOcupacao, gerarDicasPessoais } from "@/lib/gerente-virtual";
import { limitesJornada } from "@/lib/jornada";
import { AutoRefresh } from "./auto-refresh";
import { AtendendoAgora } from "./atendendo-agora";
import { ConcluirForm } from "./concluir-form";
import { FilaStatusQr } from "./fila-status-qr";
import { Valor } from "../../valor";
import { TituloSecao } from "../../admin/ui/section-heading";
import { CartaoVidro } from "../../admin/ui/glass-card";

function tempoEspera(desde: Date) {
  const minutos = Math.max(0, Math.floor((Date.now() - desde.getTime()) / 60000));
  if (minutos === 0) return "agora mesmo";
  if (minutos === 1) return "há 1 min";
  return `há ${minutos} min`;
}

function BadgeAssinante({ info }: { info: { nome: string; cobertoHoje: boolean } | undefined }) {
  if (!info) return null;
  if (info.cobertoHoje) {
    return (
      <span className="ml-2 inline-block rounded-full bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-400 text-xs font-medium px-2 py-0.5 align-middle">
        🎫 Assinante
      </span>
    );
  }
  return (
    <span className="ml-2 inline-block rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400 text-xs font-medium px-2 py-0.5 align-middle">
      🎫 Assinante (hoje é avulso)
    </span>
  );
}

function BadgePremio({ premios }: { premios: { id: string; ofertaNome: string }[] | undefined }) {
  if (!premios || premios.length === 0) return null;
  return (
    <span className="ml-2 inline-block rounded-full bg-lime-100 dark:bg-lime-950 text-lime-700 dark:text-lime-400 text-xs font-medium px-2 py-0.5 align-middle">
      🎁 Prêmio pendente
    </span>
  );
}

function BadgePreferencia({
  preferidoId,
  preferidoNome,
  meuId,
}: {
  preferidoId: string | null;
  preferidoNome: string | null;
  meuId: string | null;
}) {
  if (!preferidoId || !preferidoNome || !meuId) return null;
  if (preferidoId === meuId) {
    return (
      <span className="ml-2 inline-block rounded-full bg-green-600 text-white text-xs font-bold px-2.5 py-0.5 align-middle">
        ⭐ Seu cliente
      </span>
    );
  }
  return (
    <span className="ml-2 inline-block rounded-full bg-red-600 text-white text-xs font-bold px-2.5 py-0.5 align-middle">
      Pediu {preferidoNome}
    </span>
  );
}

type PeriodoFila = "hoje" | "ontem" | "semana" | "mes";
const LABEL_PERIODO_FILA: Record<PeriodoFila, string> = {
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

export default async function FilaPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string; dataInicio?: string; dataFim?: string }>;
}) {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  // Fila de ordem de chegada é outro perfil inteiro — quem trabalha por agendamento nem deveria
  // ver essa tela (o "Início" dele já é o painel do dia). Vale pra qualquer sessão ligada a um
  // barbeiro (inclusive um admin que também atende, como dono que corta cabelo) — só um admin
  // puro (sem barbeiroId) continua acessando Fila normalmente, pra gerenciar se precisar.
  if (session.barbeiroId) {
    const barbearia = await prisma.barbearia.findUnique({
      where: { id: session.barbeariaId },
      select: { modoOperacao: true },
    });
    if (barbearia?.modoOperacao === "AGENDAMENTO") redirect("/inicio");
  }

  const headersList = await headers();
  const host = headersList.get("host") ?? "localhost:3000";
  const baseUrl = `${host.includes("localhost") ? "http" : "https"}://${host}`;
  const { periodo: periodoParam, dataInicio, dataFim } = await searchParams;
  const periodoFila: PeriodoFila =
    periodoParam === "ontem" || periodoParam === "semana" || periodoParam === "mes" ? periodoParam : "hoje";
  const agora = new Date();
  const personalizado = dataInicio ? calcularIntervalo("personalizado", agora, { dataInicio, dataFim }) : null;
  const labelPeriodoFila = personalizado
    ? `${formatarDataBR(dataInicio!)}${dataFim ? ` até ${formatarDataBR(dataFim)}` : ""}`
    : LABEL_PERIODO_FILA[periodoFila];

  const [aguardando, emAtendimento, barbeirosAtivos, servicosAtivos, produtosAtivos] = await Promise.all([
    prisma.atendimento.findMany({
      // horarioAgendado: null — agendamentos da Agenda não entram na fila de ordem de chegada,
      // têm sua própria tela (/admin/agenda) e seu próprio botão de iniciar atendimento.
      where: { status: "AGUARDANDO", barbeariaId: session.barbeariaId, horarioAgendado: null },
      orderBy: { criadoEm: "asc" },
      include: { cliente: true, barbeiroPreferido: true },
    }),
    prisma.atendimento.findMany({
      where: { status: "EM_ATENDIMENTO", barbeariaId: session.barbeariaId },
      orderBy: { chamadoEm: "asc" },
      include: { cliente: true, servicos: true, barbeiro: true },
    }),
    prisma.barbeiro.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.servico.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.produto.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
  ]);

  const meuAtendimento = session.barbeiroId
    ? emAtendimento.find((a) => a.barbeiroId === session.barbeiroId)
    : null;
  const idsBarbeirosOcupados = new Set(emAtendimento.map((a) => a.barbeiroId).filter((id): id is string => !!id));

  const clienteIdsNaFila = [...new Set([...aguardando, ...emAtendimento].map((a) => a.clienteId))];
  const assinaturasAtivas = clienteIdsNaFila.length
    ? await prisma.assinatura.findMany({
        where: { clienteId: { in: clienteIdsNaFila }, status: "ATIVA", barbeariaId: session.barbeariaId },
        include: { plano: true },
      })
    : [];
  const planoInfoPorCliente = new Map<string, { nome: string; cobertoHoje: boolean }>();
  for (const a of assinaturasAtivas) {
    if (!planoInfoPorCliente.has(a.clienteId)) {
      planoInfoPorCliente.set(a.clienteId, { nome: a.plano.nome, cobertoHoje: diaCobertoHoje(a.plano.diasSemana) });
    }
  }

  const premiosPendentes = clienteIdsNaFila.length
    ? await prisma.giroRoleta.findMany({
        where: { clienteId: { in: clienteIdsNaFila }, resgatadoEm: null, barbeariaId: session.barbeariaId },
        include: { oferta: true },
        orderBy: { criadoEm: "asc" },
      })
    : [];
  const premiosPorCliente = new Map<string, { id: string; ofertaNome: string }[]>();
  for (const g of premiosPendentes) {
    const atual = premiosPorCliente.get(g.clienteId) ?? [];
    atual.push({ id: g.id, ofertaNome: textoPremioRoleta(g.oferta) });
    premiosPorCliente.set(g.clienteId, atual);
  }

  let comissaoPeriodo: {
    comissaoCentavos: number;
    qtd: number;
    clientes: { nome: string; servicos: string[]; comissaoAtendimentoCentavos: number }[];
  } | null = null;
  type MinhaMeta = {
    id: string;
    tipo: string;
    valorAtual: number;
    escopoTexto: string | null;
    niveisComProgresso: { ordem: number; nome: string; valorAlvo: number; bonificacaoCentavos: number; atingido: boolean }[];
    atual: { nome: string } | null;
    proximo: { nome: string; valorAlvo: number } | null;
    percentualAteProximo: number;
  };
  let minhasMetas: MinhaMeta[] = [];
  let pausadoHoje = false;
  let dicasPessoais: string[] = [];
  const campanhasAtivas = session.barbeiroId
    ? await buscarCampanhasAtivasComProgresso(session.barbeariaId, session.barbeiroId)
    : [];
  const itensFaltandoCampanha = campanhasAtivas.flatMap((c) => c.itens.filter((i) => !itemCompleto(i)));
  const potencialCampanhaCentavos = valorPotencialCentavos(itensFaltandoCampanha);

  if (session.barbeiroId) {
    const intervaloSelecionado =
      personalizado ?? (periodoFila === "ontem" ? intervaloOntem(agora) : calcularIntervalo(periodoFila, agora));
    const [barbeiro, atendimentosPeriodo, vendasProdutoPeriodo, metasBarbeiro] = await Promise.all([
      prisma.barbeiro.findUnique({ where: { id: session.barbeiroId }, include: { jornadas: true } }),
      prisma.atendimento.findMany({
        where: {
          barbeiroId: session.barbeiroId,
          barbeariaId: session.barbeariaId,
          status: "CONCLUIDO",
          concluidoEm: { gte: intervaloSelecionado.inicio, lte: intervaloSelecionado.fim },
        },
        include: { servicos: true, cliente: true },
        orderBy: { concluidoEm: "desc" },
      }),
      prisma.vendaProduto.findMany({
        where: {
          barbeiroId: session.barbeiroId,
          barbeariaId: session.barbeariaId,
          criadoEm: { gte: intervaloSelecionado.inicio, lte: intervaloSelecionado.fim },
        },
        include: { produto: true },
      }),
      prisma.meta.findMany({
        where: { barbeiroId: session.barbeiroId, barbeariaId: session.barbeariaId, ativa: true },
        include: { niveis: true, servico: true, produto: true },
        orderBy: { criadoEm: "asc" },
      }),
    ]);
    const comissaoCentavos =
      atendimentosPeriodo.reduce((soma, a) => soma + comissaoServicos(a.servicos, barbeiro?.comissaoPercentual ?? 0), 0) +
      comissaoProdutos(vendasProdutoPeriodo);
    const clientes = atendimentosPeriodo.map((a) => ({
      nome: a.cliente.nome,
      servicos: a.servicos.map((s) => s.nomeSnapshot),
      comissaoAtendimentoCentavos: comissaoServicos(a.servicos, barbeiro?.comissaoPercentual ?? 0),
    }));
    const vendasProdutoLinhas = vendasProdutoPeriodo.map((v) => ({
      nome: `Produto: ${v.produto.nome}`,
      servicos: [`${v.quantidade}x`],
      comissaoAtendimentoCentavos: comissaoProdutos([v]),
    }));
    comissaoPeriodo = {
      comissaoCentavos,
      qtd: atendimentosPeriodo.length,
      clientes: [...clientes, ...vendasProdutoLinhas],
    };
    pausadoHoje = estaPausadoHoje(barbeiro?.pausadoEm ?? null, agora);

    const DIAS_SUMIDO_PESSOAL = 45;
    const limiteSumidoPessoal = new Date(agora);
    limiteSumidoPessoal.setDate(limiteSumidoPessoal.getDate() - DIAS_SUMIDO_PESSOAL);
    const mesAtualIntervalo = calcularIntervalo("mes", agora);
    const [clientesAtendidosPorMim, atendimentosMesBarbeiro] = await Promise.all([
      prisma.cliente.findMany({
        where: {
          barbeariaId: session.barbeariaId,
          atendimentos: { some: { status: "CONCLUIDO", barbeiroId: session.barbeiroId } },
        },
        include: {
          atendimentos: { where: { status: "CONCLUIDO", barbeiroId: session.barbeiroId }, select: { concluidoEm: true } },
        },
      }),
      prisma.atendimento.findMany({
        where: {
          barbeiroId: session.barbeiroId,
          barbeariaId: session.barbeariaId,
          criadoEm: { gte: mesAtualIntervalo.inicio, lte: mesAtualIntervalo.fim },
        },
        select: { criadoEm: true },
      }),
    ]);
    const qtdClientesSumidosPessoal = clientesAtendidosPorMim.filter((c) => {
      const ultimaVisita = c.atendimentos.reduce<Date | null>(
        (max, a) => (!a.concluidoEm ? max : !max || a.concluidoEm > max ? a.concluidoEm : max),
        null
      );
      return ultimaVisita && ultimaVisita < limiteSumidoPessoal;
    }).length;

    const contagemPorHoraPessoal = new Array(24).fill(0) as number[];
    for (const a of atendimentosMesBarbeiro) contagemPorHoraPessoal[a.criadoEm.getHours()]++;
    // Usa a jornada de trabalho cadastrada como limite real — não infere pelos atendimentos,
    // senão a dica podia sugerir divulgar um horário em que o barbeiro nem está trabalhando.
    const { horaMin: horaMinPessoal, horaMax: horaMaxPessoal } = limitesJornada(barbeiro?.jornadas ?? []) ?? {
      horaMin: 8,
      horaMax: 20,
    };
    const AMOSTRA_MINIMA_JANELA = 8; // com poucos atendimentos no mês, a janela sai larga demais pra ser útil
    const janelaBaixaOcupacaoPessoal =
      atendimentosMesBarbeiro.length >= AMOSTRA_MINIMA_JANELA
        ? identificarJanelaBaixaOcupacao(contagemPorHoraPessoal, horaMinPessoal, horaMaxPessoal)
        : null;
    dicasPessoais = gerarDicasPessoais({
      qtdClientesSumidos: qtdClientesSumidosPessoal,
      janelaBaixaOcupacao: janelaBaixaOcupacaoPessoal,
    });

    const comissaoPadrao = barbeiro?.comissaoPercentual ?? 0;
    const progressosMeta = await Promise.all(metasBarbeiro.map((m) => calcularProgressoMeta(m, comissaoPadrao)));
    minhasMetas = metasBarbeiro.map((m, i) => {
      const valorAtual = progressosMeta[i];
      const niveisComProgresso = calcularNiveisAtingidos(m.niveis, valorAtual);
      const atual = nivelAtual(niveisComProgresso);
      const proximo = proximoNivel(niveisComProgresso);
      const ultimoNivel = niveisComProgresso[niveisComProgresso.length - 1];
      const percentualAteProximo = proximo
        ? Math.min((valorAtual / proximo.valorAlvo) * 100, 100)
        : ultimoNivel
          ? 100
          : 0;
      return {
        id: m.id,
        tipo: m.tipo,
        valorAtual,
        escopoTexto: m.tipo === "VENDAS_PRODUTO" ? (m.produto?.nome ?? null) : (m.servico?.nome ?? null),
        niveisComProgresso,
        atual,
        proximo,
        percentualAteProximo,
      };
    });
  }

  const mostrarAvisoCampanha = !!session.barbeiroId && itensFaltandoCampanha.length > 0;
  const versiculo = versiculoDoDia();

  return (
    <div className={`p-4 md:p-8 ${mostrarAvisoCampanha ? "pb-28" : ""}`}>
      <AutoRefresh />
      <TituloSecao icon={ListChecks} titulo="Fila de" destaque="atendimento" brilho />

      {session.role === "ADMIN" && (
        <div className="mb-6">
          <FilaStatusQr baseUrl={baseUrl} barbeariaSlug={session.barbeariaSlug} />
        </div>
      )}

      {session.barbeiroId && (
        <CartaoVidro tintColor="var(--dourado)" className="mb-4">
          <div className="flex items-start gap-3">
            <Quote className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--dourado)" }} />
            <p className="text-sm text-neutral-600 dark:text-neutral-300 italic">{fraseDoDia()}</p>
          </div>
        </CartaoVidro>
      )}

      {session.barbeiroId && (
        <CartaoVidro tintColor="var(--azul-eletrico)" className="mb-4">
          <div className="flex items-start gap-3">
            <ListChecks className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--azul-eletrico)" }} />
            <div>
              <p className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 uppercase mb-0.5">
                Atividade do dia
              </p>
              <p className="text-sm text-neutral-600 dark:text-neutral-300">{atividadeDoDia()}</p>
            </div>
          </div>
        </CartaoVidro>
      )}

      {session.barbeiroId && (
        <CartaoVidro tintColor="var(--roxo-premium)" className="mb-6">
          <div className="flex items-start gap-3">
            <BookOpen className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--roxo-premium)" }} />
            <div>
              <p className="text-xs font-semibold text-neutral-400 dark:text-neutral-500 uppercase mb-0.5">
                Versículo do dia
              </p>
              <p className="text-sm text-neutral-600 dark:text-neutral-300 italic">
                &ldquo;{versiculo.texto}&rdquo; — {versiculo.referencia}
              </p>
            </div>
          </div>
        </CartaoVidro>
      )}

      {session.barbeiroId && (
        <div
          className={`cartao-painel mb-6 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3 ${
            pausadoHoje
              ? "bg-amber-100 dark:bg-amber-950 border border-amber-300 dark:border-amber-800"
              : "border border-black/5 dark:border-white/10 bg-white dark:bg-black/25"
          }`}
        >
          <p className={`text-sm ${pausadoHoje ? "text-amber-800 dark:text-amber-300 font-medium" : "text-neutral-500 dark:text-neutral-400"}`}>
            {pausadoHoje
              ? "Você está marcado como indisponível hoje — não aparece no totem."
              : "Você aparece no totem hoje. Não vai atender?"}
          </p>
          <form action={pausadoHoje ? retomarDisponibilidadeHoje : pausarDisponibilidadeHoje}>
            <button
              className={`rounded-lg font-semibold text-sm px-3 py-1.5 ${
                pausadoHoje
                  ? "bg-green-600 hover:bg-green-700 text-white"
                  : "bg-white dark:bg-white/[0.06] hover:bg-neutral-100 dark:hover:bg-white/10 border border-neutral-300 dark:border-white/15 text-neutral-600 dark:text-neutral-300"
              }`}
            >
              {pausadoHoje ? "Voltar a atender hoje" : "Não vou atender hoje"}
            </button>
          </form>
        </div>
      )}

      {session.barbeiroId && dicasPessoais.length > 0 && (
        <section className="mb-6">
          <h2 className="text-lg font-semibold mb-3">Dicas pra você</h2>
          <CartaoVidro tintColor="var(--dourado)">
            <ul className="space-y-2">
              {dicasPessoais.map((texto, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-200">
                  <span className="shrink-0">💡</span>
                  <span>{texto}</span>
                </li>
              ))}
            </ul>
          </CartaoVidro>
        </section>
      )}

      {session.barbeiroId && meuAtendimento ? (
        <AtendendoAgora
          atendimentoId={meuAtendimento.id}
          clienteNome={meuAtendimento.cliente.nome}
          chamadoEm={meuAtendimento.chamadoEm ?? meuAtendimento.criadoEm}
          servicos={servicosAtivos}
          produtos={produtosAtivos}
          campanhas={campanhasAtivas}
          comAvisoFixo={mostrarAvisoCampanha}
          planoInfo={planoInfoPorCliente.get(meuAtendimento.clienteId) ?? null}
          premiosPendentes={premiosPorCliente.get(meuAtendimento.clienteId) ?? []}
          barbeiros={session.role === "ADMIN" ? barbeirosAtivos : undefined}
          barbeiroIdAtual={meuAtendimento.barbeiroId}
        />
      ) : (
        <>
          {session.barbeiroId && (comissaoPeriodo || minhasMetas.length > 0) && (
            <div className="mb-6">
              <div className="inline-flex flex-wrap rounded-full bg-neutral-100 dark:bg-white/[0.06] border border-neutral-200 dark:border-white/10 p-1 gap-1 mb-3 text-sm font-semibold shadow-sm dark:shadow-[0_4px_14px_-6px_rgba(0,0,0,0.5)]">
                {(["hoje", "ontem", "semana", "mes"] as const).map((p) => (
                  <Link
                    key={p}
                    href={`/fila?periodo=${p}`}
                    style={
                      !personalizado && periodoFila === p
                        ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }
                        : undefined
                    }
                    className={`rounded-full px-3 py-1.5 transition-colors ${
                      !personalizado && periodoFila === p
                        ? "text-[var(--dourado-contraste)] shadow-sm font-bold"
                        : "text-neutral-500 dark:text-neutral-300 hover:text-neutral-700 dark:hover:text-white"
                    }`}
                  >
                    {p === "hoje" ? "Hoje" : p === "ontem" ? "Ontem" : p === "semana" ? "Esta semana" : "Este mês"}
                  </Link>
                ))}
              </div>

              <details className="mb-4" open={!!personalizado}>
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
                    <Link href="/fila" className="text-neutral-400 dark:text-neutral-500 hover:text-neutral-700 dark:hover:text-white text-sm">
                      Limpar
                    </Link>
                  )}
                </form>
              </details>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {comissaoPeriodo && (
                  <div className="relative">
                    <div
                      className="hidden dark:block absolute -inset-x-3 -inset-y-4 rounded-[2rem] blur-2xl pointer-events-none opacity-[0.4]"
                      style={{ backgroundColor: "var(--color-orange-700)" }}
                    />
                    <div
                      className="hidden dark:block absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-1/2 w-[85%] h-10 rounded-full blur-xl pointer-events-none opacity-75"
                      style={{ backgroundColor: "var(--color-orange-700)" }}
                    />
                    <details
                      className="anim-entrada group relative z-10 overflow-hidden rounded-2xl p-5 transition-all duration-300 hover:brightness-[1.06] border border-white/35"
                      style={{
                        color: "var(--dourado-contraste)",
                        backgroundImage:
                          "linear-gradient(150deg, color-mix(in srgb, var(--dourado-claro) 100%, white 22%) 0%, var(--dourado-claro) 20%, var(--dourado) 52%, var(--color-orange-700) 80%, color-mix(in srgb, var(--color-orange-700) 100%, black 35%) 100%)",
                        boxShadow:
                          "0 0 0 1px color-mix(in srgb, var(--dourado-claro) 60%, white 25%) inset, 0 0 0 1.5px color-mix(in srgb, var(--color-orange-700) 55%, black 25%), 0 1px 0 0 rgba(255,255,255,0.5) inset, 1px 0 0 0 rgba(255,255,255,0.16) inset, 0 -22px 40px -18px rgba(0,0,0,0.45) inset, 0 24px 55px -12px color-mix(in srgb, var(--color-orange-700) 80%, transparent), 0 -8px 40px -14px color-mix(in srgb, var(--dourado-claro) 60%, transparent)",
                      }}
                    >
                      <div className="absolute -right-10 -top-14 w-48 h-48 rounded-full bg-white/30 blur-3xl pointer-events-none transition-opacity duration-300 group-hover:opacity-90" />
                      <div className="absolute -left-10 -bottom-12 w-32 h-32 rounded-full bg-black/25 blur-2xl pointer-events-none" />
                      <div className="absolute top-0 left-[6%] right-[6%] h-px bg-white/60 pointer-events-none" />
                      <div className="absolute top-0 left-[8%] right-[8%] h-5 rounded-b-full bg-white/30 blur-sm pointer-events-none" />

                      <summary className="relative flex items-start justify-between gap-2 cursor-pointer select-none list-none [&::-webkit-details-marker]:hidden">
                        <div>
                          <p className="text-[13px] font-medium mb-1" style={{ opacity: 0.85 }}>
                            Sua comissão líquida ({labelPeriodoFila})
                          </p>
                          <p
                            className="text-[32px] leading-none font-extrabold tracking-tight tabular-nums"
                            style={{ textShadow: "0 1px 0 rgba(0,0,0,0.2)" }}
                          >
                            <Valor>{formatarReais(comissaoPeriodo.comissaoCentavos)}</Valor>
                          </p>
                          <p className="text-xs mt-2" style={{ opacity: 0.7 }}>
                            {comissaoPeriodo.qtd} atendimento(s)
                          </p>
                        </div>
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/15 ring-1 ring-white/20 shrink-0">
                          <Wallet className="w-4 h-4" />
                        </span>
                      </summary>
                      <div className="relative mt-3 pt-3 border-t border-white/25 space-y-1.5">
                        {comissaoPeriodo.clientes.length === 0 ? (
                          <p className="text-sm" style={{ opacity: 0.8 }}>
                            Nenhum atendimento nesse período.
                          </p>
                        ) : (
                          comissaoPeriodo.clientes.map((c, i) => (
                            <div key={i} className="text-sm flex items-center justify-between gap-2">
                              <span>{c.nome}</span>
                              <span className="text-xs text-right" style={{ opacity: 0.75 }}>
                                {c.servicos.join(", ")} · <Valor>{formatarReais(c.comissaoAtendimentoCentavos)}</Valor>
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </details>
                  </div>
                )}

                {minhasMetas.map((m) => (
                  <CartaoVidro key={m.id} tintColor="var(--dourado)">
                    <div className="flex items-center gap-2 mb-3">
                      <Target className="w-4 h-4" style={{ color: "var(--dourado)" }} />
                      <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-200">
                        {LABEL_TIPO_META[m.tipo]}
                        {m.escopoTexto ? ` — ${m.escopoTexto}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1 mb-3">
                      {m.niveisComProgresso.map((n) => (
                        <span
                          key={n.ordem}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            n.atingido
                              ? "bg-green-100 dark:bg-green-400/10 text-green-700 dark:text-green-300"
                              : "bg-neutral-100 dark:bg-white/[0.06] text-neutral-500 dark:text-neutral-400"
                          }`}
                        >
                          {n.atingido ? "✓" : "○"} {n.nome} — {formatarValorMeta(m.tipo, n.valorAlvo)}
                          {n.bonificacaoCentavos > 0 && ` (bônus ${formatarReais(n.bonificacaoCentavos)})`}
                        </span>
                      ))}
                    </div>
                    <div className="w-full h-2 bg-neutral-100 dark:bg-white/10 rounded-full overflow-hidden mb-1">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${m.percentualAteProximo}%`,
                          backgroundImage: m.atual
                            ? "linear-gradient(to right, var(--verde-esmeralda), var(--color-emerald-400))"
                            : "linear-gradient(to right, var(--dourado), var(--dourado-claro))",
                        }}
                      />
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Atual: {formatarValorMeta(m.tipo, m.valorAtual)}
                      {m.proximo &&
                        ` · faltam ${formatarValorMeta(m.tipo, Math.max(m.proximo.valorAlvo - m.valorAtual, 0))} para ${m.proximo.nome}`}
                      {!m.proximo && m.atual && " · todos os níveis atingidos! 🎉"}
                    </p>
                  </CartaoVidro>
                ))}
              </div>
            </div>
          )}

          {session.barbeiroId && (
            <section className="mb-8">
              <h2 className="text-lg font-semibold mb-3">Meu atendimento</h2>
              <form action={chamarProximo.bind(null, undefined)}>
                <button
                  disabled={aguardando.length === 0}
                  style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
                  className="rounded-xl disabled:opacity-40 disabled:cursor-not-allowed text-[var(--dourado-contraste)] font-bold px-6 py-4 text-lg shadow-[0_10px_25px_-6px_rgba(255,185,40,0.45)]"
                >
                  Chamar próximo cliente
                </button>
              </form>
            </section>
          )}

          {session.role === "ADMIN" && (
            <section className="mb-8">
              <h2 className="text-lg font-semibold mb-3">Em atendimento</h2>
              {emAtendimento.length === 0 ? (
                <p className="text-neutral-400 dark:text-neutral-500">Ninguém sendo atendido no momento.</p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {emAtendimento.map((a) => (
                    <CartaoVidro key={a.id} tintColor="var(--azul-eletrico)">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold">
                          {a.cliente.nome}
                          <BadgeAssinante info={planoInfoPorCliente.get(a.clienteId)} />
                          <BadgePremio premios={premiosPorCliente.get(a.clienteId)} />{" "}
                          <span className="text-neutral-500 dark:text-neutral-400 text-sm">com {a.barbeiro?.nome}</span>
                        </p>
                        <form action={cancelarAtendimento.bind(null, a.id)}>
                          <button className="text-neutral-400 dark:text-neutral-500 hover:text-red-600 text-xs shrink-0">
                            Cancelar
                          </button>
                        </form>
                      </div>
                      <p className="text-orange-600 dark:text-[var(--dourado)] text-sm mb-2"><Valor>{formatarReais(a.precoTotalCentavos)}</Valor></p>
                      <details>
                        <summary className="cursor-pointer text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline select-none">
                          Fechar comanda
                        </summary>
                        <div className="mt-3">
                          <ConcluirForm
                            atendimentoId={a.id}
                            servicos={servicosAtivos}
                            produtos={produtosAtivos}
                            planoInfo={planoInfoPorCliente.get(a.clienteId) ?? null}
                            barbeiros={barbeirosAtivos}
                            barbeiroIdAtual={a.barbeiroId}
                          />
                        </div>
                      </details>
                    </CartaoVidro>
                  ))}
                </div>
              )}
              <div className="mt-4">
                <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-2">Chamar próximo em nome de:</p>
                <div className="flex flex-wrap gap-2">
                  {barbeirosAtivos.map((b) => {
                    const ocupado = idsBarbeirosOcupados.has(b.id);
                    return (
                      <form key={b.id} action={chamarProximo.bind(null, b.id)}>
                        <button
                          disabled={aguardando.length === 0 || ocupado}
                          title={ocupado ? `${b.nome} já está atendendo alguém` : undefined}
                          className="rounded-lg bg-white dark:bg-white/[0.06] hover:bg-neutral-100 dark:hover:bg-white/10 disabled:opacity-40 border border-neutral-300 dark:border-white/15 px-4 py-2 text-sm"
                        >
                          {b.nome}
                          {ocupado && " (ocupado)"}
                        </button>
                      </form>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          <section>
            <h2 className="text-lg font-semibold mb-3">Aguardando ({aguardando.length})</h2>
            {aguardando.length === 0 ? (
              <p className="text-neutral-400 dark:text-neutral-500">Fila vazia.</p>
            ) : (
              <ol className="space-y-2">
                {aguardando.map((a, i) => (
                  <li
                    key={a.id}
                    className="cartao-painel flex items-center justify-between bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm"
                  >
                    <div className="flex items-center gap-4">
                      <span className="text-2xl font-black w-10 text-center" style={{ color: "var(--dourado)" }}>{i + 1}º</span>
                      <div>
                        <p className="font-semibold">
                          {a.cliente.nome}
                          <BadgeAssinante info={planoInfoPorCliente.get(a.clienteId)} />
                          <BadgePremio premios={premiosPorCliente.get(a.clienteId)} />
                          <BadgePreferencia
                            preferidoId={a.barbeiroPreferidoId}
                            preferidoNome={a.barbeiroPreferido?.nome ?? null}
                            meuId={session.barbeiroId}
                          />
                        </p>
                        <p className="text-neutral-500 dark:text-neutral-400 text-sm">
                          {a.barbeiroPreferido ? `Pediu: ${a.barbeiroPreferido.nome}` : "Sem preferência de barbeiro"}
                          {" · "}
                          {tempoEspera(a.criadoEm)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {session.barbeiroId && !meuAtendimento && (
                        <form action={chamarCliente.bind(null, a.id)}>
                          <button
                            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
                            className="rounded-lg text-[var(--dourado-contraste)] font-semibold text-sm px-3 py-1.5"
                          >
                            Atender
                          </button>
                        </form>
                      )}
                      <form action={cancelarAtendimento.bind(null, a.id)}>
                        <button className="text-neutral-400 dark:text-neutral-500 hover:text-red-600 text-sm">Cancelar</button>
                      </form>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </>
      )}

      {mostrarAvisoCampanha && (
        <div className="fixed inset-x-0 bottom-0 z-50 bg-red-600 text-white px-4 py-3 shadow-[0_-2px_10px_rgba(0,0,0,0.2)]">
          <p className="text-sm max-w-3xl mx-auto">
            🔴 Hoje, se vender {itensFaltandoCampanha.map((i) => `${quantidadeFaltando(i)}x ${i.nome}`).join(", ")}, você
            aumenta <span className="font-semibold"><Valor>{formatarReais(potencialCampanhaCentavos)}</Valor></span> na sua comissão
            líquida. Não esqueça de oferecer!
          </p>
        </div>
      )}
    </div>
  );
}
