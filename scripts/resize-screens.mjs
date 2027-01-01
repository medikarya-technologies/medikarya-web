// Makes the smaller copies of the homepage screenshots (public/screens/*.png) that the page serves by screen size:
// <name>-640.webp and <name>-1280.webp, both LOSSLESS WebP. The originals stay for the full-size view.
//
// Why not next/image: its re-encoding (AVIF, quality 90) blurred the small text in these screenshots. Lossless WebP
// keeps every pixel of the resized image, and a 1280-wide copy is what a 640-wide frame needs on a 2x screen.
// A copy that comes out no smaller than the original is dropped (a flat, few-colour PNG can beat its resized lossless
// copy), so the page serves the original there. lib/screens-sizes.json lists the copies kept, for the page's srcset.
// Run after replacing a screenshot:  node scripts/resize-screens.mjs
import { readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs"
import path from "node:path"
import sharp from "sharp"

const DIR = path.join(process.cwd(), "public", "screens")
const WIDTHS = [640, 1280]
const sizes = {}

for (const file of readdirSync(DIR).filter((f) => f.endsWith(".png"))) {
  const src = path.join(DIR, file)
  const { width } = await sharp(src).metadata()
  const kept = []
  for (const w of WIDTHS) {
    if (!width || w >= width) continue // never enlarge; the original already covers that size
    const out = path.join(DIR, `${file.slice(0, -4)}-${w}.webp`)
    const info = await sharp(src).resize({ width: w, kernel: "lanczos3" }).webp({ lossless: true, effort: 6 }).toFile(out)
    const smaller = info.size < statSync(src).size
    console.log(`${path.basename(out)}  ${info.width}x${info.height}  ${(info.size / 1024).toFixed(1)} KiB${smaller ? "" : "  (not smaller: dropped)"}`)
    if (smaller) kept.push(w)
    else unlinkSync(out)
  }
  sizes[`/screens/${file}`] = kept
}
writeFileSync(path.join(process.cwd(), "lib", "screens-sizes.json"), JSON.stringify(sizes, null, 2) + "\n")
