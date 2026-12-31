"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useResults } from "@/lib/store";

export function Header() {
  const path = usePathname();
  const results = useResults();
  if (path === "/login") return null;
  const links = [["/", "Search"], ...(results ? [["/results", "Results"]] : []), ["/about", "About"]];
  return (
    <header className="bg-sign">
      <div className="mx-auto flex max-w-[90rem] flex-wrap items-center justify-between gap-x-4 px-4 py-2">
        <Link href="/" className="flex min-h-11 items-center gap-2 text-lg font-extrabold whitespace-nowrap">
          <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
            <rect width="32" height="32" rx="5" />
            <path d="M10 22 22 10M12 10h10v10" fill="none" stroke="#ffcb05" strokeWidth="4" />
          </svg>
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
