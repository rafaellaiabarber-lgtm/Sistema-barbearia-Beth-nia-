import Link from "next/link";
import { Target } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { buscarResumoMetaFaturamento } from "@/lib/metas-financeiras-server";
import { gerarSugestoesVenda, type ItemVendavel } from "@/lib/sugestao-vendas";
import { TituloSecao } from "../../admin/ui/section-heading";
import { Valor } from "../../valor";
import { CartaoVidro } from "../../admin/ui/glass-card";
import { BarraProgresso } from "../barra-progresso";

function CardMeta({
  titulo,
  metaCentavos,
  realizadoCentavos,
}: {
  titulo: string;
  metaCentavos: number;
  realizadoCentavos: number;
}) {
  const faltaCentavos = Math.max(metaCentavos - realizadoCentavos, 0);
  const percentual = metaCentavos > 0 ? (realizadoCentavos / metaCentavos) * 100 : 0;
  const bateu = metaCentavos > 0 && realizadoCentavos >= metaCentavos;

  return (
    <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
      <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-3">{titulo}</p>
      <p className="text-2xl font-bold text-neutral-900 dark:text-white mb-1">
        <Valor>{formatarReais(realizadoCentavos)}</Valor>
        <span className="text-neutral-400 dark:text-neutral-500 text-base font-normal">
          {" "}
          / <Valor>{formatarReais(metaCentavos)}</Valor>
        </span>
      </p>
      <BarraProgresso percentual={percentual} emRisco={!bateu && percentual < 50} />
      <p className="text-sm mt-2">
        {bateu ? (
          <span className="text-green-600 dark:text-green-400 font-medium">Meta batida! 🎉</span>
        ) : (
          <>
            <span className="text-neutral-500 dark:text-neutral-400">Falta </span>
            <span className="font-semibold text-neutral-700 dark:text-neutral-200">
              <Valor>{formatarReais(faltaCentavos)}</Valor>
            </span>
            <span className="text-neutral-500 dark:text-neutral-400"> ({percentual.toFixed(0)}%)</span>
          </>
        )}
      </p>
    </div>
  );
}

export default async function MinhasMetasPage() {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  if (!session.barbeiroId) {
    return (
      <div className="p-4 md:p-8">
        <TituloSecao icon={Target} titulo="Minhas metas" brilho />
        <p className="text-neutral-500 dark:text-neutral-400">Essa área é pessoal de cada barbeiro.</p>
      </div>
    );
  }

  const [resumo, barbeiro, servicosAtivos] = await Promise.all([
    buscarResumoMetaFaturamento(session.barbeariaId, session.barbeiroId),
    prisma.barbeiro.findUnique({ where: { id: session.barbeiroId }, select: { comissaoPercentual: true } }),
    prisma.servico.findMany({ where: { barbeariaId: session.barbeariaId, ativo: true }, orderBy: { nome: "asc" } }),
  ]);

  if (!resumo) {
    return (
      <div className="p-4 md:p-8">
        <TituloSecao icon={Target} titulo="Minhas metas" brilho />
        <p className="text-neutral-500 dark:text-neutral-400">
          Você ainda não tem uma meta mensal de comissão cadastrada. Peça pro seu gestor cadastrar em
          Barbeiros, no painel admin.
        </p>
      </div>
    );
  }

  const { proRata, faturamentoHojeCentavos, faturamentoSemanaCentavos, faturamentoMesCentavos, previsao, emRisco } = resumo;

  const comissaoPadrao = barbeiro?.comissaoPercentual ?? 0;
  const itensVendaveis: ItemVendavel[] = servicosAtivos.map((s) => ({
    nome: s.nome,
    tipo: "servico" as const,
    precoCentavos: s.precoCentavos,
    comissaoCentavos: Math.round((s.precoCentavos * (s.comissaoPercentual ?? comissaoPadrao)) / 100),
  }));
  const faltaHojeCentavos = Math.max(proRata.metaDiariaCentavos - faturamentoHojeCentavos, 0);
  const sugestoesHoje = gerarSugestoesVenda(faltaHojeCentavos, itensVendaveis);

  return (
    <div className="p-4 md:p-8">
      <TituloSecao
        icon={Target}
        titulo="Minhas metas"
        subtitulo="Meta de comissão — o que você recebe, não o preço cheio cobrado do cliente."
        brilho
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <CardMeta titulo="Hoje" metaCentavos={proRata.metaDiariaCentavos} realizadoCentavos={faturamentoHojeCentavos} />
        <CardMeta titulo="Esta semana" metaCentavos={proRata.metaSemanalCentavos} realizadoCentavos={faturamentoSemanaCentavos} />
        <CardMeta titulo="Este mês" metaCentavos={proRata.metaMensalCentavos} realizadoCentavos={faturamentoMesCentavos} />
      </div>

      {sugestoesHoje.length > 0 && (
        <CartaoVidro tintColor="var(--dourado)" className="mb-6">
          <p className="text-sm font-semibold text-neutral-800 dark:text-neutral-100 mb-2">
            Faltam <Valor>{formatarReais(faltaHojeCentavos)}</Valor> de comissão pra bater sua meta de hoje. Pode ser com:
          </p>
          <ul className="space-y-1">
            {sugestoesHoje.map((s, i) => (
              <li key={i} className="text-sm text-neutral-600 dark:text-neutral-300">
                • {s.quantidade}x {s.nome} (<Valor>{formatarReais(s.comissaoCentavos)}</Valor> de comissão cada)
              </li>
            ))}
          </ul>
        </CartaoVidro>
      )}

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
        <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-200 mb-2">Projeção de fechamento do mês</p>
        <p className="text-2xl font-bold text-neutral-900 dark:text-white mb-1">
          <Valor>{formatarReais(previsao.previsaoFechamentoCentavos)}</Valor>
        </p>
        <p className={`text-sm ${emRisco ? "text-amber-600 dark:text-amber-400" : "text-green-600 dark:text-green-400"}`}>
          {emRisco
            ? "No ritmo atual, você não vai bater a meta mensal."
            : "No ritmo atual, você está no caminho de bater a meta mensal."}
        </p>
        {previsao.faltamPorDiaCentavos !== null && previsao.faltamPorDiaCentavos > 0 && (
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mt-1">
            Faltam <Valor>{formatarReais(previsao.faltamPorDiaCentavos)}</Valor> por dia nos dias restantes do mês.
          </p>
        )}
      </div>

      <p className="text-neutral-400 dark:text-neutral-500 text-xs mt-6">
        As metas diária e semanal são calculadas a partir da sua meta mensal, dividida pelos dias úteis do mês
        (segunda a sábado). Acompanhe também{" "}
        <Link href="/minhas-vendas" className="text-orange-600 dark:text-[var(--dourado)] hover:underline">
          suas vendas por produto e serviço
        </Link>{" "}
        ou{" "}
        <Link href="/fila" className="text-orange-600 dark:text-[var(--dourado)] hover:underline">
          suas metas por nível e bonificação
        </Link>
        .
      </p>
    </div>
  );
}
