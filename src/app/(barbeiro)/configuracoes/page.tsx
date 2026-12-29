import { Palette } from "lucide-react";
import { requireSession } from "@/lib/session";
import { TituloSecao } from "../../admin/ui/section-heading";
import { CorTemaPicker } from "../../cor-tema-picker";

export default async function ConfiguracoesPage() {
  await requireSession(["ADMIN", "BARBEIRO"]);

  return (
    <div className="p-4 md:p-8">
      <TituloSecao icon={Palette} titulo="Configurações" brilho />

      <div className="cartao-painel bg-white dark:bg-black/25 border border-black/5 dark:border-white/10 rounded-2xl p-5 shadow-sm">
        <p className="font-semibold text-neutral-900 dark:text-white mb-1">Tema de cores</p>
        <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-4">
          Escolha qualquer cor de destaque do sistema — ou use um dos atalhos abaixo. Fica salvo só
          nesse aparelho.
        </p>
        <CorTemaPicker />
      </div>
    </div>
  );
}
