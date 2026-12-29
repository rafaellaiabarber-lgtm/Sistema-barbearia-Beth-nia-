import { Receipt, ArrowDownCircle, ArrowUpCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireSession } from "@/lib/session";
import { formatarReais } from "@/lib/format";
import { TituloSecao } from "../ui/section-heading";
import { CartaoEstatistica } from "../ui/stat-card";
import { NovaContaForm } from "./nova-conta-form";
import { ContaRow } from "./conta-row";
import { Valor } from "../../valor";

function inicioDoDia() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export default async function ContasPage() {
  const session = await requireSession(["ADMIN"]);
  const hoje = inicioDoDia();

  const [aPagar, aReceber] = await Promise.all([
    prisma.contaFinanceira.findMany({
      where: { tipo: "PAGAR", barbeariaId: session.barbeariaId },
      orderBy: { vencimento: "asc" },
    }),
    prisma.contaFinanceira.findMany({
      where: { tipo: "RECEBER", barbeariaId: session.barbeariaId },
      orderBy: { vencimento: "asc" },
    }),
  ]);

  function separar(contas: typeof aPagar) {
    const pendentes = contas.filter((c) => c.status === "PENDENTE");
    const pagas = contas.filter((c) => c.status === "PAGO");
    const atrasadas = pendentes.filter((c) => c.vencimento < hoje);
    const totalPendenteCentavos = pendentes.reduce((s, c) => s + c.valorCentavos, 0);
    return { pendentes, pagas, atrasadas, totalPendenteCentavos };
  }

  const pagar = separar(aPagar);
  const receber = separar(aReceber);

  return (
    <div>
      <TituloSecao icon={Receipt} titulo="Contas a pagar" destaque="e a receber" brilho />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8">
        <CartaoEstatistica
          icon={ArrowDownCircle}
          label={`A pagar${pagar.atrasadas.length > 0 ? ` · ${pagar.atrasadas.length} atrasada(s)` : ""}`}
          valor={<Valor>{formatarReais(pagar.totalPendenteCentavos)}</Valor>}
          gradienteDe="var(--vermelho-premium)"
          gradienteAte="var(--color-red-800)"
        />
        <CartaoEstatistica
          icon={ArrowUpCircle}
          label={`A receber${receber.atrasadas.length > 0 ? ` · ${receber.atrasadas.length} atrasada(s)` : ""}`}
          valor={<Valor>{formatarReais(receber.totalPendenteCentavos)}</Valor>}
          gradienteDe="var(--verde-esmeralda)"
          gradienteAte="var(--color-emerald-700)"
        />
      </div>

      <h2 className="text-lg font-semibold mb-3">Contas a pagar</h2>
      <NovaContaForm tipo="PAGAR" />
      <div className="space-y-2 mb-4">
        {pagar.pendentes.map((c) => (
          <ContaRow key={c.id} conta={c} atrasada={c.vencimento < hoje} />
        ))}
        {pagar.pendentes.length === 0 && <p className="text-neutral-400 dark:text-neutral-500">Nenhuma conta a pagar pendente.</p>}
      </div>
      {pagar.pagas.length > 0 && (
        <details className="mb-8">
          <summary className="cursor-pointer text-sm text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 select-none">
            Contas a pagar já pagas ({pagar.pagas.length})
          </summary>
          <div className="space-y-2 mt-3">
            {pagar.pagas.map((c) => (
              <ContaRow key={c.id} conta={c} atrasada={false} />
            ))}
          </div>
        </details>
      )}

      <h2 className="text-lg font-semibold mb-3">Contas a receber</h2>
      <NovaContaForm tipo="RECEBER" />
      <div className="space-y-2 mb-4">
        {receber.pendentes.map((c) => (
          <ContaRow key={c.id} conta={c} atrasada={c.vencimento < hoje} />
        ))}
        {receber.pendentes.length === 0 && <p className="text-neutral-400 dark:text-neutral-500">Nenhuma conta a receber pendente.</p>}
      </div>
      {receber.pagas.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 select-none">
            Contas a receber já recebidas ({receber.pagas.length})
          </summary>
          <div className="space-y-2 mt-3">
            {receber.pagas.map((c) => (
              <ContaRow key={c.id} conta={c} atrasada={false} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
