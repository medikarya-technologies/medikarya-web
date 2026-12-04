import { cn } from "@/lib/utils"
import { PatientAvatar } from "@/components/cases/patient-avatar"
import type { TrainingCase } from "@/lib/training/catalog"

// A training patient's face, seeded by the id the bedside uses, so it is the same person there.

export function Face({ c, className }: { c: TrainingCase; className?: string }) {
  return <PatientAvatar age={c.patient.age} gender={c.patient.gender} seed={c.id} className={className} />
}

/** A row of the patients' faces, overlapping: who is waiting in a set of cases. */
export function FaceStack({ cases, className, ring = "ring-enc-sheet" }: { cases: readonly TrainingCase[]; className?: string; ring?: string }) {
  return (
    <span className={cn("flex -space-x-2.5", className)}>
      {cases.map((c) => (
        <Face key={c.id} c={c} className={cn("h-10 w-10 ring-2", ring)} />
      ))}
    </span>
  )
}
