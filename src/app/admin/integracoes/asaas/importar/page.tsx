import Link from "next/link";
import { requireSession } from "@/lib/session";
import { ImportarAssinaturas } from "./importar-assinaturas";

export default async function ImportarAssinaturasAsaasPage() {
  await requireSession(["ADMIN"]);

  return (
    <div className="max-w-3xl">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h1 className="text-2xl font-bold">Importar assinaturas do Asaas</h1>
        <Link href="/admin/integracoes/asaas" className="text-sm text-orange-600 dark:text-orange-400 hover:underline">
          ← Voltar
        </Link>
      </div>
      <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-6">
        Busca as assinaturas ativas lá no Asaas e tenta achar, pelo telefone, qual cliente daqui corresponde a cada
        uma. Nada é vinculado sozinho — você confirma cada linha antes.
      </p>

      <ImportarAssinaturas />
    </div>
  );
}
