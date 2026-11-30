/** The popup's and the options page's small DOM helpers. */

/** An element with its properties set and its children appended. */
export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

/** A link that opens in a new tab. */
export function externalLink(href, text) {
  return el("a", { href, target: "_blank", rel: "noopener", textContent: text });
}

/**
 * Shows a notice in `box`: a bold title, then text, then a link, each optional.
 * @param {HTMLElement} box
 * @param {{ kind?: '' | 'error' | 'success', title?: string, text?: string, link?: { href: string, text: string } }} notice
 */
export function showNotice(box, { kind = "", title = "", text = "", link = null }) {
  box.className = kind ? `notice ${kind}` : "notice";
  box.replaceChildren(
    ...(title ? [el("strong", { textContent: title })] : []),
    ...(text ? [text] : []),
    ...(link ? [" ", externalLink(link.href, link.text)] : []),
  );
  box.hidden = false;
}
