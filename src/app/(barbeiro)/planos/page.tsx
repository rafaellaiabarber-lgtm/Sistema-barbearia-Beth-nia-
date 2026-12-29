import { QrCode } from "lucide-react";
import { requireSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { formatarReais } from "@/lib/format";
import { formatarDiasSemana } from "@/lib/assinaturas";
import { TituloSecao } from "../../admin/ui/section-heading";
import { PlanoLink } from "../../admin/planos/plano-link";
import { Valor } from "../../valor";

export default async function PlanosBarbeiroPage() {
  const session = await requireSession(["ADMIN", "BARBEIRO"]);

  const planos = await prisma.plano.findMany({
    where: { ativo: true, barbeariaId: session.barbeariaId },
    orderBy: { nome: "asc" },
  });

  return (
    <div className="p-4 md:p-8">
      <TituloSecao
        icon={QrCode}
        titulo="Planos"
        destaque="de assinatura"
        subtitulo="Mostre o QR Code ou mande o link pro cliente assinar um plano."
        brilho
      />

      <div className="space-y-3">
        {planos.map((p) => (
          <div key={p.id} className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-4 shadow-sm">
            <p className="font-semibold">{p.nome}</p>
            <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-3">
              <Valor>{formatarReais(p.precoCentavos)}</Valor>/mês · {p.servicosIncluidosPorMes} serviço(s) incluído(s) por
              mês · cobre {formatarDiasSemana(p.diasSemana)}
            </p>
            <PlanoLink plano={p} />
          </div>
        ))}
        {planos.length === 0 && <p className="text-neutral-400 dark:text-neutral-500">Nenhum plano ativo no momento.</p>}
      </div>
    </div>
  );
}
