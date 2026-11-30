# UX guidelines

Read when building or reviewing UI. These rules cover navigation and content; how things look is
TypeUI Candy's (`.claude/skills/typeui-design-system/`, with `hierarchy.md` for what makes a control look like one and
`buttons.md` for action hierarchy), and phones are `mobile.md`'s. BIG-255 started this file from
the phone tester sessions of 2026-11-28; BIG-78 adds the rest (loading, errors, forms, and more).
To see a page the way a phone does: `npm run capture -- <page> --width 375`.

## Navigation

1. **Every signed-in page but the top-level ones (rule 2) opens with one way back, above its
   heading, in one style that looks like a link.** Testers lost their way on the application and interview pages,
   where the way back was small grey text. Source: NN/g heuristic 3, user control and freedom; the
   NHS design system's "Back to [parent]" link on mobile. *Checked by human review with
   `npm run capture`.*
2. **Each top-level page (Home, applications, and interviews) is named in the header on wide screens and in
   the header's menu on phones, with the current one marked.** The wordmark also opens Home, but
   isn't the only way: testers didn't think to tap it. Source: NN/g heuristic 6, recognition rather
   than recall. *Checked by human review.*
3. **A page's name appears once in its body: its heading.** The header marks the page; no column
   header or card title repeats it. Home's heading is for screen readers only: it opens on its cards. Source: NN/g heuristic 8, aesthetic and minimalist design.
   *Checked by human review.*

## Content

4. **Show what applies now.** A section for later, such as interview notes before the interview,
   is folded or muted and has no action. Source: NN/g heuristic 8. *Checked by human review.*
5. **Don't state the default.** Fields are optional unless marked required, so "Every field is
   optional" adds nothing. Source: NN/g heuristic 8. *Checked by human review.*

## Sources

- NN/g, [10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/)
- NHS digital service manual, [Breadcrumbs](https://service-manual.nhs.uk/design-system/components/breadcrumbs)
