import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { competenciaAtual, prestesAVencer } from "@/lib/assinaturas";
import { NovaAssinaturaForm } from "./nova-assinatura-form";
import { ListaAssinaturas } from "./lista-assinaturas";
import { SolicitacoesPendentes } from "./solicitacoes-pendentes";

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

  const [assinaturas, planosAtivos, barbeirosAtivos, solicitacoesPendentes] = await Promise.all([
    prisma.assinatura.findMany({
      where: { barbeariaId: session.barbeariaId },
      include: {
        cliente: true,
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
  ]);

  const ativas = assinaturas.filter((a) => a.status === "ATIVA");

  const linhas = assinaturas.map((a) => {
    const pagamentoAtual = a.pagamentos.find((p) => p.competencia === competencia);
    const pago = !!pagamentoAtual;
    const outrosPagamentos = a.pagamentos.filter((p) => p.competencia !== competencia);
    const inadimplente = a.status === "ATIVA" && a.situacaoAcesso !== "LIBERADO";
    const vencendo = a.status === "ATIVA" && a.situacaoAcesso === "LIBERADO" && prestesAVencer(a.diaVencimento, pago);
    return { assinatura: a, pagamentoAtual, pago, outrosPagamentos, inadimplente, vencendo };
  });

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Assinaturas</h1>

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
        totalAtivas={ativas.length}
        planos={planosAtivos}
      />
    </div>
  );
}
