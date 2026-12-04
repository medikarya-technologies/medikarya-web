"use server";

import { EvaluationEngine } from "@/engine/evaluationEngine";
import { debriefOf } from "@/lib/cases/views";
import { auth } from "@clerk/nextjs/server";
import { supabaseServer } from "@/lib/supabase/server";
import { getCaseById, getCases } from "@/data/cases";
import { computeMilestones, newlyEarned } from "@/lib/library/milestones";
import { isSimulationCase, type SimulationCaseConfig } from "@/lib/simulation/case-schema";
import { headers } from "next/headers";
import { checkAiAccess } from "@/lib/plans/access";
import { activeInvite } from "@/lib/advisors/invites";
import { scoreClassicAttempt, scoreForPersistence, scoreNursingAttempt, scoreRubricAttempt } from "@/lib/scoring/score-attempt";
import { gradingAuditFor } from "@/lib/scoring/grading-audit";
import { GUEST_ID, guestOwner } from "@/lib/library/guest-claim";
import { guestIdForSave } from "@/lib/library/guest-claim-server";

/** Scoring spends AI (classic cases) and records an attempt: same rules as the AI routes (lib/plans/access.ts). */
async function authorisedCase(caseId: unknown) {
    const h = await headers();
    const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
    const access = await checkAiAccess(caseId, "evaluate", ip);
    if (!access.ok) throw new Error(access.error);
    return access.caseData;
}

interface PersistArgs {
    caseId: string;
    score: number | null;
    xpEarned: number;
    timeTaken: number;
    feedbackJson: Record<string, any>;
    guestId?: string;
}

/** A milestone an attempt has just earned, as the debrief shows it. */
export interface MilestoneNotice {
    id: string;
    title: string;
    detail: string;
}

type AttemptRow = { case_id: string; score: number | null; created_at: string; provisional?: unknown };

/** What the student had done before this attempt, or null when it cannot be read (then no milestone is announced). */
async function attemptsBefore(userId: string): Promise<AttemptRow[] | null> {
    try {
        const { data, error } = await supabaseServer.from("case_attempts").select("case_id, score, created_at, provisional:feedback_json->>provisional").eq("user_id", userId);
        return error ? null : ((data ?? []) as AttemptRow[]);
    } catch {
        return null;
    }
}

/** The milestones this attempt earned: those true with it that were not true without it. Never throws. */
async function milestonesEarnedBy(before: AttemptRow[], attempt: AttemptRow): Promise<MilestoneNotice[]> {
    try {
        const cases = (await getCases()).map((c) => ({ id: c.id, category: c.category }));
        const gained = newlyEarned(computeMilestones({ attempts: before, cases }), computeMilestones({ attempts: [...before, attempt], cases }));
        return gained.map(({ id, title, detail }) => ({ id, title, detail }));
    } catch {
        return [];
    }
}

/**
 * Saves the attempt and bumps the user's streak. A database failure never fails
 * the evaluation the student is waiting on.
 */
