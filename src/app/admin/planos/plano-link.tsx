import QRCode from "qrcode";
import type { Plano } from "@prisma/client";
import { CopiarLinkButton } from "../../copiar-link-button";
import { LinkExternoForm } from "./link-externo-form";

export async function PlanoLink({ plano, editavel = false }: { plano: Plano; editavel?: boolean }) {
  const url = plano.linkExterno;
  const dataUrl = url ? await QRCode.toDataURL(url, { margin: 1, width: 160 }) : null;

  return (
    <details>
      <summary className="cursor-pointer text-sm text-orange-600 dark:text-[var(--dourado)] hover:underline select-none">
        Link de pagamento (botão &quot;Comprar&quot; + QR Code)
      </summary>
      <div className="mt-3">
        <p className="text-neutral-400 dark:text-neutral-500 text-xs mb-3">
          Esse link é pro checkout de pagamento desse plano (de outro app/banco). Quando preenchido, aparece um botão
          &quot;Comprar&quot; nesse plano na Página do Clube, que já leva a pessoa direto pra lá — e também vira um QR
          Code, pra usar impresso ou no totem.
        </p>
        {dataUrl && url ? (
          <div className="flex flex-wrap items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={dataUrl} alt="QR Code pra assinar" className="w-32 h-32 rounded-lg border border-black/5 dark:border-white/10" />
            <div className="flex flex-col gap-2">
              <p className="text-neutral-500 dark:text-neutral-400 text-sm break-all max-w-xs">{url}</p>
              <CopiarLinkButton url={url} />
            </div>
          </div>
        ) : (
          <p className="text-neutral-400 dark:text-neutral-500 text-sm">
            {editavel ? "Nenhum link cadastrado ainda — cole um link abaixo." : "Nenhum link cadastrado ainda."}
          </p>
        )}
      </div>
      {editavel && (
        <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/10">
          <LinkExternoForm planoId={plano.id} linkAtual={plano.linkExterno} />
        </div>
      )}
    </details>
  );
}
