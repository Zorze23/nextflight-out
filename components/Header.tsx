"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { resetQuery, useMulti, useResults, useTrips } from "@/lib/store";
import { Logo } from "./Logo";

export function Header() {
  const path = usePathname();
  const results = useResults();
  const trips = useTrips();
  const multi = useMulti();
  if (path === "/login") return null;
  const links = [["/", "Search"], ...(multi ? [["/multi", "Results"]] : trips ? [["/trips", "Results"]] : results ? [["/results", "Results"]] : []), ["/about", "About"]];
  return (
    <header className="bg-brand-soft">
      <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-x-4 px-4 py-2">
        <Link href="/" aria-label="NextFlight Out, start a new search" onClick={(e) => { if (!e.metaKey && !e.ctrlKey && !e.shiftKey) { resetQuery(); window.scrollTo(0, 0); } }}
          className="flex min-h-11 items-center gap-2 text-lg font-extrabold whitespace-nowrap">
          <Logo className="h-9" />
          NextFlight Out
        </Link>
        <nav className="-mx-2 flex text-sm font-bold">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={path === href ? "page" : undefined}
              className="flex min-h-11 items-center px-2 underline-offset-4 hover:underline aria-[current]:underline aria-[current]:decoration-2">
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
