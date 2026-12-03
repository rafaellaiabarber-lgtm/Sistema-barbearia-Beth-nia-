import QRCode from "qrcode";

export async function FilaStatusQr({ baseUrl, barbeariaSlug }: { baseUrl: string; barbeariaSlug: string }) {
  const url = `${baseUrl}/${barbeariaSlug}/fila-status`;
  const dataUrl = await QRCode.toDataURL(url, { margin: 1, width: 160 });

  return (
    <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl p-4 shadow-sm flex items-center gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={dataUrl} alt="QR Code da fila ao vivo" className="w-24 h-24 shrink-0" />
      <div className="min-w-0">
        <p className="font-semibold text-neutral-900 dark:text-white">Fila ao vivo pro cliente</p>
        <p className="text-neutral-500 dark:text-neutral-400 text-sm mb-1">
          O cliente escaneia e vê quantas pessoas estão esperando agora — sem marcar nada, só pra
          ele decidir se vale a pena vir. Dá pra imprimir e deixar na porta/balcão.
        </p>
        <p className="text-neutral-400 dark:text-neutral-500 text-xs break-all">{url}</p>
      </div>
    </div>
  );
}
