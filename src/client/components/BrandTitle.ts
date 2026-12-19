import { html, type TemplateResult } from "lit";

/** The fork's name, shown where the OpenFront logo used to be. */
export const BRAND_NAME = "Overfront";

/**
 * Text title for the nav bars and the phone's top bar (styled in
 * styles/war-theme.css). The OpenFront logo is a proprietary asset that the
 * fork may not show, so the brand is set in type instead.
 */
export function brandTitle(size: "bar" | "nav" = "nav"): TemplateResult {
  const title = size === "bar" ? "text-[15px]" : "text-2xl";
  return html`<span
    class="war-brand war-brand-${size} flex flex-col items-center gap-0.5 select-none"
    role="img"
    aria-label="${BRAND_NAME}"
  >
    <span class="war-brand-title ${title}">${BRAND_NAME}</span>
  </span>`;
}
