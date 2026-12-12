import type { LayoutBlock, PageLayout } from './layout';
import { splitQuotedReferenceTitle, type ReferenceTitle } from './language';
import { protectInlineMath } from './protect';

export interface PageReferencePart {
  part: 'head' | 'tail';
  headPage: number;
  reference: ReferenceTitle;
  authors: string;
}

function proseAtEdge(block: LayoutBlock | undefined): block is LayoutBlock {
  return block?.role === 'prose' && block.writing === 0 && !block.tableCell;
}

export function referenceHead(layout: PageLayout): LayoutBlock | undefined {
  const block = layout.blocks.at(-1);
  if (
    proseAtEdge(block) &&
    block.box.y + block.box.height >= layout.pageHeight * 0.88 &&
    /^\[\d+\]\s+[^"“”「」]+,\s*(?:"[^"]+|“[^“”]+|「[^「」]+)$/u.test(block.text)
  ) {
    return block;
  }
}

export function referenceTail(layout: PageLayout): LayoutBlock | undefined {
  const block = layout.blocks[0];
  if (
    proseAtEdge(block) &&
    block.box.y <= layout.pageHeight * 0.15 &&
    /^\p{L}/u.test(block.text) &&
    /["”」]/u.test(block.text)
  ) {
    return block;
  }
}

export function joinPageReference(
  head: LayoutBlock,
  tail: LayoutBlock,
): { reference: ReferenceTitle; authors: string } | null {
  if (Math.abs(head.fontSize - tail.fontSize) > 0.75) return null;
  const split = splitQuotedReferenceTitle(head.text + ' ' + tail.text);
  if (!split || split.before.length + split.title.length <= head.text.length) return null;
  const opening = /["“「]\s*$/u.exec(split.before);
  if (!opening) return null;
  // A pair uses the existing title-only path. Keep the ordinary per-page behavior when
  // either fragment needs its own inline-math placeholders.
  if ([head, tail].some((block) => protectInlineMath(block).text !== block.text)) return null;
  return {
    reference: { ...split, before: opening[0] },
    authors: split.before.slice(0, opening.index).trimEnd(),
  };
}
