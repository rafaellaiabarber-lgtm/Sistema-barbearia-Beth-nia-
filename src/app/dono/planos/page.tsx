import Link from "next/link";
import { Layers } from "lucide-react";
import { listarPlanosPlataforma } from "@/lib/actions/planos-plataforma";
import { NovoPlanoForm } from "./novo-plano-form";
import { PlanoRow } from "./plano-row";
import { TituloSecao } from "../../admin/ui/section-heading";

export const dynamic = "force-dynamic";

export default async function PlanosPlataformaPage() {
  const planos = await listarPlanosPlataforma();

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-[var(--bg-principal)] p-6">
      <div className="max-w-3xl mx-auto">
        <Link href="/dono" className="text-sm text-neutral-500 hover:text-orange-600 dark:hover:text-[var(--dourado)] mb-4 inline-block">
          ← Voltar
        </Link>
        <TituloSecao
          icon={Layers}
          titulo="Planos de assinatura"
          subtitulo={`Os planos que você cobra de cada barbearia pra usar o sistema. Aparecem em /assinar, a página que a pessoa vê ao clicar em "Quero assinar" na página de vendas. O link de pagamento é o link pronto gerado no Mercado Pago, PagSeguro, Asaas ou parecido — depois de pagar, configure lá pra redirecionar a pessoa pra /cadastro.`}
          brilho
        />

        <NovoPlanoForm />

        <div className="space-y-3">
          {planos.map((p) => (
            <PlanoRow key={p.id} plano={p} />
          ))}
          {planos.length === 0 && (
            <p className="text-neutral-400 dark:text-neutral-500">Nenhum plano cadastrado ainda.</p>
          )}
        </div>
      </div>
    </div>
  );
}
