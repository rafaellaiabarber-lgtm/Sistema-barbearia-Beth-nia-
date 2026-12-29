import Link from "next/link";
import { Settings } from "lucide-react";
import { requireSession } from "@/lib/session";
import { ImportarAssinaturas } from "./importar-assinaturas";
import { TituloSecao } from "../../../ui/section-heading";

export default async function ImportarAssinaturasAsaasPage() {
  await requireSession(["ADMIN"]);

  return (
    <div className="max-w-3xl">
      <TituloSecao
        icon={Settings}
        titulo="Importar assinaturas do Asaas"
        subtitulo="Busca as assinaturas ativas lá no Asaas e tenta achar, pelo telefone, qual cliente daqui corresponde a cada uma. Nada é vinculado sozinho — você confirma cada linha antes."
        brilho
        acao={
          <Link href="/admin/integracoes/asaas" className="text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline">
            ← Voltar
          </Link>
        }
      />

      <ImportarAssinaturas />
    </div>
  );
}
