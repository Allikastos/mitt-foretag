"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  ACTIVE_ORGANIZATION_COOKIE,
  parseOrganizationId,
} from "@/src/lib/hub/active-organization";
import { requireHubContext } from "@/src/lib/hub-server";

export async function switchActiveOrganizationAction(formData: FormData) {
  const submittedOrganizationId = formData.get("organization_id");
  const organizationId = parseOrganizationId(
    typeof submittedOrganizationId === "string" ? submittedOrganizationId : null,
  );

  if (!organizationId) {
    throw new Error("Företaget kunde inte väljas.");
  }

  const { supabase, user } = await requireHubContext();
  const { data: membership, error } = await supabase
    .from("organization_members")
    .select("id")
    .eq("organization_id", organizationId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !membership) {
    throw new Error("Du saknar medlemskap i det valda företaget.");
  }

  const cookieStore = await cookies();
  cookieStore.set(ACTIVE_ORGANIZATION_COOKIE, organizationId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/hub",
  });

  revalidatePath("/hub", "layout");
  redirect("/hub");
}
