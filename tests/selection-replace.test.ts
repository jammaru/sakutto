// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { replaceRangeText } from '@/dom/selection-replace';

function rangeOver(node: Node, start: number, end: number): Range {
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  return range;
}

describe('replaceRangeText', () => {
  it('swaps the selected text and puts the original back', () => {
    document.body.innerHTML = '<p>Hello world</p>';
    const text = document.querySelector('p')!.firstChild!;

    const undo = replaceRangeText(document, rangeOver(text, 0, 5), 'こんにちは');

    expect(document.body.textContent).toBe('こんにちは world');
    undo?.();
    expect(document.body.textContent).toBe('Hello world');
  });

  it('refuses a collapsed range', () => {
    document.body.innerHTML = '<p>Hello</p>';
    const text = document.querySelector('p')!.firstChild!;

    expect(replaceRangeText(document, rangeOver(text, 2, 2), 'x')).toBeNull();
  });

  it('refuses a selection that starts outside the element it ends in', () => {
    document.body.innerHTML = '<p>Hello <b>bold</b></p>';
    const paragraphText = document.querySelector('p')!.firstChild!;
    const boldText = document.querySelector('b')!.firstChild!;
    const range = document.createRange();
    range.setStart(paragraphText, 0);
    range.setEnd(boldText, 2);

    expect(replaceRangeText(document, range, 'x')).toBeNull();
    expect(document.body.textContent).toBe('Hello bold');
  });

  it('refuses a range whose nodes left the document', () => {
    document.body.innerHTML = '<p>Hello</p>';
    const text = document.querySelector('p')!.firstChild!;
    const range = rangeOver(text, 0, 5);
    document.body.innerHTML = '<p>Other</p>';

    expect(replaceRangeText(document, range, 'x')).toBeNull();
  });
});
