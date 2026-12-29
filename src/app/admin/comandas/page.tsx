import { ScrollText } from "lucide-react";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../ui/section-heading";
import { BuscaComandas } from "./busca-comandas";

export default async function ComandasPage() {
  await requireSession(["ADMIN"]);

  return (
    <div>
      <TituloSecao
        icon={ScrollText}
        titulo="Comandas"
        subtitulo="Busque um cliente pelo nome pra ver o histórico de atendimentos dele e corrigir o valor de algum serviço lançado errado — a comissão do barbeiro é recalculada automaticamente em cima do valor corrigido."
        brilho
      />
      <BuscaComandas />
    </div>
  );
}
