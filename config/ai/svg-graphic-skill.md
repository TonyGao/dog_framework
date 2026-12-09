# SVG Graphic Design Skill (badges, tags, seals, stamps)

> Distilled design rules for the form designer "text graphic" feature.
> Adapted from ideas in `upbrew-tech/svg-creator-skill` (Apache-2.0, render → verify → fix)
> and `kaankiziltug/logo-design-skill` (MIT for skill text/scripts), plus our own 26 presets.
> This file is a runtime prompt, not vendored code.

## Goal

Design a **decorative SVG** for a form label, badge, tag, seal or stamp.
The editable text is rendered by the app as a separate HTML layer, so the SVG must contain
**no text**. The artwork must feel like a real physical object, not a generic rectangle.

## Output contract

1. Return exactly one `<svg>…</svg>` element. No markdown fences, no explanation.
2. Always include `viewBox`:
   - horizontal badges/ribbons/tags: `0 0 240 120`
   - square seals/medallions: `0 0 200 200`
   - vertical hang tags: `0 0 160 230`
3. Root `xmlns="http://www.w3.org/2000/svg"`; no width/height required (CSS scales it).
4. Main fill/stroke must be `currentColor` so the widget can recolor it.
   White/black may be used only for details, highlights and shadows, usually with `opacity`.
5. No text (`<text>`, `<tspan>`), no script, no `foreignObject`, no `image`, no `style`,
   no event attributes, no external URLs, no raster effects.

## Composition rules

- Start with one clear silhouette; then add 1–3 layers: inner border / ring, decorative motif,
  highlight and shadow. Flat single-shape badges are not acceptable.
- Keep a safe margin of about 6–8% of the canvas; nothing important touches the edge.
- Prefer symmetry and exact centring. Ribbons may be asymmetric in their tails but the label
  band and text area must be balanced.
- Use rounded joins/caps (`stroke-linejoin="round"`, `stroke-linecap="round"`) for a crafted feel.
- At most ~120 drawable elements and ~240 path commands. Remove details smaller than 1/60 of
  the canvas; they vanish at 100 px.
- Avoid extreme aspect ratios (keep between 1:6 and 6:1).

## Shape languages

- **Badge / medal**: circular medallion + stitched or scalloped rim + two ribbon tails.
- **Ribbon / banner**: curved band, folded tails, thin inner line or stitching; text band must
  stay wide enough for one line of text.
- **Tag / hang tag**: pointed or rounded tag silhouette, punched hole (mask), metal eyelet,
  optional string, fold crease, subtle gloss and shadow.
- **Seal**: thick outer ring + thin inner ring + small star + bottom rule; outline style,
  `currentColor` used for stroke and text.
- **Stamp**: double rectangular frame, slight rotation/offset for a rubber-stamp feel.
- **Ornate label**: white paper body, notched/cut corners, scroll flourishes, thin inner rule.
  The paper stays `#ffffff`; border/ornaments use `currentColor`.

## Depth without filters

Use layered shapes instead of filters:

- highlight: white at 0.10–0.20 opacity on the top/left;
- shadow: black at 0.06–0.15 opacity offset by 2–4 units;
- gloss: a lighter band across the upper third;
- rim: a thin white or dark stroke inset 2–4 units.

## Editing an existing SVG

- Preserve the viewBox and the overall silhouette unless the user explicitly asks to change them.
- Make the smallest change that fixes the request or the audit issues.
- Keep the existing colour strategy (`currentColor` for the main shape).
- Never add text to the SVG.

## Self-check before returning

- Is there one obvious silhouette and a readable text area?
- Does it use `currentColor` for the main shape?
- Is it free of text, scripts, external references and style tags?
- Are there fewer than ~120 elements and no invisible/tiny shapes?
- Does it look like a real badge/tag/seal/stamp at 100–200 px?

If any answer is no, fix it before returning.
