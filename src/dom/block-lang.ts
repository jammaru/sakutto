/**
 * A block's own `lang` outranks the one on `<html>`, so a translation written over it would
 * still be typeset as the source language. Both values are kept on the element, where a
 * later content-script generation can find them too.
 */
export const BLOCK_SOURCE_LANG_ATTR = 'data-sakutto-source-lang';
export const BLOCK_TARGET_LANG_ATTR = 'data-sakutto-target-lang';

export function setBlockLanguage(block: Element, target: string): void {
  if (block === block.ownerDocument.documentElement || !block.hasAttribute('lang')) return;
  const source = declaredLanguage(block) ?? '';
  block.setAttribute(BLOCK_SOURCE_LANG_ATTR, source);
  block.setAttribute(BLOCK_TARGET_LANG_ATTR, target);
  block.setAttribute('lang', target);
}

/** Puts the block's own `lang` back, unless the page has changed it since. */
export function restoreBlockLanguage(block: Element): void {
  if (!block.hasAttribute(BLOCK_TARGET_LANG_ATTR)) return;
  const source = declaredLanguage(block);
  if (source !== null) block.setAttribute('lang', source);
  block.removeAttribute(BLOCK_SOURCE_LANG_ATTR);
  block.removeAttribute(BLOCK_TARGET_LANG_ATTR);
}

/** The `lang` the page gave this element, seen through a translation written over it. */
export function declaredLanguage(element: Element): string | null {
  const current = element.getAttribute('lang');
  const written = element.getAttribute(BLOCK_TARGET_LANG_ATTR);
  return written !== null && current === written
    ? element.getAttribute(BLOCK_SOURCE_LANG_ATTR)
    : current;
}
