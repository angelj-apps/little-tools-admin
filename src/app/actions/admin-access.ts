"use server";

import { revalidatePath } from "next/cache";
import { requireSuperadmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { CrudState } from "@/app/actions/crud";

function str(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

export async function grantAdminAccess(
  _prev: CrudState,
  formData: FormData,
): Promise<CrudState> {
  await requireSuperadmin();
  const email = str(formData, "email").toLowerCase();
  const notes = str(formData, "notes") || null;

  if (!email.includes("@")) {
    return { error: "Enter a valid email." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("grant_admin_access", {
    target_email: email,
    target_notes: notes,
  });

  if (error) {
    return {
      error:
        error.message.includes("Could not find the function") ||
        error.message.includes("schema cache")
          ? "Run supabase/admin-access.sql in the Supabase SQL editor, then try again."
          : error.message,
    };
  }

  revalidatePath("/admins");
  revalidatePath("/users");

  if (data === "pending") {
    return {
      success: `${email} is approved. They can open the admin portal after they sign in with Google.`,
    };
  }

  return { success: `${email} now has superadmin access.` };
}

export async function revokeAdminAccess(email: string): Promise<CrudState> {
  const session = await requireSuperadmin();
  const normalized = email.trim().toLowerCase();

  if (session.email && session.email.toLowerCase() === normalized) {
    return { error: "You cannot remove your own admin access." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_admin_access", {
    target_email: normalized,
  });

  if (error) return { error: error.message };

  revalidatePath("/admins");
  revalidatePath("/users");
  return { success: `${normalized} no longer has admin access.` };
}
