// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { isOwnUi } from '@/dom/blocks';
import { buildSegment } from '@/dom/segment';
import { SELECTION_REPLACE_ATTR, replaceRangeText } from '@/dom/selection-replace';
import { capturePageSelection } from '@/dom/session';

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

  it('keeps the original range when the selection changes while translating', () => {
    document.body.innerHTML = '<p>Hello world</p>';
    const text = document.querySelector('p')!.firstChild!;
    const selection = document.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(rangeOver(text, 0, 5));

    const snapshot = capturePageSelection(document);
    selection.removeAllRanges();
    selection.addRange(rangeOver(text, 6, 11));

    const undo = replaceRangeText(document, snapshot!.range!, 'こんにちは');

    expect(document.body.textContent).toBe('こんにちは world');
    undo?.();
    expect(document.body.textContent).toBe('Hello world');
  });

  it('restores the same nodes so a listener on a replaced element still works', () => {
    document.body.innerHTML = '<p>Read <a href="#docs">the docs</a> now</p>';
    const paragraph = document.querySelector('p')!;
    const link = paragraph.querySelector('a')!;
    let clicks = 0;
    link.addEventListener('click', () => {
      clicks += 1;
    });
    const range = document.createRange();
    range.selectNodeContents(paragraph);

    const undo = replaceRangeText(document, range, 'ドキュメント');
    expect(paragraph.textContent).toBe('ドキュメント');
    undo?.();

    const restored = paragraph.querySelector('a')!;
    expect(restored).toBe(link);
    restored.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(clicks).toBe(1);
    expect(paragraph.textContent).toBe('Read the docs now');
  });

  it('marks the inserted span as our own node and ignores it when reading the block', () => {
    document.body.innerHTML = '<p>Hello world</p>';
    const paragraph = document.querySelector('p')!;
    const text = paragraph.firstChild!;

    const undo = replaceRangeText(document, rangeOver(text, 0, 5), 'こんにちは');
    const span = paragraph.querySelector(`[${SELECTION_REPLACE_ATTR}]`);

    expect(span).not.toBeNull();
    expect(span instanceof Element && isOwnUi(span)).toBe(true);
    expect(buildSegment(paragraph)?.source).not.toContain('こんにちは');
    undo?.();
    expect(paragraph.querySelector(`[${SELECTION_REPLACE_ATTR}]`)).toBeNull();
  });

  it('leaves a selection containing a form control to the popup', () => {
    document.body.innerHTML = '<p>Talk to <input value="Keiko"> now</p>';
    const paragraph = document.querySelector('p')!;
    const input = paragraph.querySelector('input')!;
    const range = document.createRange();
    range.selectNodeContents(paragraph);

    expect(replaceRangeText(document, range, 'x')).toBeNull();
    expect(paragraph.querySelector('input')).toBe(input);
    expect(input.value).toBe('Keiko');
  });

  it('refuses a collapsed range', () => {
    document.body.innerHTML = '<p>Hello</p>';
    const text = document.querySelector('p')!.firstChild!;

    expect(replaceRangeText(document, rangeOver(text, 2, 2), 'x')).toBeNull();
  });

  it.each(['a', 'strong'])('replaces text that partially crosses a %s element', (tag) => {
    const original = `<p>Hello <${tag}>bold</${tag}></p>`;
    document.body.innerHTML = original;
    const paragraphText = document.querySelector('p')!.firstChild!;
    const inline = document.querySelector(tag)!;
    const range = document.createRange();
    range.setStart(paragraphText, 0);
    range.setEnd(inline.firstChild!, 2);

    const undo = replaceRangeText(document, range, 'x');
    expect(document.body.textContent).toBe('xld');
    expect(document.querySelector(tag)).toBe(inline);
    undo?.();
    expect(document.body.innerHTML).toBe(original);
    expect(document.querySelector(tag)).toBe(inline);
  });

  it('replaces text across paragraphs, then restores the unchanged DOM', () => {
    const original = '<p>Start here</p><p><code>Middle</code></p><p>Finish here</p>';
    document.body.innerHTML = original;
    const [first, middle, last] = Array.from(document.querySelectorAll('p'));
    const code = middle!.querySelector('code');
    const range = document.createRange();
    range.setStart(first!.firstChild!, 6);
    range.setEnd(last!.firstChild!, 6);

    const undo = replaceRangeText(document, range, 'One\nTwo');

    const holder = first!.querySelector<HTMLElement>(`[${SELECTION_REPLACE_ATTR}]`);
    expect(holder?.textContent).toBe('One\nTwo');
    expect(holder?.style.whiteSpace).toBe('pre-wrap');
    expect(first!.textContent).toBe('Start One\nTwo');
    expect(middle!.textContent).toBe('');
    expect(last!.textContent).toBe(' here');
    undo?.();
    expect(document.body.innerHTML).toBe(original);
    expect(document.querySelector('code')).toBe(code);
  });

  it.each(['button', 'span contenteditable'])('refuses a selection inside %s', (tag) => {
    document.body.innerHTML = `<p><${tag}>Leave this alone</${tag.split(' ')[0]}></p>`;
    const editable = document.querySelector('p')!.firstElementChild!;
    const range = rangeOver(editable.firstChild!, 0, 5);

    expect(replaceRangeText(document, range, 'x')).toBeNull();
    expect(editable.textContent).toBe('Leave this alone');
  });

  it('refuses a range whose nodes left the document', () => {
    document.body.innerHTML = '<p>Hello</p>';
    const text = document.querySelector('p')!.firstChild!;
    const range = rangeOver(text, 0, 5);
    document.body.innerHTML = '<p>Other</p>';

    expect(replaceRangeText(document, range, 'x')).toBeNull();
  });
});
