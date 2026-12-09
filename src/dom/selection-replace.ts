/**
 * Put `text` where `range` points, keeping the original nodes so the caller can undo it.
 *
 * `surroundContents` refuses a range that partially selects an element, which is the
 * common case for a selection that starts in one paragraph and ends in another. Returning
 * null there lets the caller fall back to the popup instead of splitting the page.
 */
export function replaceRangeText(doc: Document, range: Range, text: string): (() => void) | null {
  if (range.collapsed || !range.startContainer.isConnected) return null;

  const holder = doc.createElement('span');
  try {
    range.surroundContents(holder);
  } catch {
    return null;
  }

  const original = holder.innerHTML;
  holder.textContent = text;
  return () => {
    if (!holder.isConnected) return;
    holder.innerHTML = original;
  };
}