async function persistAttempt({ caseId, score, xpEarned, timeTaken, feedbackJson, guestId }: PersistArgs): Promise<{ milestones: MilestoneNotice[] }> {
    let milestones: MilestoneNotice[] = [];
    // Attempt to insert result to Supabase
    try {
        const { userId } = await auth();
        if (userId || guestId) {
            const before = userId ? await attemptsBefore(userId) : null;
            const insertPayload: Record<string, any> = {
                case_id: caseId,
                score: score === null ? null : Math.round(score),
                xp_earned: xpEarned,
                time_taken: timeTaken,
                feedback_json: feedbackJson,
                completed_at: new Date().toISOString()
            };

            if (userId) {
                insertPayload.user_id = userId;
            } else if (guestId) {
                // An attempt needs an owner (user_id cannot be empty). Someone playing through an advisor link has
                // no account, so theirs is filed under the link itself; Admin → Advisors finds it by guest_id. The
                // link is read from their cookie on the server, so a guest id sent by a browser cannot claim one.
                const invite = await activeInvite();
                if (invite && invite.id === guestId) {
                    insertPayload.guest_id = guestId;
                    insertPayload.user_id = `advisor:${invite.id}`;
                } else if (GUEST_ID.test(guestId)) {
                    // A visitor on /try with no account: filed as "guest:<id>", so their plays show in Admin → User
                    // Activity and move onto the account they make next (lib/library/guest-claim.ts). The id is the
                    // server's cookie, not whatever the browser sends. guest_id is left empty, because that column is
                    // how advisor plays are found.
                    insertPayload.user_id = guestOwner(await guestIdForSave(guestId));
                }
            }
            if (!insertPayload.user_id) return { milestones };

            const { error: dbError } = await supabaseServer
                .from("case_attempts")
                .insert(insertPayload);

            if (dbError) {
                console.error("Supabase insert error:", dbError);
            } else {
                console.log("Successfully saved case_attempt to Supabase for", userId ? `User: ${userId}` : `Guest: ${guestId}`, "Case:", caseId);
                if (userId && before) milestones = await milestonesEarnedBy(before, {
                    case_id: caseId,
                    score: score === null ? null : Math.round(score),
                    created_at: new Date().toISOString(),
                    provisional: feedbackJson.provisional,
                });
            }

            // --- Streak Tracking Logic (only for authenticated users) ---
            if (userId) {
            try {
                // Fetch current user profile
                const { data: profile } = await supabaseServer
                    .from("user_profiles")
                    .select("*")
                    .eq("clerk_user_id", userId)
                    .single();

                const today = new Date();
                const todayStr = today.toISOString().split('T')[0]; // YYYY-MM-DD

                if (profile) {
                    const lastActive = profile.last_active_date ? new Date(profile.last_active_date) : null;

                    let newCurrentStreak = profile.current_streak || 0;
                    let newLongestStreak = profile.longest_streak || 0;

                    if (!lastActive) {
                        // First time ever saving a streak for existing profile
                        newCurrentStreak = 1;
                    } else {
                        // Calculate difference in days (ignoring time zones for simplicity, using UTC dates usually better but local works for streaks)
                        const lastActiveStr = lastActive.toISOString().split('T')[0];

                        if (lastActiveStr !== todayStr) {
                            // Not active yet today
                            const msPerDay = 1000 * 60 * 60 * 24;
                            // Reset parsing to midnight to strictly compare days elapsed
                            const todayMidnight = new Date(todayStr).getTime();
                            const lastActiveMidnight = new Date(lastActiveStr).getTime();
                            const daysDifference = Math.floor((todayMidnight - lastActiveMidnight) / msPerDay);

                            if (daysDifference === 1) {
                                // Active yesterday -> streak continues
                                newCurrentStreak += 1;
                            } else if (daysDifference > 1) {
                                // Missed a day -> streak resets
                                newCurrentStreak = 1;
                            }
                            // if daysDifference === 0 somehow, do nothing (handled by !== todayStr but just in case)
                        }
                    }

                    if (newCurrentStreak > newLongestStreak) {
                        newLongestStreak = newCurrentStreak;
                    }

                    // Update profile if date changed
                    if (profile.last_active_date !== todayStr) {
                        await supabaseServer
                            .from("user_profiles")
                            .update({
                                current_streak: newCurrentStreak,
                                longest_streak: newLongestStreak,
                                last_active_date: todayStr,
                                updated_at: new Date().toISOString()
                            })
                            .eq("clerk_user_id", userId);
                    }
                } else {
                    // Safety fallback: profile doesn't exist yet
                    // (normally the Clerk webhook pre-creates it on signup)
                    // If the webhook already created the row, don't overwrite anything
                    await supabaseServer.from("user_profiles").upsert(
                        {
                            clerk_user_id: userId,
                            role: "student",
                            current_streak: 1,
                            longest_streak: 1,
                            last_active_date: todayStr
                        },
                        { onConflict: "clerk_user_id", ignoreDuplicates: true }
                    )
                }
            } catch (streakErr) {
                console.error("Failed to update user streak:", streakErr);
            }
            // --- End Streak Logic ---
            }

        } else {
            console.log("No authenticated user, skipping Supabase insert.");
        }
    } catch (dbEx) {
        console.error("Failed to save to Supabase:", dbEx);
    }
    return { milestones };
}

