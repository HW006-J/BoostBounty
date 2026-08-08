"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { WalletButton } from "@/components/layout/WalletButton";
import { Badge } from "@/components/ui/Badge";

const NAV_LINKS = [
  { href: "/", label: "Explore" },
  { href: "/requests", label: "Requests" },
  { href: "/bets", label: "Bets" },
  { href: "/arcade", label: "Arcade" },
  { href: "/activity", label: "My Activity" },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <span className="text-h2 font-black tracking-tight text-brand-700">
            Boost<span className="text-brand-500">Bounty</span>
          </span>
        </Link>

        <nav className="hidden flex-1 items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => {
            const isActive = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-body font-bold transition-colors",
                  isActive ? "bg-brand-50 text-brand-700" : "text-ink-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <Badge tone="info" className="hidden sm:inline-flex">
            Monad Testnet
          </Badge>
          <WalletButton />
        </div>
      </div>

      <nav className="flex items-center gap-1 overflow-x-auto border-t border-border px-4 py-2 md:hidden">
        {NAV_LINKS.map((link) => {
          const isActive = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "shrink-0 rounded-lg px-3 py-1.5 text-caption font-bold transition-colors",
                isActive ? "bg-brand-50 text-brand-700" : "text-ink-muted",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
