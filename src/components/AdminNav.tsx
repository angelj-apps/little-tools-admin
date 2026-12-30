"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@/components/SignOutButton";

type NavLink = {
  href: string;
  label: string;
};

type NavGroup = {
  title: string;
  links: NavLink[];
};

const GROUPS: NavGroup[] = [
  {
    title: "Overview",
    links: [
      { href: "/", label: "Pulse" },
      { href: "/users", label: "Users" },
    ],
  },
  {
    title: "Content",
    links: [
      { href: "/media", label: "Media" },
      { href: "/ratings", label: "Ratings" },
    ],
  },
  {
    title: "Generation",
    links: [
      { href: "/prompt-chains", label: "Chains" },
      { href: "/prompt-chains/steps", label: "Steps" },
      { href: "/prompt-chains/mix", label: "Mix" },
      { href: "/generation-requests", label: "Gen requests" },
      { href: "/examples", label: "Examples" },
      { href: "/llm-providers", label: "Providers" },
      { href: "/llm-models", label: "Models" },
      { href: "/llm-responses", label: "Responses" },
    ],
  },
  {
    title: "Access",
    links: [
      { href: "/terms", label: "Terms" },
      { href: "/signup-domains", label: "Domains" },
      { href: "/whitelist", label: "Whitelist" },
      { href: "/admins", label: "Admins" },
    ],
  },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/prompt-chains") return pathname === "/prompt-chains";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminNav({
  email,
  collapsed,
  onToggle,
}: {
  email?: string;
  collapsed: boolean;
  onToggle: () => void;
}) {
  const pathname = usePathname();

  return (
    <>
      {collapsed ? (
        <button
          type="button"
          className="admin-sidebar-open"
          aria-expanded={false}
          aria-controls="admin-sidebar"
          onClick={onToggle}
        >
          Open
        </button>
      ) : null}
      <aside
        id="admin-sidebar"
        className={collapsed ? "admin-sidebar is-collapsed" : "admin-sidebar"}
        inert={collapsed ? true : undefined}
      >
        <div className="admin-sidebar-brand">
          <Link href="/" className="admin-mark">
            lt<span>ops</span>
          </Link>
          <button
            type="button"
            className="admin-sidebar-toggle"
            aria-expanded={!collapsed}
            aria-controls="admin-sidebar"
            onClick={onToggle}
          >
            Close
          </button>
        </div>

        <nav className="admin-sidebar-nav" aria-label="Admin">
          {GROUPS.map((group) => (
            <div key={group.title} className="admin-sidebar-group">
              {group.links.map((link) => {
                const active = isActive(pathname, link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={
                      active
                        ? "admin-sidebar-link is-active"
                        : "admin-sidebar-link"
                    }
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="admin-sidebar-meta">
          {email ? <span className="admin-nav-email">{email}</span> : null}
          <SignOutButton />
        </div>
      </aside>
    </>
  );
}
