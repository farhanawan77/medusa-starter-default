/**
 * postinstall: make Stovima gift cards apply LAST among a cart's promotions.
 *
 * Medusa applies promo codes ordered by application_method.value DESC, so a
 * PKR 300 gift card ran before a 10% code and the 10% was taken off what was
 * left (110 instead of 140). A gift card is money, not a discount: every
 * discount must come first. Gift cards are promotions whose campaign
 * identifier starts with "stovima-gc-" (see the web app's createGiftCard).
 *
 * Idempotent; never fails the install (a Medusa upgrade that moves the code
 * just logs a warning and leaves Medusa as it is).
 */
import fs from "fs"
import path from "path"

const MARKER = "/* stovima: gift cards last */"
const ORIGINAL = ".sort(_utils_1.ComputeActionUtils.sortByBuyGetType)"
const PATCHED =
  `.sort((a, b) => { ${MARKER} ` +
  `const gc = (p) => ((p.campaign && p.campaign.campaign_identifier) || "").startsWith("stovima-gc-") ? 1 : 0; ` +
  "return gc(a) - gc(b) || _utils_1.ComputeActionUtils.sortByBuyGetType(a, b); })"

export function patchSource(source: string): string | null {
  if (source.includes(MARKER)) return source
  if (!source.includes(ORIGINAL)) return null
  return source.replace(ORIGINAL, PATCHED)
}

function run() {
  let file: string
  try {
    file = path.join(
      path.dirname(require.resolve("@medusajs/promotion/package.json")),
      "dist/services/promotion-module.js"
    )
  } catch {
    console.warn("[patch-promotion-order] @medusajs/promotion not installed; skipped")
    return
  }
  const source = fs.readFileSync(file, "utf8")
  const next = patchSource(source)
  if (next === null) {
    console.warn("[patch-promotion-order] sort call not found (Medusa changed?); NOT patched")
    return
  }
  if (next !== source) fs.writeFileSync(file, next)
  console.log("[patch-promotion-order] gift cards apply last")
}

if (require.main === module) run()
