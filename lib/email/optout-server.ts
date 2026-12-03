import "server-only"

import { supabaseServer } from "@/lib/supabase/server"

// Who has asked not to get the weekly case email. Table email_optout (scripts/create_email_optout.sql, main project).

export async function isOptedOut(userId: string): Promise<boolean> {
  const { data, error } = await supabaseServer.from("email_optout").select("clerk_user_id").eq("clerk_user_id", userId).maybeSingle()
  if (error) throw new Error(`email_optout: ${error.message}`)
  return !!data
}

export async function optOut(userId: string): Promise<void> {
  const { error } = await supabaseServer
    .from("email_optout")
    .upsert({ clerk_user_id: userId }, { onConflict: "clerk_user_id", ignoreDuplicates: true })
  if (error) throw new Error(`email_optout: ${error.message}`)
}
