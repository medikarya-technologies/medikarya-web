import { HomeSkeleton } from "@/components/training/training-skeletons"

// Each training page has a skeleton of its own shape (components/training/training-skeletons.tsx). This one sits in
// the (home) group so it covers the home page only: a loading.tsx covers every page under its folder, and the home
// skeleton must not flash up on the way to the nursing cases. A loading.tsx is safe here although it is not on the
// public site: these pages are kept out of search (app/training/layout.tsx).
export default function Loading() {
  return <HomeSkeleton />
}
