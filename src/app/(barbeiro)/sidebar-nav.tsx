"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { BarbeiroNavLink } from "./nav-links";
import { ICONES_NAV_BARBEIRO } from "./nav-icones";

export function BarbeiroSidebarNav({ links }: { links: BarbeiroNavLink[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-1">
      {links.map((l) => {
        const ativo = pathname === l.href;
        const Icone = ICONES_NAV_BARBEIRO[l.icone];
        return (
          <Link
            key={l.href}
            href={l.href}
            style={ativo ? { backgroundImage: "linear-gradient(to right, var(--dourado), var(--dourado-claro))" } : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              ativo ? "text-[var(--dourado-contraste)]" : "text-orange-100/80 hover:bg-orange-500/10 hover:text-white hover:translate-x-0.5"
            }`}
          >
            <Icone className="w-4 h-4 shrink-0" />
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