/**
 * A classic case run at the bedside. The Clinical score is the classic evaluator's, from the
 * case's own `evaluation_config`; the Independent score is that minus what the student spent
 * on assists. The event log is replayed first, so assist prices and the record of what the
 * student did are the server's, not the client's.
 */
async function evaluateClassicEncounter(
    config: SimulationCaseConfig & Record<string, any>,
    events: unknown,
    timeTaken: number,
    guestId?: string
) {
    const { result, simulation, xpEarned } = await scoreClassicAttempt(config, events, timeTaken);
    const caseId = config.id;

    const { milestones } = await persistAttempt({
        caseId,
        score: scoreForPersistence(result.score, !!result.provisional),
        xpEarned,
        timeTaken,
        feedbackJson: {
            ...result,
            xpEarned,
            caseId,
            caseTitle: config.displayTitle || config.title,
            timestamp: new Date().toISOString(),
            gradingAudit: gradingAuditFor(config),
            simulation,
        },
        guestId,
    });

    return { ...result, xpEarned, simulation, milestones };
}

/** A nursing training case (lib/training/overlays.ts): saved like any attempt, under its training id. */
async function evaluateNursingEncounter(config: SimulationCaseConfig & Record<string, any>, events: unknown, timeTaken: number) {
    const { result, xpEarned } = await scoreNursingAttempt(config, events, timeTaken);
    await persistAttempt({
        caseId: config.id,
        score: scoreForPersistence(result.score, !!result.provisional),
        xpEarned,
        timeTaken,
        feedbackJson: {
            ...result,
            xpEarned,
            caseId: config.id,
            caseTitle: config.displayTitle || config.title,
            timestamp: new Date().toISOString(),
            gradingAudit: gradingAuditFor(config),
        },
    });
    return { ...result, xpEarned, milestones: [] as MilestoneNotice[] };
}

/**
 * Scores a simulation encounter: Clinical + Independent, from one event log.
 *
 * The client sends its event log, but the server does not take its word for the
 * parts it can work out itself. It scores against ITS copy of the case (rubric,
 * rules and assist prices), replays only what the student actually did, and
 * regenerates every deterioration and consequence from the case's rules. See
 * lib/simulation/replay.ts.
 */
export async function evaluateSimulation(
    events: unknown,
    caseData: any,
    timeTaken: number = 0,
    guestId?: string
) {
    try {
        const caseId: string | undefined = caseData?.id;
        const authoritative = await authorisedCase(caseId);
        if (!authoritative || !isSimulationCase(authoritative)) {
            throw new Error(`Simulation case "${caseId}" not found`);
        }
        const config = authoritative as SimulationCaseConfig & Record<string, any>;
        // The browser played this case without its answers (lib/cases/views.ts): they go back with the result.
        const debrief = debriefOf(config);
        if (config.track === "nursing") return { ...(await evaluateNursingEncounter(config, events, timeTaken)), debrief };
        if (config.scoring_mode === "classic") return { ...(await evaluateClassicEncounter(config, events, timeTaken, guestId)), debrief };
        const { result, xpEarned } = await scoreRubricAttempt(config, events, timeTaken);

        const { milestones } = await persistAttempt({
            caseId: caseId as string,
            score: scoreForPersistence(result.score, !!result.provisional),
            xpEarned,
            timeTaken,
            feedbackJson: {
                ...result,
                xpEarned,
                caseId,
                caseTitle: (config as any).displayTitle || (config as any).title,
                timestamp: new Date().toISOString(),
                gradingAudit: gradingAuditFor(config),
            },
            guestId,
        });

        return { ...result, xpEarned, milestones, debrief };
    } catch (error) {
        console.error("Simulation evaluation failed", error);
        throw new Error("Failed to evaluate simulation");
    }
}
