import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { deleteAccount } from "@/lib/account/delete-account";
import { allow } from "@/lib/rate-limit";

// "Delete account" in the phone app (medikarya-app), and usable by the website too: the signed-in student's account
// goes, with any subscription stopped first and their data removed (lib/account/delete-account.ts). The app sends its
// Clerk session token as "Authorization: Bearer". The app asks twice before it calls this.
export async function POST() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  if (!allow(`app-delete:${userId}`, 5, 60_000)) return NextResponse.json({ error: "Too many requests" }, { status: 429 });

  try {
    await deleteAccount(userId);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error("Account deletion failed:", error);
    return NextResponse.json(
      { error: "We could not finish deleting your account just now. Please try again, or contact us." },
      { status: 500 },
    );
  }
}
