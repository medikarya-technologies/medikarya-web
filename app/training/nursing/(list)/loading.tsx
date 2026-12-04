import { NurseListSkeleton } from "@/components/training/training-skeletons"
import { NURSING_CASES } from "@/lib/training/catalog"

// In the (list) group so it covers the list only, not each case's briefing under /training/nursing.
export default function Loading() {
  return <NurseListSkeleton count={NURSING_CASES.length} />
}
