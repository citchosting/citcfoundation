# CITC Foundation: Home Page and Block Editor Update

This updates the **existing** project. Do not rebuild or re-scaffold it. Where this file differs from `CITC_FOUNDATION_SPEC.md` on the home page, colors or editor, this file wins.

The four reference screenshots guide **layout and style only**. Do not copy their name, logo, text, photos, figures or partner logos.

---

## 0. Before changing code
1. Read the current block definitions, renderers, page editor, data model and seed.
2. Report: existing blocks, every admin screen that exposes JSON or code, what you will reuse, and your plan.
3. Back up the local database. Keep all existing pages and content working. No database reset.
4. Wait for approval.

---

## Part A: Block editor without JSON

### A.1 Goal
A non-technical staff member can build and edit any page without seeing JSON, code, IDs or field keys.

### A.2 Schema-driven forms
Each block declares, in one shared place: name, icon, description, default values, Zod schema and field definitions. The editor generates the form from these, so a new block needs no custom JSON handling.

| Field type | Editor control |
|---|---|
| Short / long text | input, textarea with character guidance |
| Rich text | Tiptap toolbar |
| Image | media picker with upload, preview, alt text |
| Link | choose a page, post, campaign or external URL |
| Button | label, link, style |
| Choice | dropdown or visual swatches |
| On/off | toggle |
| Number | number input |
| Repeater | add, remove, duplicate, drag to reorder, collapsible items |
| Content picker | pick items, or "show latest N" |

### A.3 Editor layout
- Left: block list with drag, duplicate, hide, delete. Center: live preview. Right: fields for the selected block.
- "Add block" opens a visual picker with names, descriptions and thumbnails.
- Clicking a block in the preview selects it.
- Desktop, tablet and mobile preview.
- Errors appear beside the field in plain language.
- Save draft, Publish, unsaved-changes warning, undo of a deleted block.

### A.4 Compatibility
- Keep JSON as database storage. Remove it from the UI only, including settings, menus and footer screens.
- Apply the forms to **all** existing blocks, not only the new ones.
- If a block's data shape changes, increase its `version` and write a tested converter.
- An unknown or invalid block shows a friendly warning and its data is preserved.

---

## Part B: Home page

### B.1 Theme
Editable theme tokens in Settings:

| Token | Start value | Use |
|---|---|---|
| primary | `#3D0019` | headings, dark sections, buttons |
| cream | `#FFF5DA` | page background |
| pink | `#F5A9C0` | hero highlight |
| butter | `#FFE494` | amount chips, newsletter field |
| coral | `#F98E75` | news section gradient |
| orange | `#F59A55` | report button |

Headings: Anek Latin, condensed (width about 75–80), weight 800. Body: Noto Sans. Check contrast.

### B.2 Sections, in order
Every section is a block: all text, images, links, colors (from the tokens) and order are editable, and each can be hidden.

| # | Block | Layout | Admin fields |
|---|---|---|---|
| 1 | Headline banner | huge centered uppercase line | headline |
| 2 | Campaign hero | dark rounded panel: text left, cut-out person center, donation card right, faint hand-drawn line behind | heading, highlighted part, text, transparent PNG, card title, amounts (repeater), allow custom amount, button |
| 3 | Current campaigns | 3 cards: photo, title, Donate button | heading, pick campaigns or latest N |
| 4 | Giving mosaic | 3-column grid alternating icon cards and photos | heading, items (repeater): card (icon, title, text, button) or photo |
| 5 | Our impact | dark section, 4 tinted stat cards, report button | heading, stats (icon, figure, description, tint), document link |
| 6 | What would you like to do today? | 6 photo tiles; "+" expands text and button | heading, tiles (repeater) |
| 7 | Partners | bordered logo grid | heading, partners from the Partners module |
| 8 | Latest news | coral gradient, 3 news cards, "See all news" | heading, latest N or picked posts, button |

Sections with no published content are hidden on the public site.

### B.3 Footer
Large faded "CITC" wordmark, three link columns from the menu manager, newsletter signup, contacts, social links and legal line. All editable.

### B.4 New admin modules
- **Campaigns:** title, slug, image, summary, body, suggested amounts, start and end date, status, order. Each has a public detail page.
- **Newsletter subscribers:** validate, block duplicates, rate limit, consent text, list, delete, CSV export (escape formula characters). No email sending.

### B.5 Donation behavior
There is no payment gateway. Choosing an amount and pressing Donate opens the Donate page with the amount and campaign filled in, showing bank details and a UPI QR/link that includes the amount. Validate the amount on the server or against limits. Never show "payment successful", since the site cannot confirm payment.

### B.6 Responsive and accessibility
- Mobile: hero stacks as text, photo, donation card. Grids become one column (partners two).
- Tiles and chips work with keyboard and screen reader, with visible focus and selected state.
- Works from 360px. No sideways scrolling. Lazy-load images below the hero.
- Keep transparency when processing the hero PNG.

### B.7 Content rules
- Seed placeholders only, clearly marked. No invented figures, partners or news.
- Photos of identifiable people, especially children, need the consent flag.
- Seeding must not overwrite a home page that staff have edited. Create the new layout as a **draft** for review.

---

## Done when
- [ ] No JSON is visible anywhere in the admin.
- [ ] Every home section can be edited, reordered, hidden and published from admin.
- [ ] A campaign added in admin appears on the home page after publishing.
- [ ] Existing pages look and work as before.
- [ ] Layout checked at 360px, 768px and 1440px against the screenshots.
- [ ] Lint, tests and build pass; any migration is committed and tested on a copy of current data.
