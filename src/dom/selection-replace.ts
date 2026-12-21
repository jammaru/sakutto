/** Marks the span we insert so scanning and mutation handling ignore it. */
export const SELECTION_REPLACE_ATTR = 'data-sakutto-selection';

// A whole form control or button would be detached while its translation is shown.
const INTERACTIVE_SELECTOR = 'input, textarea, select, button, [contenteditable]';

interface Replacement {
  holder: HTMLSpanElement;
  originals: ChildNode[];
}

function replaceSlice(doc: Document, range: Range, text: string): Replacement | null {
  const holder = doc.createElement('span');
  holder.setAttribute(SELECTION_REPLACE_ATTR, '');
  if (text.includes('\n')) holder.style.whiteSpace = 'pre-wrap';
  try {
    range.surroundContents(holder);
  } catch {
    return null;
  }

  const originals = Array.from(holder.childNodes);
  holder.textContent = text;
  return { holder, originals };
}

function restore(replacements: readonly Replacement[]): void {
  const parents = new Set<Node>();
  for (const { holder, originals } of replacements) {
    const parent = holder.parentNode;
    if (!parent) continue;
    holder.replaceWith(...originals);
    parents.add(parent);
  }
  for (const parent of parents) parent.normalize();
}

/** Keep partial elements in place: only wrap the selected slice of each text node. */
function replaceTextSlices(doc: Document, range: Range, text: string): Replacement[] | null {
  const { startContainer, endContainer, startOffset, endOffset } = range;
  const walker = doc.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
  const slices: { node: Node; start: number; end: number }[] = [];
  for (
    let node = walker.root.nodeType === Node.TEXT_NODE ? walker.root : walker.nextNode();
    node;
    node = walker.nextNode()
  ) {
    if (!range.intersectsNode(node)) continue;
    const start = node === startContainer ? startOffset : 0;
    const end = node === endContainer ? endOffset : (node as Text).length;
    if (start < end) slices.push({ node, start, end });
  }

  const replacements: Replacement[] = [];
  const slice = doc.createRange();
  for (const { node, start, end } of slices) {
    slice.setStart(node, start);
    slice.setEnd(node, end);
    const replacement = replaceSlice(doc, slice, replacements.length === 0 ? text : '');
    if (!replacement) {
      restore(replacements);
      return null;
    }
    replacements.push(replacement);
  }
  return replacements.length > 0 ? replacements : null;
}

function insideInteractive(node: Node): boolean {
  const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement;
  return !!element?.closest(INTERACTIVE_SELECTOR);
}

/** Put `text` where `range` points, keeping the original nodes so the caller can undo it. */
export function replaceRangeText(doc: Document, range: Range, text: string): (() => void) | null {
  const { startContainer, endContainer } = range;
  if (
    range.collapsed ||
    !startContainer.isConnected ||
    !endContainer.isConnected ||
    insideInteractive(startContainer) ||
    insideInteractive(endContainer) ||
    range.cloneContents().querySelector(INTERACTIVE_SELECTOR)
  ) {
    return null;
  }

  const owner = startContainer.ownerDocument ?? doc;
  const whole = replaceSlice(owner, range, text);
  const replacements = whole ? [whole] : replaceTextSlices(owner, range, text);
  return replacements ? () => restore(replacements) : null;
}
