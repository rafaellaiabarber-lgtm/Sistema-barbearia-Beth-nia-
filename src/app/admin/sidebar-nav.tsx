"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search, ChevronDown, ChevronRight } from "lucide-react";
import type { NavGrupo } from "./nav-links";
import { ICONES_NAV } from "./nav-icones";

export function SidebarNav({ grupos }: { grupos: NavGrupo[] }) {
  const pathname = usePathname();
  const [busca, setBusca] = useState("");
  const [colapsados, setColapsados] = useState<Record<string, boolean>>({});

  const gruposFiltrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    if (!termo) return grupos;
    return grupos
      .map((g) => ({
        ...g,
        links: g.links.filter(
          (l) => l.label.toLowerCase().includes(termo) || (g.titulo ?? "").toLowerCase().includes(termo)
        ),
      }))
      .filter((g) => g.links.length > 0);
  }, [grupos, busca]);

  function alternarGrupo(titulo: string) {
    setColapsados((atual) => ({ ...atual, [titulo]: !atual[titulo] }));
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="relative mb-4">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-orange-400/80" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Procurar opção do menu..."
          className="w-full rounded-xl bg-white/[0.04] border border-white/10 pl-9 pr-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-orange-500/50 focus:border-orange-500/40 transition-all"
        />
      </div>

      <nav className="flex flex-col gap-0.5 flex-1 overflow-y-auto">
        {gruposFiltrados.map((g, idxGrupo) => {
          const temMultiplos = g.links.length > 1;
          const colapsado = !!colapsados[g.titulo ?? ""] && !busca.trim();

          if (!temMultiplos) {
            const link = g.links[0];
            const ativo = pathname === link.href;
            const Icone = ICONES_NAV[link.icone];
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all duration-150 ${idxGrupo > 0 ? "mt-1" : ""} ${
                  ativo
                    ? "text-[var(--dourado-contraste)] shadow-[0_4px_16px_-4px_rgba(255,185,40,0.55)]"
                    : "text-orange-100/70 hover:bg-white/[0.06] hover:text-white hover:translate-x-0.5"
                }`}
                style={ativo ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
              >
                <Icone className="w-4 h-4 shrink-0" />
                {link.label}
              </Link>
            );
          }

          const Icone = ICONES_NAV[g.icone];
          const algumAtivo = g.links.some((l) => l.href === pathname);

          return (
            <div key={g.titulo} className={idxGrupo > 0 ? "mt-1" : ""}>
              <button
                type="button"
                onClick={() => alternarGrupo(g.titulo ?? "")}
                className={`w-full flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-bold uppercase tracking-wide transition-all duration-150 ${
                  algumAtivo && colapsado
                    ? "bg-white/[0.06] text-orange-300"
                    : "text-neutral-500 hover:bg-white/[0.06] hover:text-orange-300"
                }`}
              >
                <Icone className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left">{g.titulo}</span>
                {colapsado ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {!colapsado && (
                <div className="flex flex-col gap-0.5 mt-1 ml-4 pl-3 border-l border-white/10">
                  {g.links.map((l) => {
                    const ativo = pathname === l.href;
                    const IconeLink = ICONES_NAV[l.icone];
                    return (
                      <Link
                        key={l.href}
                        href={l.href}
                        className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm transition-all duration-150 ${l.separado ? "mt-1.5" : ""} ${
                          ativo
                            ? "text-[var(--dourado-contraste)] font-medium shadow-[0_4px_14px_-4px_rgba(255,185,40,0.5)]"
                            : "text-orange-200/70 hover:bg-white/[0.06] hover:text-white hover:translate-x-0.5"
                        }`}
                        style={ativo ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
                      >
                        <IconeLink className="w-3.5 h-3.5 shrink-0" />
                        {l.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        {gruposFiltrados.length === 0 && (
          <p className="text-orange-300 text-sm px-3 py-2">Nenhuma opção encontrada.</p>
        )}
      </nav>
    </div>
  );
}
