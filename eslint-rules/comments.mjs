// The comment rules ESLint runs (CODING_STANDARDS.md, "Comments"). Their settings live in
// comment-rules.json, which scripts/check-comments.py reads too, for the files ESLint doesn't lint.
import { readFileSync } from "node:fs";

/** @type {{ ticket: string, warningTerms: string[], quotedCopy: string, maxLines: number, directives: string[], ignore: string[] }} */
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

const quotedCopyPattern = new RegExp(settings.quotedCopy);

/** @type {import("eslint").Rule.RuleModule} */
const noQuotedCopy = {
  meta: {
    type: "suggestion",
    docs: { description: "A comment names a piece of UI, never the copy it shows: the code holds the copy." },
    messages: {
      copy: 'Name the UI this comment means, such as "the empty state\'s heading", not the copy it shows: the code holds the copy (CODING_STANDARDS.md, "Comments").',
    },
    schema: [],
  },
  create(context) {
    const { sourceCode } = context;
    return {
      Program() {
        for (const comment of sourceCode.getAllComments()) {
          if (!isDirective(comment) && quotedCopyPattern.test(comment.value)) context.report({ loc: comment.loc, messageId: "copy" });
        }
      },
    };
  },
};

// A JSDoc tag TypeScript reads as a type, which is code, not prose.
const TYPE_TAG = /^\s*\*?\s*@(?:param|returns?|type|typedef|template|property|callback|import|satisfies)\b/;

/** The lines of a comment's text: a block comment's opening and closing lines, and JSDoc type tags, aren't text. */
export function textLines(comment) {
  const lines = comment.value.split("\n");
  if (comment.type === "Block") {
    if (/^\**\s*$/.test(lines[0])) lines.shift();
    if (lines.length > 0 && /^\s*$/.test(lines.at(-1))) lines.pop();
  }
  return lines.filter((line) => !TYPE_TAG.test(line)).length;
}

/** The comments, in blocks: line comments that each stand on their own line, one under the next, are one block. */
function commentBlocks(sourceCode) {
  const ownLine = (comment) => sourceCode.lines[comment.loc.start.line - 1].slice(0, comment.loc.start.column).trim() === "";
  const blocks = [];
  let previous;
  for (const comment of sourceCode.getAllComments()) {
    if (isDirective(comment)) {
      previous = undefined;
      continue;
    }
    const continues =
      previous?.type === "Line" &&
      comment.type === "Line" &&
      ownLine(previous) &&
      ownLine(comment) &&
      comment.loc.start.line === previous.loc.end.line + 1;
    if (continues) blocks.at(-1).push(comment);
    else blocks.push([comment]);
    previous = comment;
  }
  return blocks;
}

/** @type {import("eslint").Rule.RuleModule} */
const maxLines = {
  meta: {
    type: "suggestion",
    docs: { description: `A comment block is at most ${settings.maxLines} lines.` },
    messages: {
      long: `Cut this comment to ${settings.maxLines} lines or fewer: keep its reason, drop what the code already says (CODING_STANDARDS.md, "Comments").`,
    },
    schema: [],
  },
  create(context) {
    return {
      Program() {
        for (const block of commentBlocks(context.sourceCode)) {
          const lines = block.reduce((total, comment) => total + textLines(comment), 0);
          if (lines > settings.maxLines) {
            context.report({ loc: { start: block[0].loc.start, end: block.at(-1).loc.end }, messageId: "long" });
          }
        }
      },
    };
  },
};

/** The comments directly above `node`, one under the next with nothing between. */
function commentsDirectlyAbove(sourceCode, node) {
  const above = [];
  let line = node.loc.start.line;
  for (const comment of sourceCode.getCommentsBefore(node).toReversed()) {
    if (comment.loc.end.line < line - 1) break;
    above.unshift(comment);
    line = comment.loc.start.line;
  }
  return above;
}

/** @type {import("eslint").Rule.RuleModule} */
const noStoryDescription = {
  meta: {
    type: "suggestion",
    fixable: "code",
    docs: { description: "A story has no description: its name says what it shows, and its play function checks it." },
    messages: {
      description: 'Drop this story\'s description: its name says what it shows (CODING_STANDARDS.md, "Storybook shows the app as it is").',
    },
    schema: [],
  },
  create(context) {
    const { sourceCode } = context;
    const lineRange = (comment) => {
      const start = sourceCode.getIndexFromLoc({ line: comment.loc.start.line, column: 0 });
      const next = sourceCode.lines.length > comment.loc.end.line ? { line: comment.loc.end.line + 1, column: 0 } : comment.loc.end;
      return [start, sourceCode.getIndexFromLoc(next)];
    };
    const check = (node) => {
      const descriptions = commentsDirectlyAbove(sourceCode, node).filter((comment) => !isDirective(comment));
      if (descriptions.length === 0) return;
      context.report({
        loc: { start: descriptions[0].loc.start, end: descriptions.at(-1).loc.end },
        messageId: "description",
        fix: (fixer) => descriptions.map((comment) => fixer.removeRange(lineRange(comment))),
      });
    };
    return { ExportNamedDeclaration: check, ExportDefaultDeclaration: check };
  },
};

export const commentsPlugin = {
  meta: { name: "comments" },
  rules: {
    "no-ticket": noTicket,
    "no-quoted-copy": noQuotedCopy,
    "max-lines": maxLines,
    "no-story-description": noStoryDescription,
  },
};
