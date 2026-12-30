import { grantAdminAccess } from "@/app/actions/admin-access";
import { AdminShell } from "@/components/AdminShell";
import { CrudForm } from "@/components/CrudForm";
import { MissingTableNotice } from "@/components/MissingTableNotice";
import { RevokeAdminButton } from "@/components/RevokeAdminButton";
import { requireSuperadmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type AdminAccessRow = {
  email: string;
  notes: string | null;
  user_id: string | null;
  first_name: string | null;
  last_name: string | null;
  is_superadmin: boolean;
  signed_in: boolean;
};

export default async function AdminsPage() {
  const { email } = await requireSuperadmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_admin_access");
  const rows = (data ?? []) as AdminAccessRow[];

  return (
    <AdminShell email={email}>
      <div className="hero-line">
        <div>
          <h1>Admins</h1>
          <p>
            Grant or remove superadmin access by Google email. Approved people
            can open this portal after they sign in.
          </p>
        </div>
      </div>

      {error ? (
        <MissingTableNotice
          table="admin_emails"
          sqlFile="supabase/admin-access.sql"
        />
      ) : (
        <>
          <div className="panel" style={{ marginBottom: "1rem" }}>
            <CrudForm action={grantAdminAccess} submitLabel="Grant access">
              <div className="form-grid">
                <label>
                  Email
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="person@example.com"
                  />
                </label>
                <label>
                  Notes
                  <input name="notes" placeholder="Optional" />
                </label>
              </div>
            </CrudForm>
          </div>

          {rows.length === 0 ? (
            <p className="empty">No admin emails yet.</p>
          ) : (
            <div className="panel" style={{ overflowX: "auto" }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Name</th>
                    <th>Status</th>
                    <th>Notes</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const name =
                      [row.first_name, row.last_name].filter(Boolean).join(" ") ||
                      "—";
                    const isSelf =
                      Boolean(email) &&
                      row.email.toLowerCase() === email!.toLowerCase();
                    return (
                      <tr key={row.email}>
                        <td className="mono">{row.email}</td>
                        <td>{name}</td>
                        <td>
                          {row.is_superadmin ? (
                            <span className="pill pill-admin">active</span>
                          ) : row.signed_in ? (
                            <span className="pill">signed in</span>
                          ) : (
                            <span className="pill">waiting to sign in</span>
                          )}
                        </td>
                        <td>{row.notes || "—"}</td>
                        <td>
                          {isSelf ? (
                            <span className="pill">you</span>
                          ) : (
                            <RevokeAdminButton email={row.email} />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </AdminShell>
  );
}
