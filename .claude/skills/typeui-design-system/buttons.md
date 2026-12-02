# Buttons

> Dependencies: `colors.md`, `radius.md`, `shadows.md`

## Core Specs (every button except ghost and disabled)

- **Radius:** 8px (small-control radius) or 9999px for pills
- **Border:** 2px solid (use a transparent border so the gradient-border recipe can sit on top; outline variants keep their visible 2px border)
- **Shadow:** shadow-xs
- **Glint effect:** Every button except ghost and disabled gets a combined box-shadow that layers the base shadow with an inset top-edge highlight and a subtle outer color glow:
  - `var(--shadow-xs), inset var(--glint-highlight) 0 6px 0px -5px, var(--glint-shadow) 0 4px 10px -5px`
- **Font weight:** 500 (medium)
- **Font:** Allo
- **Text shadow:** subtle wine-toned text shadow for filled gradient buttons — `1px 1px 1px rgba(42,10,29,0.25)` (use a tone from the brand palette, never pure black)
- **Box sizing:** border-box
- **Transition:** all properties, 0.3s

## Brand Gradient Recipe (agnostic)

The primary/brand button uses a layered two-gradient fill — a solid-feeling candy gradient inside, framed by a lighter-to-darker gradient "rim". This is described in values so it can be reproduced in any stack/technology; do not couple it to a framework.

- **Fill (inner / "padding-box"):** linear gradient at ~140deg, from secondary-brand `#B5538C` (≈15%) to brand `#4F1135` (≈115%)
- **Rim (border / "border-box"):** linear gradient at ~142deg, from a light brand highlight `#E59CC4` (≈9%) to brand-strong `#3A0B27` (≈89%)
- **Border:** 2px solid transparent (lets the rim gradient show through)
- **Radius:** 8px
- **Text color:** white
- **Text shadow:** `1px 1px 1px rgba(42,10,29,0.25)`
- **Box shadow (resting):** a soft wine glow — `8px 8px 20px 0 rgba(79,17,53,0.35)` (toned from the brand palette, never pure black)
- **Padding:** 10px 40px (large), line-height 20px
- **Font size:** 18px (large), weight 500
- **Cursor:** pointer
- **Transition:** all 0.3s
- **Hover:** darken the gradient (brightness ~88%), keeping the glow; opacity changes only for disabled

> All gradient stops, borders, and shadows must stay within the brand/secondary candy palette (brand `#4F1135`, secondary `#B5538C`, and their derived shades). Never introduce out-of-palette accents for the gradient, rim, or glow.

## Sizes

| Size | Font size | Horizontal padding | Vertical padding |
|---|---|---|---|
| Extra small | 12px | 12px | 6px |
| Small | 14px | 12px | 8px |
| Base (default) | 14px | 16px | 10px |
| Large | 16px | 20px | 12px |
| Extra large | 16px | 24px | 14px |

## Variants

### Brand
- **Background:** candy gradient fill (see Brand Gradient Recipe) — secondary-brand → brand
- **Border:** 2px transparent with the brand gradient rim
- **Text:** white
- **Hover:** darken the gradient (brightness ~88%); opacity changes only for disabled
- **Focus ring:** 4px, line-brand-subtle color
- **Glint:** yes

### Secondary
- **Background:** card
- **Border:** line-medium
- **Text:** body color
- **Hover:** card-strong background, heading text color
- **Focus ring:** 4px, card-strong color
- **Glint:** yes

### Tertiary
- **Background:** surface
- **Border:** line
- **Text:** body color
- **Hover:** card background, heading text color
- **Focus ring:** 4px, card color
- **Glint:** yes

### Success
- **Background:** success token
- **Border:** transparent
- **Text:** white
- **Hover:** success-strong background
- **Focus ring:** 4px, success-medium color
- **Glint:** yes

### Danger
- **Background:** danger token
- **Border:** transparent
- **Text:** white
- **Hover:** danger-strong background
- **Focus ring:** 4px, danger-medium color
- **Glint:** yes

### Warning
- **Background:** warning token
- **Border:** transparent
- **Text:** white
- **Hover:** warning-strong background
- **Focus ring:** 4px, warning-medium color
- **Glint:** yes

### Dark
- **Background:** dark token
- **Border:** transparent
- **Text:** white
- **Hover:** dark-strong background
- **Focus ring:** 4px, card-strong color
- **Glint:** yes

### Ghost (NO shadow, NO glint)
- **Background:** transparent
- **Border:** transparent
- **Text:** heading color
- **Hover:** card background
- **Focus ring:** 4px, card-strong color
- **No shadow, no glint effect**

### Disabled (NO shadow, NO glint)
- **Background:** disabled token
- **Border:** line-medium
- **Text:** body-subtle color
- **Cursor:** not-allowed
- **No hover, no focus, no shadow, no glint**

## Action Hierarchy

Weight follows importance, and the same job looks the same everywhere. `hierarchy.md` covers what makes any control read as one.

1. **At most one brand button per view, and a view may have none.** It is for the view's main job. A view for reading what's next, like Home, needs none. *Source: eBay Playbook and Workday Canvas, Button.*
2. **Siblings match.** Actions that do the same job on sibling cards, such as Add prep notes and Add interview notes, use the same variant, icon, and placement. *Source: NN/g heuristic 4, consistency and standards.*
3. **The shell's + is the one way to add.** Adding is the app's main job, so the + is brand on every signed-in page: "+ Add ▾" at the sidebar's top from 1024 px, floating at the bottom right below it, each opening Add application, Save posting, and Add interview. The view below it doesn't count it. Cards and page headings have no adds; an empty state's first add ("Add your first application") and an add for something inside the view (an application page's Add interview) stay.
4. **The least important action in a group is a CTA link** (`typography.md`: fg-brand, medium, underlined, with → when it goes somewhere), not another bordered button. Tertiary is a bordered button for page-level actions, not the lightest weight. Prefer making an action a CTA link over shortening button labels. *Source: SAP Fiori, Buttons: the lowest priority gets the lightest treatment.*
5. **A menu button names what it controls:** "Sort: progress", "Filter: All". A value alone can read as another control's value.

Sources: [eBay Playbook](https://playbook.ebay.com/design-system/components/button), [Workday Canvas](https://canvas.workday.com/v8/components/buttons/button), [SAP Fiori](https://www.sap.com/design-system/fiori-design-ios/v25-4/components/buttons/usage), [NN/g heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/).

## Buttons on a Phone

- A card's buttons share one row, splitting it equally, at most two to a row; a third takes the full row below
- A label too long for its half shortens to words from its full name ("Prep notes" for "Add prep notes", "Date" for "Add the date"), which stays its accessible name: a visible label that isn't part of the name fails axe
- Icons may give way to the label in a shared row
- A lone button keeps its own width

## Icons in Buttons

- Icon size: 16x16px
- Spacing: 8px gap between icon and label
- Layout: inline-flex, vertically centered
