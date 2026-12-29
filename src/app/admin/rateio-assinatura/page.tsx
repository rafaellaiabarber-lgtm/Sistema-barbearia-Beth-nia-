import Link from "next/link";
import { PieChart } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { competenciaAtual, formatarCompetencia } from "@/lib/assinaturas";
import { calcularPote } from "@/lib/pote";
import { formatarReais } from "@/lib/format";
import { excluirDistribuicaoPote } from "@/lib/actions/pote";
import { TituloSecao } from "../ui/section-heading";
import { DistribuirButton } from "./distribuir-button";
import { SimuladorDistribuicao } from "./simulador-distribuicao";
import { PercentualPoteForm } from "./percentual-pote-form";
import { EditarPagamento } from "../editar-pagamento";
import { Valor } from "../../valor";

export const dynamic = "force-dynamic";

function competenciaAdjacente(competencia: string, delta: number): string {
  const [ano, mes] = competencia.split("-").map(Number);
  const d = new Date(ano, mes - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default async function RateioAssinaturaPage({
  searchParams,
}: {
  searchParams: Promise<{ competencia?: string }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const { competencia: competenciaParam } = await searchParams;
  const competencia =
    competenciaParam && /^\d{4}-\d{2}$/.test(competenciaParam) ? competenciaParam : competenciaAtual();

  const [distribuicaoExistente, historico, servicos, barbeiros, configuracao] = await Promise.all([
    prisma.distribuicaoPote.findUnique({
      where: { barbeariaId_competencia: { barbeariaId: session.barbeariaId, competencia } },
      include: { itens: { include: { barbeiro: true }, orderBy: { valorCentavos: "desc" } } },
    }),
    prisma.distribuicaoPote.findMany({
      where: { barbeariaId: session.barbeariaId, competencia: { not: competencia } },
      include: { itens: { include: { barbeiro: true }, orderBy: { valorCentavos: "desc" } } },
      orderBy: { competencia: "desc" },
      take: 6,
    }),
    prisma.servico.findMany({
      where: { ativo: true, fichas: { gt: 0 }, barbeariaId: session.barbeariaId },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true, fichas: true },
    }),
    prisma.barbeiro.findMany({
      where: { ativo: true, barbeariaId: session.barbeariaId },
      orderBy: { nome: "asc" },
      select: { id: true, nome: true },
    }),
    prisma.configuracaoFinanceira.findUnique({
      where: { barbeariaId: session.barbeariaId },
      select: { percentualPoteAssinatura: true },
    }),
  ]);

  const preview = distribuicaoExistente ? null : await calcularPote(session.barbeariaId, competencia);
  const pagamentos = distribuicaoExistente
    ? []
    : await prisma.pagamentoAssinatura.findMany({
        where: { competencia, barbeariaId: session.barbeariaId },
        include: { assinatura: { include: { cliente: true, plano: true } } },
        orderBy: { pagoEm: "asc" },
      });

  const percentualAtual = configuracao?.percentualPoteAssinatura ?? 100;

  return (
    <div>
      <TituloSecao
        icon={PieChart}
        titulo="Distribuição"
        destaque="das assinaturas"
        subtitulo={`Todo mês, ${percentualAtual}% do valor recebido das assinaturas vira um fundo único, repartido entre os barbeiros conforme as fichas dos serviços que cada um realizou no mês (o restante fica de lucro da barbearia). Configure quantas fichas vale cada serviço em Serviços — todo atendimento lançado com esse serviço já conta automaticamente, sem precisar marcar nada.`}
        brilho
      />

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm mb-6">
        <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-2">
          Quanto % do valor da assinatura vira fundo dos barbeiros
        </p>
        <PercentualPoteForm percentualAtual={percentualAtual} />
      </div>

      <div className="flex items-center justify-between mb-6">
        <Link
          href={`/admin/rateio-assinatura?competencia=${competenciaAdjacente(competencia, -1)}`}
          className="text-orange-600 dark:text-[var(--dourado)] text-sm hover:underline"
        >
          ← mês anterior
        </Link>
        <h2 className="text-lg font-semibold capitalize">{formatarCompetencia(competencia)}</h2>
        <Link
          href={`/admin/rateio-assinatura?competencia=${competenciaAdjacente(competencia, 1)}`}
          className="text-orange-600 dark:text-[var(--dourado)] text-sm hover:underline"
        >
          próximo mês →
        </Link>
      </div>

      {distribuicaoExistente ? (
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-8">
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="text-neutral-500 dark:text-neutral-400 text-sm">Fundo distribuído</p>
              <p className="text-2xl font-bold text-orange-600 dark:text-[var(--dourado)]">
                <Valor>{formatarReais(distribuicaoExistente.totalPoteCentavos)}</Valor>
              </p>
              <p className="text-neutral-400 dark:text-neutral-500 text-xs">
                {distribuicaoExistente.percentualPote}% de{" "}
                <Valor>{formatarReais(distribuicaoExistente.totalArrecadadoCentavos)}</Valor> arrecadados ·{" "}
                {distribuicaoExistente.totalFichas} ficha(s) no total · distribuído em{" "}
                {distribuicaoExistente.criadoEm.toLocaleDateString("pt-BR")}
              </p>
            </div>
            <form action={excluirDistribuicaoPote.bind(null, distribuicaoExistente.id)}>
              <button className="text-sm text-neutral-400 dark:text-neutral-500 hover:text-red-600">
                Excluir e recalcular
              </button>
            </form>
          </div>
          <div className="space-y-2">
            {distribuicaoExistente.itens.map((i) => (
              <div
                key={i.id}
                className="flex items-center justify-between text-sm border-t border-black/5 dark:border-white/10 pt-2"
              >
                <span className="font-medium">{i.barbeiro.nome}</span>
                <span className="text-neutral-500 dark:text-neutral-400">{i.fichas} ficha(s)</span>
                <span className="font-semibold text-green-600">
                  <Valor>{formatarReais(i.valorCentavos)}</Valor>
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-8">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Fundo do mês (prévia)</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-[var(--dourado)]">
            <Valor>{formatarReais(preview!.totalPoteCentavos)}</Valor>
          </p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-4">
            {preview!.percentualPote}% de <Valor>{formatarReais(preview!.totalArrecadadoCentavos)}</Valor> arrecadados
            até agora · {preview!.totalFichas} ficha(s) nessa competência
          </p>

          {preview!.itens.length > 0 ? (
            <div className="space-y-2 mb-4">
              {preview!.itens.map((i) => (
                <div
                  key={i.barbeiroId}
                  className="flex items-center justify-between text-sm border-t border-black/5 dark:border-white/10 pt-2"
                >
                  <span className="font-medium">{i.nome}</span>
                  <span className="text-neutral-500 dark:text-neutral-400">{i.fichas} ficha(s)</span>
                  <span className="font-semibold text-orange-600 dark:text-[var(--dourado)]">
                    <Valor>{formatarReais(i.valorCentavos)}</Valor>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-4">
              Nenhum atendimento com serviço de ficha registrado ainda nessa competência.
            </p>
          )}

          <DistribuirButton competencia={competencia} />
        </div>
      )}

      {!distribuicaoExistente && pagamentos.length > 0 && (
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm mb-8">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-1">Pagamentos que entram nesse fundo</p>
          <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-4">
            Se algum pagamento foi registrado com a data errada e caiu no mês errado, corrija a data aqui.
          </p>
          <div className="space-y-2">
            {pagamentos.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 text-sm border-t border-black/5 dark:border-white/10 pt-2"
              >
                <div>
                  <p className="font-medium">{p.assinatura.cliente.nome}</p>
                  <p className="text-neutral-400 dark:text-neutral-500 text-xs">
                    {p.assinatura.plano.nome} · pago em {p.pagoEm.toLocaleDateString("pt-BR")}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-orange-600 dark:text-[var(--dourado)]">
                    <Valor>{formatarReais(p.valorCentavos)}</Valor>
                  </span>
                  <EditarPagamento pagamentoId={p.id} dataAtual={p.pagoEm.toISOString().slice(0, 10)} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <SimuladorDistribuicao servicos={servicos} barbeiros={barbeiros} />

      {historico.length > 0 && (
        <>
          <h2 className="text-lg font-semibold mb-3">Histórico</h2>
          <div className="space-y-2">
            {historico.map((d) => (
              <details
                key={d.id}
                className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm"
              >
                <summary className="cursor-pointer flex items-center justify-between text-sm">
                  <span className="font-semibold capitalize">{formatarCompetencia(d.competencia)}</span>
                  <span className="text-orange-600 dark:text-[var(--dourado)] font-semibold">
                    <Valor>{formatarReais(d.totalPoteCentavos)}</Valor>
                  </span>
                </summary>
                <div className="mt-3 space-y-2">
                  {d.itens.map((i) => (
                    <div key={i.id} className="flex items-center justify-between text-sm">
                      <span>{i.barbeiro.nome}</span>
                      <span className="text-neutral-500 dark:text-neutral-400">{i.fichas} ficha(s)</span>
                      <span className="font-semibold text-green-600">
                        <Valor>{formatarReais(i.valorCentavos)}</Valor>
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
