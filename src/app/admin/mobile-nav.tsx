"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { logout } from "@/lib/actions/auth";
import type { NavGrupo } from "./nav-links";
import { ICONES_NAV } from "./nav-icones";
import { ThemeToggle } from "../theme-toggle";
import { ValoresToggle } from "../valores-toggle";

export function MobileNav({
  grupos,
  nome,
  nomeBarbearia,
  logoUrl,
}: {
  grupos: NavGrupo[];
  nome: string;
  nomeBarbearia: string;
  logoUrl: string | null;
}) {
  const [aberto, setAberto] = useState(false);
  const pathname = usePathname();

  return (
    <div className="md:hidden border-b border-orange-500/10 bg-neutral-950 relative">
      <div className="flex items-center justify-between gap-2 p-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setAberto((v) => !v)}
            aria-label="Abrir menu"
            aria-expanded={aberto}
            className="text-orange-300 hover:text-white p-1 shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          {logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="h-8 w-auto max-w-8 rounded-md object-contain shrink-0" />
          )}
          <div className="min-w-0">
            <p className="font-bold text-base text-white truncate leading-tight">{nomeBarbearia}</p>
            <p className="text-orange-400 text-xs leading-tight">Olá, {nome}</p>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <ValoresToggle className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
          <ThemeToggle className="text-orange-400 hover:text-white hover:bg-orange-500/10" />
        </div>
      </div>

      {aberto && (
        <button
          type="button"
          aria-label="Fechar menu"
          onClick={() => setAberto(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px]"
        />
      )}

      {aberto && (
        <nav className="fixed left-0 top-0 bottom-0 z-50 w-72 max-w-[85vw] overflow-y-auto bg-neutral-950 border-r border-orange-500/10 shadow-2xl flex flex-col gap-3 p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="font-bold text-white">{nomeBarbearia}</p>
            <button
              type="button"
              onClick={() => setAberto(false)}
              aria-label="Fechar menu"
              className="text-orange-300 hover:text-white p-1"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          {grupos.map((g) => (
            <div key={g.titulo ?? "raiz"}>
              {g.titulo && (
                <p className="px-3 mb-1 text-xs font-semibold uppercase tracking-wide text-orange-400">{g.titulo}</p>
              )}
              <div className="flex flex-col gap-1">
                {g.links.map((l) => {
                  const Icone = ICONES_NAV[l.icone];
                  const ativo = pathname === l.href;
                  return (
                    <Link
                      key={l.href}
                      href={l.href}
                      onClick={() => setAberto(false)}
                      style={ativo ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${l.separado ? "mt-2" : ""} ${
                        ativo
                          ? "text-[var(--dourado-contraste)] shadow-[0_4px_16px_-4px_rgba(255,185,40,0.55)]"
                          : "text-orange-100/80 hover:bg-orange-500/10 hover:text-white"
                      }`}
                    >
                      <Icone className="w-4 h-4 shrink-0" />
                      {l.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
          <form action={logout} className="border-t border-white/10 pt-2">
            <button className="w-full text-left rounded-lg px-3 py-2 text-sm text-orange-400 hover:bg-orange-500/10 hover:text-white">
              Sair
            </button>
          </form>
        </nav>
      )}
    </div>
  );
}
