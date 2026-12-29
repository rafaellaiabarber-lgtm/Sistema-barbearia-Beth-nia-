import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { competenciaAtual, formatarCompetencia } from "@/lib/assinaturas";
import { linkWhatsApp } from "@/lib/format";
import { MessageCircle, ScanLine } from "lucide-react";
import { TituloSecao } from "../ui/section-heading";

export const dynamic = "force-dynamic";

function competenciaAdjacente(competencia: string, delta: number): string {
  const [ano, mes] = competencia.split("-").map(Number);
  const d = new Date(ano, mes - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function limitesDaCompetencia(competencia: string): { inicio: Date; fim: Date } {
  const [ano, mes] = competencia.split("-").map(Number);
  const inicio = new Date(ano, mes - 1, 1, 0, 0, 0, 0);
  const fim = new Date(ano, mes, 0, 23, 59, 59, 999);
  return { inicio, fim };
}

type Situacao = "nao_usou" | "dentro" | "acima";

const LABEL_SITUACAO: Record<Situacao, string> = {
  nao_usou: "Não usou",
  dentro: "Dentro do plano",
  acima: "Acima do plano",
};

const ESTILO_SITUACAO: Record<Situacao, string> = {
  nao_usou: "bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-400 border-red-200 dark:border-red-900",
  dentro: "bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-400 border-green-200 dark:border-green-900",
  acima: "bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-900",
};

export default async function RaioXAssinaturaPage({
  searchParams,
}: {
  searchParams: Promise<{ competencia?: string; planoId?: string }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const sp = await searchParams;
  const competencia = sp.competencia && /^\d{4}-\d{2}$/.test(sp.competencia) ? sp.competencia : competenciaAtual();
  const { inicio, fim } = limitesDaCompetencia(competencia);

  const [assinaturas, planos] = await Promise.all([
    prisma.assinatura.findMany({
      where: {
        barbeariaId: session.barbeariaId,
        status: "ATIVA",
        ...(sp.planoId ? { planoId: sp.planoId } : {}),
      },
      include: { cliente: true, plano: true },
      orderBy: [{ cliente: { nome: "asc" } }],
    }),
    prisma.plano.findMany({ where: { barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
  ]);

  const clienteIds = assinaturas.map((a) => a.clienteId);
  const atendimentos = clienteIds.length
    ? await prisma.atendimento.findMany({
        where: {
          barbeariaId: session.barbeariaId,
          clienteId: { in: clienteIds },
          cobertoPorAssinatura: true,
          status: "CONCLUIDO",
          concluidoEm: { gte: inicio, lte: fim },
        },
        select: { clienteId: true },
      })
    : [];

  const visitasPorCliente = new Map<string, number>();
  for (const a of atendimentos) {
    visitasPorCliente.set(a.clienteId, (visitasPorCliente.get(a.clienteId) ?? 0) + 1);
  }

  const linhas = assinaturas.map((a) => {
    const visitas = visitasPorCliente.get(a.clienteId) ?? 0;
    const incluido = a.plano.servicosIncluidosPorMes;
    let situacao: Situacao;
    if (visitas === 0) situacao = "nao_usou";
    else if (incluido > 0 && visitas > incluido) situacao = "acima";
    else situacao = "dentro";
    return { assinatura: a, visitas, incluido, situacao };
  });

  const grupos: Situacao[] = ["nao_usou", "acima", "dentro"];
  const contagem: Record<Situacao, number> = {
    nao_usou: linhas.filter((l) => l.situacao === "nao_usou").length,
    dentro: linhas.filter((l) => l.situacao === "dentro").length,
    acima: linhas.filter((l) => l.situacao === "acima").length,
  };

  return (
    <div>
      <TituloSecao
        icon={ScanLine}
        titulo="Raio-X da Assinatura"
        subtitulo="Quantas vezes cada assinante veio no mês e o que consumiu — veja quem pagou e não apareceu, e quem usa muito além do que contratou."
        brilho
      />

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <div className="flex items-center gap-2">
          <Link
            href={`/admin/raio-x-assinatura?competencia=${competenciaAdjacente(competencia, -1)}${sp.planoId ? `&planoId=${sp.planoId}` : ""}`}
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-1.5 text-sm hover:bg-neutral-50 dark:hover:bg-white/10"
          >
            ← mês anterior
          </Link>
          <span className="font-semibold capitalize px-2">{formatarCompetencia(competencia)}</span>
          <Link
            href={`/admin/raio-x-assinatura?competencia=${competenciaAdjacente(competencia, 1)}${sp.planoId ? `&planoId=${sp.planoId}` : ""}`}
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-1.5 text-sm hover:bg-neutral-50 dark:hover:bg-white/10"
          >
            próximo mês →
          </Link>
        </div>

        <form method="get" className="flex items-center gap-2">
          <input type="hidden" name="competencia" value={competencia} />
          <select
            name="planoId"
            defaultValue={sp.planoId ?? ""}
            className="rounded-lg border border-neutral-300 dark:border-white/10 px-3 py-1.5 text-sm bg-white dark:bg-black/30"
          >
            <option value="">Todos os planos</option>
            {planos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
          <button
            type="submit"
            style={{ backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" }}
            className="rounded-lg text-[var(--dourado-contraste)] font-semibold px-3 py-1.5 text-sm"
          >
            Filtrar
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Assinantes ativos</p>
          <p className="text-2xl font-bold text-orange-600 dark:text-[var(--dourado)]">{linhas.length}</p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Não usaram</p>
          <p className={`text-2xl font-bold ${contagem.nao_usou > 0 ? "text-red-600" : "text-green-600"}`}>{contagem.nao_usou}</p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Dentro do plano</p>
          <p className="text-2xl font-bold text-green-600">{contagem.dentro}</p>
        </div>
        <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
          <p className="text-neutral-500 dark:text-neutral-400 text-sm">Acima do plano</p>
          <p className={`text-2xl font-bold ${contagem.acima > 0 ? "text-amber-600" : "text-green-600"}`}>{contagem.acima}</p>
        </div>
      </div>

      {grupos.map((situacao) => {
        const linhasDoGrupo = linhas.filter((l) => l.situacao === situacao);
        if (linhasDoGrupo.length === 0) return null;
        return (
          <div key={situacao} className="mb-6">
            <h2 className="font-semibold mb-2">
              {LABEL_SITUACAO[situacao]} ({linhasDoGrupo.length})
            </h2>
            <div className="space-y-2">
              {linhasDoGrupo
                .sort((a, b) => b.visitas - a.visitas)
                .map(({ assinatura: a, visitas, incluido, situacao: situacaoLinha }) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-3 cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm"
                  >
                    <div>
                      <p className="font-semibold">{a.cliente.nome}</p>
                      <p className="text-neutral-500 dark:text-neutral-400 text-sm">
                        {a.plano.nome} — incluído {incluido}x/mês
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`rounded-full border px-3 py-1 text-sm font-medium ${ESTILO_SITUACAO[situacaoLinha]}`}>
                        {visitas}x no mês
                      </span>
                      {a.cliente.telefone && (
                        <a
                          href={linkWhatsApp(a.cliente.telefone)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-3 py-1.5"
                        >
                          <MessageCircle className="w-4 h-4" />
                          WhatsApp
                        </a>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        );
      })}

      {linhas.length === 0 && (
        <p className="text-neutral-400 dark:text-neutral-500">Nenhuma assinatura ativa {sp.planoId ? "nesse plano" : ""}.</p>
      )}
    </div>
  );
}
