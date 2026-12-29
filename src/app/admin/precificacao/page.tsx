import { Calculator } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { percentualX100ParaValor } from "@/lib/format";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../ui/section-heading";
import { Calculadora } from "./calculadora";

export default async function PrecificacaoPage() {
  const session = await requireSession(["ADMIN"]);
  const configuracao = await prisma.configuracaoFinanceira.findUnique({ where: { barbeariaId: session.barbeariaId } });
  const taxaCartaoDefault =
    configuracao?.taxaCartaoPercentualX100 !== null && configuracao?.taxaCartaoPercentualX100 !== undefined
      ? percentualX100ParaValor(configuracao.taxaCartaoPercentualX100)
      : "";
  const impostoDefault =
    configuracao?.impostoPercentualX100 !== null && configuracao?.impostoPercentualX100 !== undefined
      ? percentualX100ParaValor(configuracao.impostoPercentualX100)
      : "";

  return (
    <div>
      <TituloSecao
        icon={Calculator}
        titulo="Precificação"
        subtitulo="Descubra o preço certo pra cobrar em um produto, serviço ou procedimento químico, já contando a taxa da maquininha, o imposto, a comissão do barbeiro e a margem de lucro que você quer ter."
        brilho
      />

      <Calculadora taxaCartaoDefault={taxaCartaoDefault} impostoDefault={impostoDefault} />
    </div>
  );
}
