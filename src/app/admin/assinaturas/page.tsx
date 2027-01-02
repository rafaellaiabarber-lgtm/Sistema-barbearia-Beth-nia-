import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { competenciaAtual, prestesAVencer } from "@/lib/assinaturas";
import { contarAssinaturasPorCategoria } from "@/lib/actions/assinaturas";
import { CreditCard } from "lucide-react";
import { NovaAssinaturaForm } from "./nova-assinatura-form";
import { ListaAssinaturas } from "./lista-assinaturas";
import { SolicitacoesPendentes } from "./solicitacoes-pendentes";
import { AssinaturasTabs } from "./assinaturas-tabs";
import { TituloSecao } from "../ui/section-heading";

function paraCampoData(data: Date) {
  return data.toISOString().slice(0, 10);
}

export default async function AssinaturasPage({
  searchParams,
}: {
  searchParams: Promise<{ telefone?: string; nome?: string }>;
}) {
  const session = await requireSession(["ADMIN"]);
  const sp = await searchParams;
  const competencia = competenciaAtual();
  const hoje = paraCampoData(new Date());

  const [assinaturas, planosAtivos, barbeirosAtivos, solicitacoesPendentes, contagens] = await Promise.all([
    prisma.assinatura.findMany({
      where: { barbeariaId: session.barbeariaId, status: "ATIVA", situacaoAcesso: "LIBERADO" },
      include: {
        cliente: { include: { barbeirosBloqueados: { select: { barbeiroId: true } } } },
        plano: true,
        barbeiro: true,
        pagamentos: { orderBy: { competencia: "desc" } },
      },
      orderBy: [{ cliente: { nome: "asc" } }],
    }),
    prisma.plano.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.barbeiro.findMany({ where: { ativo: true, barbeariaId: session.barbeariaId }, orderBy: { nome: "asc" } }),
    prisma.solicitacaoAssinatura.findMany({
      where: { barbeariaId: session.barbeariaId, status: "PENDENTE" },
      include: { plano: true },
      orderBy: { criadoEm: "asc" },
    }),
    contarAssinaturasPorCategoria(session.barbeariaId),
  ]);

  const linhas = assinaturas.map((a) => {
    const pagamentoAtual = a.pagamentos.find((p) => p.competencia === competencia);
    const pago = !!pagamentoAtual;
    const outrosPagamentos = a.pagamentos.filter((p) => p.competencia !== competencia);
    const vencendo = prestesAVencer(a.diaVencimento, pago);
    return { assinatura: a, pagamentoAtual, pago, outrosPagamentos, inadimplente: false, vencendo };
  });

  return (
    <div>
      <TituloSecao icon={CreditCard} titulo="Assinaturas" brilho />
      <AssinaturasTabs aba="ativas" contagens={contagens} />

      {solicitacoesPendentes.length > 0 && (
        <SolicitacoesPendentes
          solicitacoes={solicitacoesPendentes.map((s) => ({
            id: s.id,
            clienteNome: s.clienteNome,
            clienteTelefone: s.clienteTelefone,
            planoNome: s.plano.nome,
            criadoEm: s.criadoEm.toISOString(),
          }))}
        />
      )}

      <NovaAssinaturaForm
        planos={planosAtivos}
        barbeiros={barbeirosAtivos}
        telefoneInicial={sp.telefone}
        nomeInicial={sp.nome}
      />

      <ListaAssinaturas
        linhas={linhas}
        competencia={competencia}
        hoje={hoje}
        planos={planosAtivos}
        barbeiros={barbeirosAtivos.map((b) => ({ id: b.id, nome: b.nome }))}
      />
    </div>
  );
}
