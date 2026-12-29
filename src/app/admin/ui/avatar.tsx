function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/);
  const primeira = partes[0]?.[0] ?? "";
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] : "";
  return (primeira + ultima).toUpperCase();
}

export function AvatarPessoa({ nome, fotoUrl, tamanho = 40 }: { nome: string; fotoUrl?: string | null; tamanho?: number }) {
  if (fotoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={fotoUrl}
        alt={nome}
        className="rounded-full object-cover shrink-0 ring-2 ring-white/10"
        style={{ width: tamanho, height: tamanho }}
      />
    );
  }
  return (
    <div
      className="rounded-full shrink-0 flex items-center justify-center font-bold text-white ring-2 ring-white/10"
      style={{
        width: tamanho,
        height: tamanho,
        fontSize: tamanho * 0.38,
        backgroundImage: "linear-gradient(135deg, var(--color-orange-500), var(--color-purple-600))",
      }}
    >
      {iniciais(nome)}
    </div>
  );
}
