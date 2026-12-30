"use client";

import { useState, type ReactNode } from "react";
import { AdminNav } from "@/components/AdminNav";

export function AdminShell({
  email,
  children,
}: {
  email?: string;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={collapsed ? "admin-app is-collapsed" : "admin-app"}>
      <AdminNav
        email={email}
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
      />
      <div className="admin-shell">{children}</div>
    </div>
  );
}
