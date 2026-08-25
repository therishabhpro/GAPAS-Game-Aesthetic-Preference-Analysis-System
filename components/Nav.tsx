/**
 * Navigation Component
 *
 * Shared navigation bar used on all pages.
 * Highlights the active route.
 */

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Capture" },
  { href: "/researcher", label: "Researcher" },
];

export default function Nav() {
  const pathname = usePathname();

  function isActive(href: string): boolean {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  return (
    <header className="page__header">
      <div className="container">
        <nav className="nav" id="main-nav">
          <Link href="/" className="nav__brand">
            <span>GAPAS</span>
          </Link>
          <ul className="nav__links">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className={`nav__link ${isActive(item.href) ? "nav__link--active" : ""}`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
