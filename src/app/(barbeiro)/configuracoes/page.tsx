import { Palette } from "lucide-react";
import { requireSession } from "@/lib/session";
import { CorTemaPicker } from "../../cor-tema-picker";

export default async function ConfiguracoesPage() {
  await requireSession(["ADMIN", "BARBEIRO"]);

  return (
    <div className="p-6">
      <header className="mb-6 flex items-center gap-2">
        <Palette className="w-6 h-6 text-orange-600 dark:text-orange-400" />
        <h1 className="text-2xl font-bold">Configurações</h1>
      </header>

      <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-5 shadow-sm">
        <p className="font-semibold text-neutral-900 dark:text-white mb-1">Tema de cores</p>
        <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-4">
          Escolha a cor de destaque do sistema. Fica salvo só nesse aparelho.
        </p>
        <CorTemaPicker />
      </div>
    </div>
  );
}
