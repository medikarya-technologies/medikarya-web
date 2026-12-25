import "server-only"
import { supabaseServer } from "@/lib/supabase/server"

type Profile = {
  clerk_user_id: string
  full_name: string | null
  email: string | null
  createdAt: number
}

export async function saveStudentProfile({ createdAt, ...profile }: Profile, update = false) {
  // A guest claim can create a streak-only row before Clerk or the dashboard gets here.
  // Keep the original signup time so recovering an old account doesn't start a welcome sequence.
  const created_at = new Date(createdAt).toISOString()
  const { data, error } = await supabaseServer.from("user_profiles").upsert(
    { ...profile, created_at, role: "student", current_streak: 0, longest_streak: 0 },
    { onConflict: "clerk_user_id", ignoreDuplicates: true }
  ).select("clerk_user_id")
  if (error) throw error
  if (data.length || (!update && !profile.email)) return

  // Late signup events must never replace a newer email, an admin role or existing progress.
  const patch = supabaseServer.from("user_profiles")
    .update({
      full_name: profile.full_name,
      email: profile.email,
      ...(!update ? { created_at } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("clerk_user_id", profile.clerk_user_id)
  const result = await (update ? patch : patch.is("email", null))
  if (result.error) throw result.error
}
