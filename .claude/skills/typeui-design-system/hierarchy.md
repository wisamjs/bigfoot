# Visual Hierarchy and Signifiers

> Dependencies: `colors.md`, `typography.md`, `buttons.md`

What makes a control read as one, and what makes the most important thing read first. Job seekers mostly use Bigfoot on a phone, where nothing hovers, so every cue must show at rest. These rules came from the phone tester sessions of 2026-11-28 (BIG-255): testers tapped text that wasn't a control, missed controls that were, and didn't know what an unlabelled symbol meant.

## Signifiers

1. **Mixed-case brand-pink words are links, or sit inside one.** Brand emphasis outside a link is an all-caps eyebrow ("NEXT UP · TOMORROW"), an icon, or a filled badge or tile. In light mode fg-brand is close to the heading colour, so colour alone doesn't mark a link. *Source: NN/g, Beyond Blue Links: Making Clickable Elements Recognizable.*
2. **Every control looks like one at rest, with nothing hovered.** A button has a fill or a border; a link is underlined or carries an arrow or chevron. A hover-only underline doesn't count: touch screens have no hover. *Source: NN/g, Flat UI Elements Attract Less Attention and Cause Uncertainty.*
3. **Anything that looks like a control is one, and it isn't shown twice.** A sortable column header shows only where columns are how you sort; where a Sort menu does the job, the header is hidden.

## Hierarchy

4. **A row's or card's title is its heaviest text.** The company in an applications row, the interview title on its card; metadata is lighter, smaller, or both. Weight follows importance, not the order the data was added. *Source: NN/g, Visual Hierarchy in UX.*
5. **An empty value doesn't read as content.** A value is heavier than its label, but "Not added" is muted, or an add link.
6. **A symbol that isn't a convention carries a visible label wherever it shows,** such as the interview strip's "2 of 4". Screen-reader text alone leaves sighted job seekers guessing. Conventions (+, ×, ⋯, ←, a chevron) may stand alone with an accessible name. *Source: NN/g, Icon Usability.*

## Sources

- NN/g: [Clickable elements](https://www.nngroup.com/articles/clickable-elements/), [Flat UI and uncertainty](https://www.nngroup.com/articles/flat-ui-less-attention-cause-uncertainty/), [Visual hierarchy](https://www.nngroup.com/articles/visual-hierarchy-ux-definition/), [Icon usability](https://www.nngroup.com/articles/icon-usability/)
