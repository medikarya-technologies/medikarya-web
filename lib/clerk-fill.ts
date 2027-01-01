// Clerk's sign-in and sign-up boxes pick their own width (up to 25rem) and draw their own card, logo and shadow.
// Inside our card on a phone that box came out wider than the room left for it, so our card's overflow-hidden cut
// its right edge off (screens 393-639px wide), and it showed a second card and a second logo inside ours.
// These make Clerk fill whatever width our card gives it and drop the frame and logo that ours already provides.
// They are style objects, not Tailwind classes, because Clerk's own styles win over class names here.
// Clerk draws the border of its inputs and buttons as a shadow just outside them, and its cardBox clips what lies
// outside. With the side padding gone those borders sat on the clip line and their left and right edges were cut,
// so the cardBox lets them show (our own card still has room around it).
export const clerkFillElements = {
  rootBox: { width: "100%" },
  cardBox: { width: "100%", maxWidth: "none", boxShadow: "none", border: "none", borderRadius: 0, background: "transparent", overflow: "visible" },
  card: { width: "100%", boxShadow: "none", border: "none", background: "transparent", paddingLeft: 0, paddingRight: 0 },
  // Our page already shows the logo and heading; Clerk's header (logo, title, subtitle) would only leave a blank gap.
  header: { display: "none" },
  footer: { background: "transparent" },
  // Clerk pads "Already have an account? Sign in" by 32px a side; on a 320px phone that left 190px and the line broke
  // into two cramped columns. Full width, centred, and wrapping as a whole line if it ever has to.
  footerAction: { paddingLeft: 0, paddingRight: 0, flexWrap: "wrap", justifyContent: "center", columnGap: "0.25rem" },
}

// The site's own look for the fields, button and links inside Clerk's sign-in and sign-up boxes, shared so the two
// pages cannot drift apart. The solid brand button matches every other main button (checkout, pricing, dashboard);
// it was a blue-to-teal gradient here only. The colour itself comes from clerkVariables: Clerk's own styles beat a
// background class on its button.
export const clerkFormElements = {
  formButtonPrimary: "w-full rounded-lg py-3 text-sm font-semibold",
  formFieldInput: "rounded-lg border-enc-line-strong bg-enc-sheet text-enc-ink focus:border-brand-500 text-sm sm:text-base",
  formFieldLabel: "text-sm font-medium text-enc-ink",
  socialButtons: "block",
  dividerLine: "block",
  dividerText: "block",
  footerActionText: "text-sm text-enc-ink-2",
  footerActionLink: "font-medium",
}

// Clerk colours its main button and its links from colorPrimary, and needs a plain colour it can work out lighter and
// darker shades from: this is --brand-600 (oklch(0.50 0.18 240) in app/globals.css) as hex.
export const clerkVariables = {
  colorPrimary: "#0069bd",
}
