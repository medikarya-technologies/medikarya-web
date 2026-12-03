// When to show the "Add to home screen" card after a debrief. Pure rules, kept apart from the browser code in
// install-app.ts so they can be tested.

export interface InstallState {
  /** Already running as the installed app. */
  installed: boolean
  /** Chrome (Android, desktop) has offered the install and it can be shown with one tap. */
  canPrompt: boolean
  /** iPhone or iPad: install only by hand, from Safari's Share menu. */
  ios: boolean
}

// The card after a debrief: how often it has been shown in this browser and whether the student said "Not now".
/** Shown after at most this many debriefs, then never again. */
export const CARD_MAX_SHOWS = 3

export interface CardMemory {
  shows: number
  dismissed: boolean
}

export function parseCardMemory(raw: string | null): CardMemory {
  try {
    const v = JSON.parse(raw ?? "")
    return { shows: Number.isFinite(v?.shows) ? Math.max(0, Math.floor(v.shows)) : 0, dismissed: v?.dismissed === true }
  } catch {
    return { shows: 0, dismissed: false }
  }
}

/** Whether to show the card now: not installed, the device can install, and the student has not had enough of it. */
export function shouldShowCard(memory: CardMemory, install: InstallState, phone: boolean): boolean {
  if (memory.dismissed || memory.shows >= CARD_MAX_SHOWS) return false
  if (install.installed || !phone) return false
  return install.canPrompt || install.ios
}
