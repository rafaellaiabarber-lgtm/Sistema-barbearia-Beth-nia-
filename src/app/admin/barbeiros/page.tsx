import Link from "next/link";
import { Trophy, Heart, Scissors } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { calcularIntervalo, type Periodo } from "@/lib/periodo";
import { NovoBarbeiroForm } from "./novo-barbeiro-form";
import { BarbeiroRow } from "./barbeiro-row";
import { JornadaForm } from "./jornada-form";
import { Valor } from "../../valor";
import { TituloSecao } from "../ui/section-heading";
import { CartaoVidro } from "../ui/glass-card";

const LABEL_PERIODO: Record<string, string> = { hoje: "hoje", semana: "esta semana", mes: "este mês" };

export default async function BarbeirosPage({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const { periodo: periodoParam } = await searchParams;
  const periodo: Periodo = periodoParam === "hoje" || periodoParam === "semana" ? periodoParam : "mes";
  const agora = new Date();
  const intervaloSelecionado = calcularIntervalo(periodo, agora);

  const [barbeiros, atendimentosPeriodo, preferenciasPeriodo] = await Promise.all([
    prisma.barbeiro.findMany({
      where: { barbeariaId: session.barbeariaId },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
      include: { usuario: true, jornadas: true },
    }),
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        status: "CONCLUIDO",
        concluidoEm: { gte: intervaloSelecionado.inicio, lte: intervaloSelecionado.fim },
        barbeiroId: { not: null },
      },
      include: { servicos: true },
    }),
    prisma.atendimento.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        barbeiroPreferidoId: { not: null },
        criadoEm: { gte: intervaloSelecionado.inicio, lte: intervaloSelecionado.fim },
      },
      select: { barbeiroPreferidoId: true },
    }),
  ]);

  const producaoPorBarbeiro = new Map<
    string,
    { faturamentoCentavos: number; qtd: number; servicos: Map<string, number> }
  >();
  for (const a of atendimentosPeriodo) {
    if (!a.barbeiroId) continue;
    const atual = producaoPorBarbeiro.get(a.barbeiroId) ?? {
      faturamentoCentavos: 0,
      qtd: 0,
      servicos: new Map<string, number>(),
    };
    atual.faturamentoCentavos += a.precoTotalCentavos;
    atual.qtd += 1;
    for (const s of a.servicos) {
      atual.servicos.set(s.nomeSnapshot, (atual.servicos.get(s.nomeSnapshot) ?? 0) + 1);
    }
    producaoPorBarbeiro.set(a.barbeiroId, atual);
  }

  const barbeirosComMetricas = barbeiros.map((b) => {
    const producao = producaoPorBarbeiro.get(b.id) ?? {
      faturamentoCentavos: 0,
      qtd: 0,
      servicos: new Map<string, number>(),
    };
    const ticketMedioCentavos = producao.qtd > 0 ? Math.round(producao.faturamentoCentavos / producao.qtd) : 0;
    const servicosRealizados = [...producao.servicos.entries()]
      .map(([nome, qtd]) => ({ nome, qtd }))
      .sort((x, y) => y.qtd - x.qtd);

    return {
      barbeiro: b,
      faturamentoCentavos: producao.faturamentoCentavos,
      qtdAtendimentos: producao.qtd,
      ticketMedioCentavos,
      servicosRealizados,
    };
  });

  const ativos = barbeirosComMetricas.filter((m) => m.barbeiro.ativo);
  const inativos = barbeirosComMetricas.filter((m) => !m.barbeiro.ativo);

  const ranking = [...ativos].sort((a, b) => b.faturamentoCentavos - a.faturamentoCentavos);

  const preferenciasPorBarbeiro = new Map<string, number>();
  for (const a of preferenciasPeriodo) {
    if (!a.barbeiroPreferidoId) continue;
    preferenciasPorBarbeiro.set(a.barbeiroPreferidoId, (preferenciasPorBarbeiro.get(a.barbeiroPreferidoId) ?? 0) + 1);
  }
  const totalPreferencias = preferenciasPeriodo.length;
  const rankingPreferencia = barbeiros
    .map((b) => ({ nome: b.nome, qtd: preferenciasPorBarbeiro.get(b.id) ?? 0 }))
    .filter((b) => b.qtd > 0)
    .sort((a, b) => b.qtd - a.qtd);

  return (
    <div>
      <TituloSecao
        icon={Scissors}
        titulo="Barbeiros"
        subtitulo="Equipe, desempenho e horários de trabalho."
        brilho
        acao={
          <div className="inline-flex rounded-full bg-neutral-100 dark:bg-white/[0.06] border border-neutral-200 dark:border-white/10 p-1 text-xs sm:text-sm font-semibold shadow-sm dark:shadow-[0_4px_14px_-6px_rgba(0,0,0,0.5)]">
            {(["hoje", "semana", "mes"] as const).map((p) => (
              <Link
                key={p}
                href={`/admin/barbeiros?periodo=${p}`}
                className={`rounded-full px-3 py-1.5 transition-colors ${
                  periodo === p
                    ? "text-[var(--dourado-contraste)] shadow-sm font-bold"
                    : "text-neutral-500 dark:text-neutral-300 hover:text-neutral-700 dark:hover:text-white"
                }`}
                style={periodo === p ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
              >
                {p === "hoje" ? "Hoje" : p === "semana" ? "Esta semana" : "Este mês"}
              </Link>
            ))}
          </div>
        }
      />

      {ranking.length > 0 && (
        <CartaoVidro tintColor="var(--dourado)" className="mb-6">
          <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-3 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-orange-500" style={{ color: "var(--dourado)" }} />
            Ranking de desempenho ({LABEL_PERIODO[periodo]}) — por faturamento
          </h2>
          <div className="space-y-2">
            {ranking.map((m, i) => (
              <div key={m.barbeiro.id} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-3">
                  <span
                    className="font-bold w-6 text-center"
                    style={{ color: i === 0 ? "var(--dourado)" : "var(--azul-eletrico)" }}
                  >
                    {i + 1}º
                  </span>
                  <span className="font-medium">{m.barbeiro.nome}</span>
                </div>
                <div className="text-right">
                  <span className="font-semibold text-orange-600 dark:text-[var(--dourado)]"><Valor>{formatarReais(m.faturamentoCentavos)}</Valor></span>
                  <span className="text-neutral-400 dark:text-neutral-500 text-xs ml-2">
                    {m.qtdAtendimentos} atend. · ticket médio <Valor>{formatarReais(m.ticketMedioCentavos)}</Valor>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CartaoVidro>
      )}

      {rankingPreferencia.length > 0 && (
        <CartaoVidro tintColor="var(--roxo-premium)" className="mb-6">
          <h2 className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-1 flex items-center gap-2">
            <Heart className="w-4 h-4" style={{ color: "var(--roxo-premium)" }} />
            Preferência dos clientes ({LABEL_PERIODO[periodo]})
          </h2>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-3">
            Quantas vezes cada barbeiro foi escolhido no totem, de {totalPreferencias} escolha(s) no período.
          </p>
          <div className="space-y-2">
            {rankingPreferencia.map((r, i) => (
              <div key={r.nome} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-3">
                  <span
                    className="font-bold w-6 text-center"
                    style={{ color: i === 0 ? "var(--roxo-premium)" : "var(--azul-eletrico)" }}
                  >
                    {i + 1}º
                  </span>
                  <span className="font-medium">{r.nome}</span>
                </div>
                <span className="font-semibold text-purple-600 dark:text-[var(--roxo-premium)]">
                  {r.qtd}x · {Math.round((r.qtd / totalPreferencias) * 100)}%
                </span>
              </div>
            ))}
          </div>
        </CartaoVidro>
      )}

      <NovoBarbeiroForm />

      <div className="space-y-2">
        {ativos.map((m) => (
          <div key={m.barbeiro.id} className="space-y-2">
            <BarbeiroRow barbeiro={m.barbeiro} />

            <CartaoVidro tintColor="var(--azul-eletrico)" className={!m.barbeiro.ativo ? "opacity-50" : ""}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Faturamento ({LABEL_PERIODO[periodo]})</p>
                  <p className="font-semibold text-orange-600 dark:text-[var(--dourado)]"><Valor>{formatarReais(m.faturamentoCentavos)}</Valor></p>
                </div>
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Atendimentos ({LABEL_PERIODO[periodo]})</p>
                  <p className="font-semibold">{m.qtdAtendimentos}</p>
                </div>
                <div>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">Ticket médio ({LABEL_PERIODO[periodo]})</p>
                  <p className="font-semibold"><Valor>{formatarReais(m.ticketMedioCentavos)}</Valor></p>
                </div>
              </div>

              <Link href="/admin/metas" className="text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline">
                Configurar metas e bonificação →
              </Link>

              <JornadaForm barbeiroId={m.barbeiro.id} jornadas={m.barbeiro.jornadas} />

              {m.servicosRealizados.length > 0 && (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline select-none">
                    Serviços realizados ({LABEL_PERIODO[periodo]}) — {m.qtdAtendimentos}
                  </summary>
                  <div className="mt-2 space-y-1">
                    {m.servicosRealizados.map((s) => (
                      <div key={s.nome} className="flex items-center justify-between text-sm py-0.5">
                        <span>{s.nome}</span>
                        <span className="text-neutral-500 dark:text-neutral-400">{s.qtd}x</span>
                      </div>
                    ))}
                  </div>
                </details>
              )}
            </CartaoVidro>
          </div>
        ))}
        {ativos.length === 0 && <p className="text-neutral-400 dark:text-neutral-500">Nenhum barbeiro ativo no momento.</p>}
      </div>

      {inativos.length > 0 && (
        <details className="mt-8">
          <summary className="cursor-pointer text-sm text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-white select-none">
            Barbeiros inativos ({inativos.length})
          </summary>
          <div className="space-y-2 mt-3">
            {inativos.map((m) => (
              <BarbeiroRow key={m.barbeiro.id} barbeiro={m.barbeiro} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
