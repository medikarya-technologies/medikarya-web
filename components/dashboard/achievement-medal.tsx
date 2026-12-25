import type { MilestoneId } from "@/lib/library/milestones"
import { MilestoneIcon } from "./milestone-icon"

// The seals share a centre so each outline can be repeated for its rim and inset.
const seals = {
  round: "M0-36a36 36 0 1 0 0 72 36 36 0 1 0 0-72",
  shield: "M0-36Q16-27 33-26V-4Q33 22 0 38Q-33 22-33-4V-26Q-16-27 0-36Z",
  hex: "M-4-36Q0-38 4-36L29-22Q33-20 33-15V15Q33 20 29 22L4 36Q0 38-4 36L-29 22Q-33 20-33 15V-15Q-33-20-29-22Z",
  compass: "M0-39L14-29L30-30L29-14L39 0L29 14L30 30L14 29L0 39L-14 29L-30 30L-29 14L-39 0L-29-14L-30-30L-14-29Z",
  gem: "M-15-34H15L34-15V15L15 34H-15L-34 15V-15Z",
  rosette: "M0-38Q6-38 12-32Q30-35 32-15Q44 0 32 15Q30 35 12 32Q0 44-12 32Q-30 35-32 15Q-44 0-32-15Q-30-35-12-32Q-6-38 0-38Z",
}

type MedalStyle = {
  shape: keyof typeof seals
  face: string
  rim: string
  ribbon: string
}

const medals: Record<MilestoneId, MedalStyle> = {
  first_case: { shape: "round", face: "#0871c1", rim: "#94d6ff", ribbon: "#0057a6" },
  cases_5: { shape: "shield", face: "#087c86", rim: "#86dfdb", ribbon: "#10649a" },
  cases_10: { shape: "gem", face: "#4f56b4", rim: "#b8bcff", ribbon: "#354398" },
  cases_25: { shape: "shield", face: "#194579", rim: "#ffce65", ribbon: "#0b6cbb" },
  streak_3: { shape: "hex", face: "#c35628", rim: "#ffbf87", ribbon: "#a83f24" },
  streak_7: { shape: "rosette", face: "#b03d58", rim: "#ffadb0", ribbon: "#892e55" },
  specialties_5: { shape: "compass", face: "#087577", rim: "#84dfc9", ribbon: "#10669b" },
  specialties_10: { shape: "round", face: "#14639a", rim: "#6bdfd4", ribbon: "#0a7f83" },
  xp_250: { shape: "hex", face: "#6746ae", rim: "#c4a6ff", ribbon: "#4c409a" },
  score_80: { shape: "round", face: "#087960", rim: "#87dfbd", ribbon: "#006b87" },
  score_90: { shape: "compass", face: "#aa590c", rim: "#ffce55", ribbon: "#126aba" },
  specialty_complete: { shape: "rosette", face: "#3559aa", rim: "#aabfff", ribbon: "#224693" },
  all_cases: { shape: "gem", face: "#18365a", rim: "#f9c451", ribbon: "#194977" },
}

const sizes = {
  badge: "size-24",
  featured: "size-[120px]",
  row: "size-16",
  compact: "size-11",
}

export function AchievementMedal({ id, size = "badge" }: { id: MilestoneId; size?: keyof typeof sizes }) {
  const { shape, face, rim, ribbon } = medals[id]
  const outline = seals[shape]
  return (
    <div className={`relative grid shrink-0 place-items-center ${sizes[size]}`} aria-hidden>
      <svg className="absolute inset-0 size-full" viewBox="0 0 96 96" fill="none">
        <g fill={ribbon}>
          <path d="M32 54 16 91l16-5 8 10 11-35M64 54l16 37-16-5-8 10-11-35" />
          <path d="M45 61 56 96l8-10 16 5-16-37" fill="white" opacity=".15" />
          <path d="M24 88 35 61M72 88 61 61" stroke={rim} strokeWidth="3" />
        </g>
        <g transform="translate(48 41)" strokeLinejoin="round">
          <path d={outline} transform="translate(0 2)" fill={ribbon} stroke={ribbon} strokeWidth="2" />
          <path d={outline} fill={rim} stroke={rim} strokeWidth="2" />
          <path d={outline} transform="scale(.92)" fill={face} stroke="white" strokeOpacity=".65" />
          <path d={outline} transform="scale(.78)" stroke={rim} strokeWidth="1.8" />
          <path d="M-22 0a22 22 0 0 1 44 0Q-6-8-22 0" fill="white" opacity=".08" />
        </g>
        <path d="m11 6 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM87 55l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#efaa26" />
      </svg>
      <MilestoneIcon id={id} className="relative -top-[6.25%] size-1/3 text-white" />
    </div>
  )
}
