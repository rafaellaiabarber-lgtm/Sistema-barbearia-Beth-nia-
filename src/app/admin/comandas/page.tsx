import { requireSession } from "@/lib/session";
import { BuscaComandas } from "./busca-comandas";

export default async function ComandasPage() {
  await requireSession(["ADMIN"]);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Comandas</h1>
      <p className="text-neutral-400 dark:text-neutral-500 text-sm mb-6">
        Busque um cliente pelo nome pra ver o histórico de atendimentos dele e corrigir o valor de algum serviço
        lançado errado — a comissão do barbeiro é recalculada automaticamente em cima do valor corrigido.
      </p>
      <BuscaComandas />
    </div>
  );
}
