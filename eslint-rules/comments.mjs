// The comment rules ESLint runs (CODING_STANDARDS.md, "Comments"). Their settings live in
// comment-rules.json, which scripts/check-comments.py reads too, for the files ESLint doesn't lint.
import { readFileSync } from "node:fs";

/** @type {{ ticket: string, warningTerms: string[], directives: string[], ignore: string[] }} */
export const settings = JSON.parse(readFileSync(new URL("../comment-rules.json", import.meta.url), "utf8"));

const TICKET = `(?:${settings.ticket})`;

/**
 * A ticket number cut from where a sentence reads as well without it; each is applied until none match.
 * A parenthetical that opens a line is left alone: it may end a sentence from the line before.
 */
const REMOVALS = [
  [new RegExp(String.raw`(?<!^[ \t]*\**) \(${TICKET}\)`, "gm"), ""],
  [new RegExp(String.raw`\(${TICKET}(?:, |: )`, "g"), "("],
  [new RegExp(String.raw`, ${TICKET}\)`, "g"), ")"],
  [new RegExp(String.raw`^(\s*\**\s*)${TICKET}: `), "$1"],
];

/** The comment text with every ticket number it can drop safely dropped. */
export function withoutTickets(text) {
  let previous;
  let next = text;
  do {
    previous = next;
    for (const [pattern, replacement] of REMOVALS) next = next.replace(pattern, replacement);
  } while (next !== previous);
  return next;
}

/** True for a comment that talks to a tool, not a reader: never checked. */
export function isDirective(comment) {
  const text = comment.value.trim();
  return comment.type === "Shebang" || settings.directives.some((directive) => text.startsWith(directive));
}

const ticketPattern = new RegExp(TICKET);

/** @type {import("eslint").Rule.RuleModule} */
const noTicket = {
  meta: {
    type: "suggestion",
    fixable: "code",
    docs: { description: "A comment holds no ticket number: git blame and the PR hold its history." },
    messages: {
      ticket: 'Drop the ticket number from this comment: git blame and the PR hold its history (CODING_STANDARDS.md, "Comments").',
    },
    schema: [],
  },
  create(context) {
    const { sourceCode } = context;
    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          if (isDirective(comment) || !ticketPattern.test(comment.value)) continue;
          const fixed = withoutTickets(comment.value);
          context.report({
            loc: comment.loc,
            messageId: "ticket",
            fix:
              fixed === comment.value
                ? null
                : (fixer) => fixer.replaceTextRange(comment.range, comment.type === "Line" ? `//${fixed}` : `/*${fixed}*/`),
          });
        }
      },
    };
  },
};

export const commentsPlugin = { meta: { name: "comments" }, rules: { "no-ticket": noTicket } };
