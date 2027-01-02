import { Webhook } from "svix"
import { headers } from "next/headers"
import { NextResponse } from "next/server"
import { saveStudentProfile } from "@/lib/email/profile-server"
import { cancelSubscriptions, deleteStudentRecords } from "@/lib/account/delete-account"

// Add this route to the public whitelist in middleware.ts → isPublicRoute
// Pattern: "/api/clerk-webhook(.*)"

export async function POST(req: Request) {
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET

    if (!webhookSecret) {
        console.error("CLERK_WEBHOOK_SECRET is not set")
        return NextResponse.json({ error: "Webhook secret not configured" }, { status: 500 })
    }

    // Grab the Svix headers Clerk sends for verification
    const headerPayload = await headers()
    const svix_id = headerPayload.get("svix-id")
    const svix_timestamp = headerPayload.get("svix-timestamp")
    const svix_signature = headerPayload.get("svix-signature")

    if (!svix_id || !svix_timestamp || !svix_signature) {
        return NextResponse.json({ error: "Missing svix headers" }, { status: 400 })
    }

    const payload = await req.text()

    // Verify the webhook signature
    const wh = new Webhook(webhookSecret)
    let evt: any
    try {
        evt = wh.verify(payload, {
            "svix-id": svix_id,
            "svix-timestamp": svix_timestamp,
            "svix-signature": svix_signature,
        })
    } catch (err) {
        console.error("Webhook verification failed:", err)
        return NextResponse.json({ error: "Invalid signature" }, { status: 401 })
    }

    const { type, data } = evt

    try {
        if (type === "user.deleted" && data.id) {
            // The account was deleted in Clerk (the website's account settings, or the app's route, which has already
            // done this and finds nothing left): stop any subscription and remove the student's data, as
            // lib/account/deletion-plan.ts lists. A failure answers 500, so Clerk sends the event again.
            await cancelSubscriptions(data.id)
            await deleteStudentRecords(data.id)
        } else if (type === "user.created" || type === "user.updated") {
            const primary = data.email_addresses?.find((address: { id: string }) => address.id === data.primary_email_address_id)
            await saveStudentProfile({
                clerk_user_id: data.id,
                full_name: [data.first_name, data.last_name].filter(Boolean).join(" ") || null,
                email: primary?.verification?.status === "verified" ? primary.email_address : null,
                createdAt: data.created_at,
            }, type === "user.updated")
        }
    } catch (error) {
        console.error("Profile sync failed", type, error)
        return NextResponse.json({ error: "Profile sync failed" }, { status: 500 })
    }

    return NextResponse.json({ received: true })
}
