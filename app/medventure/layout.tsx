import { notFound } from "next/navigation"

// Medventure was taken down on 2026-12-02: the organisers stopped replying and the event never ran. Every page under
// /medventure (the landing page, the join page, the challenge, results, feedback and the organiser desk) now answers
// "not found", and medventure.medikarya.in sends visitors to the main site (middleware.ts). The code stays in place,
// so the challenge can be brought back for another event by deleting this file and the redirect.
export default function MedventureTakenDown(): never {
  notFound()
}
