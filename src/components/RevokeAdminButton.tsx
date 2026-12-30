"use client";

import { useState, useTransition } from "react";
import { revokeAdminAccess } from "@/app/actions/admin-access";

export function RevokeAdminButton({ email }: { email: string }) {
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  return (
    <div>
      <button
        type="button"
        className="admin-btn admin-btn-danger"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(`Remove admin access for ${email}?`)) return;
          setError("");
          start(async () => {
            const result = await revokeAdminAccess(email);
            if (result?.error) setError(result.error);
            else window.location.reload();
          });
        }}
      >
        {pending ? "Removing…" : "Revoke"}
      </button>
      {error ? <p className="form-error">{error}</p> : null}
    </div>
  );
}
