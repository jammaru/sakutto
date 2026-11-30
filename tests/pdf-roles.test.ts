import { describe, expect, it } from 'vitest';
import { traitsOfName } from '@/pdf/fonts';
import { groupLines } from '@/pdf/lines';
import { isEquation, isTick, layoutPage } from '@/pdf/layout';
import { isImageOnlyPage } from '@/pdf/extract';
import { piece } from './support/pdf-pieces';

describe('equation detection beyond Computer Modern', () => {
  it('recognises MathJax and Times-style math faces as math', () => {
    for (const name of [
      'MJXTEX-I',
      'ABCDEF+MathJax_Math-Italic',
      'ABCDEF+NTXMI10',
      'ABCDEF+Symbol',
      'ABCDEF+MTExtra',
    ]) {
      expect(traitsOfName(name).math, name).toBe(true);
    }
    expect(traitsOfName('ABCDEF+TimesNewRomanPS-ItalicMT').math).toBe(false);
    expect(traitsOfName('CBRNUA+CMR10').math).toBe(false);
  });

  it('treats an indented operator line without a math face as a display equation', () => {
    const lines = groupLines([
      piece('The update is then written as', 49, 100, 200),
      piece('S = (I − β)S', 150, 130, 72, { italic: true }),
      piece('Here the loss is summed over the sequence.', 49, 160, 400),
    ]);
    expect(
      isEquation(
        lines.filter((line) => line.text.includes('=')),
        49,
      ),
    ).toBe(true);
    const layout = layoutPage(lines);
    expect(layout.skipped.some((block) => block.role === 'equation')).toBe(true);
    expect(layout.blocks.some((block) => block.text.includes('S = (I'))).toBe(false);
    expect(layout.blocks.some((block) => block.text.includes('loss is summed'))).toBe(true);
  });
});

describe('figure labels versus ticks', () => {
  it('keeps a caption even when the drawing’s box covers the line under it', () => {
    const lines = groupLines([
      piece('Router', 150, 300, 40),
      piece('Figure 2. Routing of tokens to experts.', 49, 380, 220),
    ]);
    const figures = { images: [{ x: 40, y: 260, width: 320, height: 140 }] };
    const layout = layoutPage(lines, figures);
    const caption = layout.blocks.find((block) => block.text.startsWith('Figure 2'));
    expect(caption?.role).toBe('caption');
  });

  it('keeps even a full sentence inside a figure as a figure-label, never prose', () => {
    const lines = groupLines([
      piece('A pipeline that scores each module before it is shown.', 49, 80, 280),
      piece(
        'This sentence is drawn inside the diagram and must not be painted over.',
        90,
        240,
        220,
      ),
    ]);
    const figures = { images: [{ x: 70, y: 180, width: 260, height: 160 }] };
    const layout = layoutPage(lines, figures);
    expect(layout.blocks.some((block) => block.text.includes('drawn inside the diagram'))).toBe(
      false,
    );
    expect(
      layout.skipped.some(
        (block) => block.text.includes('drawn inside the diagram') && block.role === 'figure-label',
      ),
    ).toBe(true);
  });

  it('marks only the lines inside a straddling run as figure labels', () => {
    const lines = groupLines([
      piece('The opening sentence of this paragraph is outside the drawing.', 49, 100, 320),
      piece('The middle line is drawn inside the diagram and must stay there.', 49, 112, 320),
      piece('The closing line is also part of the diagram artwork.', 49, 124, 320),
    ]);
    const figures = { images: [{ x: 40, y: 101, width: 360, height: 30 }] };
    const layout = layoutPage(lines, figures);
    expect(
      layout.blocks.some(
        (block) =>
          block.role === 'prose' && block.text.includes('opening sentence of this paragraph'),
      ),
    ).toBe(true);
    expect(layout.blocks.some((block) => block.text.includes('middle line'))).toBe(false);
    expect(
      layout.skipped.some(
        (block) => block.role === 'figure-label' && block.text.includes('middle line'),
      ),
    ).toBe(true);
  });

  it('leaves a diagram node untranslated so it cannot overflow the box beside it', () => {
    const lines = groupLines([
      piece('The model routes each token to two of its experts', 49, 600, 250),
      piece('Encoder', 150, 300, 40),
      piece('0.5', 190, 340, 16),
      piece('k', 300, 340, 8),
    ]);
    const figures = { images: [{ x: 120, y: 270, width: 300, height: 120 }] };
    const layout = layoutPage(lines, figures);
    const texts = layout.blocks.map((block) => block.text);
    expect(texts).toContain('The model routes each token to two of its experts');
    expect(texts).not.toContain('Encoder');
    expect(texts.some((text) => text === '0.5')).toBe(false);
    expect(
      layout.skipped.some((block) => block.text === 'Encoder' && block.role === 'figure-label'),
    ).toBe(true);
    expect(
      layout.skipped.some((block) => block.text === '0.5' && block.role === 'figure-label'),
    ).toBe(true);
  });

  it('leaves tight flowchart labels and table-in-figure numbers on the drawing', () => {
    const lines = groupLines([
      piece('A pipeline that scores each module before it is shown.', 49, 80, 280),
      piece('LOC', 90, 220, 24),
      piece('3', 200, 250, 8),
      piece('Evaluation by LLM', 90, 290, 90),
      piece('m1', 90, 400, 16),
      piece('m2', 200, 430, 16),
    ]);
    const figures = { images: [{ x: 70, y: 180, width: 260, height: 260 }] };
    const layout = layoutPage(lines, figures);
    expect(
      layout.skipped.some((block) => block.text === 'LOC' && block.role === 'figure-label'),
    ).toBe(true);
    expect(
      layout.skipped.some(
        (block) => block.text === 'Evaluation by LLM' && block.role === 'figure-label',
      ),
    ).toBe(true);
    expect(
      layout.skipped.some((block) => block.text === 'm1' && block.role === 'figure-label'),
    ).toBe(true);
    expect(layout.blocks.some((block) => block.text === 'LOC')).toBe(false);
    expect(layout.blocks.some((block) => block.text === 'Evaluation by LLM')).toBe(false);
    expect(layout.blocks.some((block) => block.text.includes('pipeline that scores'))).toBe(true);
  });

  it('leaves a tiny diagram word untranslated because the type would be unreadable', () => {
    const lines = groupLines([
      piece('The recent advances on transformer-based models', 49, 100, 252),
      piece('Summarization', 76, 300, 29, { em: 4 }),
    ]);
    const layout = layoutPage(lines);
    expect(layout.blocks.some((block) => block.text.includes('Summarization'))).toBe(false);
  });
});

describe('isTick', () => {
  it('accepts numbers, units and single letters, and rejects words', () => {
    expect(isTick('0.5')).toBe(true);
    expect(isTick('10^2')).toBe(true);
    expect(isTick('k')).toBe(true);
    expect(isTick('Encoder')).toBe(false);
    expect(isTick('Training loss')).toBe(false);
  });
});

describe('code, furniture, and image-only pages', () => {
  it('leaves a monospaced listing untranslated', () => {
    const lines = groupLines([
      piece('for block in page:', 60, 200, 140, { family: 'monospace', em: 8 }),
      piece('    emit(translate(block))', 60, 212, 160, { family: 'monospace', em: 8 }),
      piece('A paragraph that follows the listing continues in the body face.', 49, 240, 400),
    ]);
    const layout = layoutPage(lines);
    expect(layout.skipped.some((block) => block.role === 'code')).toBe(true);
    expect(layout.blocks.some((block) => block.text.includes('for block'))).toBe(false);
    expect(layout.blocks.some((block) => block.text.includes('paragraph that follows'))).toBe(true);
  });

  it('keeps a wrapped body-face pseudocode listing entirely untranslated', () => {
    const lines = groupLines([
      piece('benchUnits = modules for the benchmark;', 80, 200, 220),
      piece('for each (m : benchUnits) {', 80, 214, 180),
      piece('unitRank = the readability of m by a', 80, 228, 210),
      piece('helperRef;', 80, 242, 70),
      piece('scoreValue = mockScorer.predict(m);', 80, 256, 240),
      piece('}', 80, 270, 10),
      piece('The listing is the procedure a reader follows on each module.', 49, 310, 400),
    ]);
    const layout = layoutPage(lines);
    const code = layout.skipped.filter((block) => block.role === 'code');
    expect(code.length).toBeGreaterThan(0);
    const joined = code.map((block) => block.text).join(' ');
    expect(joined).toContain('benchUnits');
    expect(joined).toContain('helperRef;');
    expect(joined).toContain('scoreValue');
    expect(layout.blocks.some((block) => /\bhelperRef;?\b/u.test(block.text))).toBe(false);
    expect(layout.blocks.some((block) => block.text.includes('scoreValue'))).toBe(false);
    expect(layout.blocks.some((block) => block.text.includes('listing is the procedure'))).toBe(
      true,
    );
  });

  it('keeps an Input/Output pseudocode listing in its original body-face typesetting', () => {
    const lines = groupLines([
      piece('Input: a list of candidate partitions,', 64, 100, 177, { em: 8 }),
      piece('the query vector and result size', 88, 110, 135, { em: 8 }),
      piece('Output: nearest neighbors', 64, 120, 109, { em: 8 }),
      piece('Initialize the candidate list and heap;', 56, 130, 160, { em: 8 }),
      piece('6 for iter = 1 to T do', 56, 140, 78, { em: 8 }),
      piece('Pop candidates from the heap until enough remain;', 77, 150, 181, { em: 8 }),
      piece('Update the result list for this iteration;', 77, 160, 143, { em: 8 }),
      piece(
        'The client returns the entries once all candidates have been processed.',
        56,
        198,
        250,
      ),
    ]);
    const layout = layoutPage(lines, undefined, { width: 612, height: 792, index: 7 });
    const listing = layout.skipped.find((block) => block.text.startsWith('Input:'));
    expect(listing?.role).toBe('code');
    expect(listing?.text).toContain('Update the result list for this iteration');
    expect(layout.blocks.some((block) => block.text.startsWith('The client returns'))).toBe(true);
  });

  it('does not split a long pseudocode listing before its control statement', () => {
    const source = [
      'Input: the list of candidate partitions and the result size',
      'Output: the nearest neighbors found in the candidate partitions',
      ...Array<string>(10).fill(
        'Read the stored entries and keep the candidates that match the query.',
      ),
      'for each candidate remaining in the partition do',
      'Add the selected entry to the result list.',
    ];
    const lines = groupLines(
      source.map((text, i) => piece(text, i === source.length - 1 ? 76 : 56, 100 + i * 12, 320)),
    );
    const layout = layoutPage(lines, undefined, { width: 612, height: 792, index: 7 });
    expect(
      layout.skipped.filter((block) => block.role === 'code').map((block) => block.text),
    ).toEqual([source.join(' ')]);
    expect(layout.blocks).toEqual([]);
  });

  it('preserves a numbered listing whose output and control rows split into labels', () => {
    const pieces = [
      piece('Algorithm 1 Check whether the query matches', 51, 66, 245, { bold: true }),
      piece('Input:', 51, 79, 24, { bold: true }),
      piece('Q = Qbody ∪ Qstar', 78, 79, 115, { math: true }),
      piece('Output:', 51, 88, 29, { bold: true }),
      piece('true or false whether the root of a query matches the shape.', 83, 88, 218),
      piece('1: if Q ∈ Eval then', 57, 97, 88, { math: true }),
      piece('2:', 57, 106, 7),
      piece('if Q is stored then', 81, 106, 89),
      piece('3: end if', 57, 115, 32),
      piece('4: end for', 57, 124, 40),
      piece('5: return true', 57, 133, 52),
      piece('The reader continues with a description of the experimental method.', 51, 171, 300),
    ];
    const layout = layoutPage(groupLines(pieces), undefined, { width: 612, height: 792, index: 9 });
    for (const text of ['Output:', 'whether the root', '4: end for', '5: return true']) {
      expect(
        layout.blocks.some((block) => block.text.includes(text)),
        text,
      ).toBe(false);
      expect(
        layout.skipped.some((block) => block.text.includes(text)),
        text,
      ).toBe(true);
    }
    expect(layout.blocks.some((block) => block.text.includes('experimental method'))).toBe(true);
  });

  it('keeps a separated end-of-line comment beside a pseudocode row as original text', () => {
    const lines = groupLines([
      piece('Input: the candidate partitions and the requested result size', 56, 100, 220),
      piece('Output: the selected candidate entries', 56, 112, 156),
      piece('1 for iter = 1 to T do', 56, 124, 106),
      piece('Pad with random uncached subgroups;', 76, 136, 148),
      piece('⊲ dummy', 253, 136, 27),
      piece('2 return the selected entries.', 56, 148, 133),
      piece('The client uses the entries in the next stage of the search.', 56, 193, 257),
      piece('⊲ note', 253, 225, 27),
    ]);
    const layout = layoutPage(lines, undefined, { width: 612, height: 792, index: 7 });
    expect(
      layout.skipped.some((block) => block.role === 'code' && block.text.includes('⊲ dummy')),
    ).toBe(true);
    expect(layout.blocks.some((block) => block.text.includes('⊲ dummy'))).toBe(false);
    expect(layout.blocks.some((block) => block.text.includes('⊲ note'))).toBe(true);
    expect(
      layout.blocks.some((block) => block.role === 'prose' && block.text.startsWith('The client')),
    ).toBe(true);
  });

  it.each(['gap', 'caption'] as const)(
    'preserves the whole listing across a %s boundary',
    (kind) => {
      const source = [
        'Input: the candidate partitions and the requested result size',
        'Output: the selected candidate entries',
        ...Array<string>(9).fill(
          'Read the stored entries and keep candidates relevant to the query.',
        ),
        'for iter = 1 to T do',
        'Add the selected entry to the result list.',
        'end for',
      ];
      const body = source.map((text, index) =>
        piece(text, 56, 112 + index * 12 + (kind === 'gap' && index >= 11 ? 14 : 0), 300),
      );
      const title = 'Algorithm 2: Search for candidates';
      const following = 'The client then uses these entries in the next stage of the search.';
      const lines = groupLines([
        ...(kind === 'caption' ? [piece(title, 56, 100, 300)] : []),
        ...body,
        piece(following, 56, 342, 300),
      ]);
      const layout = layoutPage(lines, undefined, { width: 612, height: 792, index: 7 });
      expect(
        layout.skipped.filter((block) => block.role === 'code').map((block) => block.text),
      ).toEqual([source.join(' ')]);
      expect(
        layout.blocks.filter((block) => block.role === 'prose').map((block) => block.text),
      ).toEqual([following]);
      if (kind === 'caption')
        expect(layout.blocks.some((block) => block.text === title)).toBe(true);
    },
  );

  it.each(['⊲', '▷', '⊳', '//', '/*'])(
    'recognises numbered pseudocode headers and a %s comment',
    (mark) => {
      const source = [
        '/* Initialization stage */',
        '1: Require: the current candidate partitions',
        '2 Ensure: the selected entries for each query',
        `3: for each candidate in the partition do ${mark} outer loop`,
        'Keep the candidate that matches the query',
      ];
      const lines = groupLines(source.map((text, i) => piece(text, 56, 100 + i * 12, 220)));
      const layout = layoutPage(lines, undefined, { width: 612, height: 792, index: 7 });
      expect(
        layout.skipped.some((block) => block.role === 'code' && block.text === source.join(' ')),
      ).toBe(true);
      expect(layout.blocks).toEqual([]);
    },
  );

  it('keeps input and output descriptions without a control statement as prose', () => {
    const source = [
      'Input: The list contains the candidate partitions and the result size.',
      'Output: The report includes a count for each candidate partition.',
      'The client reads the report after the search completes.',
    ];
    const lines = groupLines(source.map((text, i) => piece(text, 56, 100 + i * 12, 290)));
    const layout = layoutPage(lines, undefined, { width: 612, height: 792, index: 7 });
    expect(layout.skipped.some((block) => block.role === 'code')).toBe(false);
    expect(layout.blocks).toHaveLength(1);
    expect(layout.blocks[0]).toMatchObject({ role: 'prose', text: source.join(' ') });
  });

  it('keeps a wrapped English condition in an input/output description as prose', () => {
    const source = [
      'Input: the text to translate',
      'Output: the translated text',
      'If the selected target language is not installed, then',
      'the extension shows the original text.',
    ];
    const lines = groupLines(
      source.map((text, i) => piece(text, 56, 100 + i * 12, text.length * 4.5)),
    );
    const layout = layoutPage(lines, undefined, { width: 612, height: 792, index: 7 });
    expect(layout.skipped.some((block) => block.role === 'code')).toBe(false);
    expect(layout.blocks).toHaveLength(1);
    expect(layout.blocks[0]).toMatchObject({ role: 'prose', text: source.join(' ') });
  });

  it('leaves a page number at the foot of the page untranslated', () => {
    const lines = groupLines([
      piece('A reader who wants an article in Japanese has three choices today.', 49, 100, 400),
      piece('12', 300, 780, 12),
    ]);
    const layout = layoutPage(lines, { images: [] }, { height: 800 });
    expect(layout.skipped.some((block) => block.role === 'furniture' && block.text === '12')).toBe(
      true,
    );
    expect(layout.blocks.some((block) => block.text === '12')).toBe(false);
  });

  it('treats a page with no upright text as image-only', () => {
    expect(isImageOnlyPage([], { images: [] }, 595, 842)).toBe(true);
    const stamp = piece('ID:demo-stamp-2024', 32, 232, 20, { em: 20, orientation: 90 });
    stamp.box = { x: 32, y: 212, width: 20, height: 245 };
    expect(isImageOnlyPage(groupLines([stamp]), { images: [] }, 595, 842)).toBe(true);
  });

  it('treats a full-page image with only a watermark as image-only', () => {
    const lines = groupLines([piece('DRAFT', 40, 40, 40, { em: 8 })]);
    expect(
      isImageOnlyPage(lines, { images: [{ x: 0, y: 0, width: 595, height: 842 }] }, 595, 842),
    ).toBe(true);
  });
});

describe('first-page identity and captions', () => {
  it('leaves names, affiliations, and emails untranslated, and keeps the title', () => {
    const lines = groupLines([
      piece('Fitting Translated Text Into a Page Layout', 40, 48, 500, { em: 16, bold: true }),
      piece('Alex Example, Blair Sample, and Casey Demo', 40, 72, 400, { em: 10 }),
      piece('Demo University, Institute of Computing', 40, 86, 360, { em: 9 }),
      piece('casey.demo@example.org', 40, 100, 180, { em: 8 }),
      piece('Abstract', 40, 140, 80, { em: 11, bold: true }),
      piece('A reader who wants an article in Japanese has three choices today.', 40, 160, 500),
    ]);
    const layout = layoutPage(lines, { images: [] }, { height: 800, width: 600, index: 0 });
    expect(layout.blocks.some((block) => block.text.startsWith('Fitting Translated'))).toBe(true);
    expect(layout.blocks.some((block) => block.text.includes('Alex Example'))).toBe(false);
    expect(layout.blocks.some((block) => block.text.includes('Demo University'))).toBe(false);
    expect(layout.blocks.some((block) => block.text.includes('@example.org'))).toBe(false);
    expect(layout.skipped.some((block) => block.role === 'identity')).toBe(true);
    expect(layout.blocks.some((block) => block.text.includes('three choices'))).toBe(true);
    expect(
      layout.blocks.some((block) => block.text === 'Abstract' && block.role === 'heading'),
    ).toBe(true);
  });

  it('translates ABSTRACT and leaves Author, Affiliation, and Email untranslated', () => {
    const lines = groupLines([
      piece('Fitting Translated Text Into a Page Layout', 40, 48, 500, { em: 16, bold: true }),
      piece('Author', 40, 68, 50, { em: 10 }),
      piece('Alex Example', 40, 82, 90, { em: 10 }),
      piece('Affiliation', 40, 100, 70, { em: 9 }),
      piece('Demo University', 40, 114, 110, { em: 9 }),
      piece('Email', 40, 132, 40, { em: 8 }),
      piece('casey.demo@example.org', 40, 146, 180, { em: 8 }),
      piece('ABSTRACT', 40, 180, 80, { em: 10 }),
      piece('A reader who wants an article in Japanese has three choices today.', 40, 210, 500),
    ]);
    const layout = layoutPage(lines, { images: [] }, { height: 800, width: 600, index: 0 });
    const abstract = layout.blocks.find((block) => block.text === 'ABSTRACT');
    expect(abstract?.role).toBe('heading');
    expect(
      layout.skipped.some((block) => block.text === 'Author' && block.role === 'identity'),
    ).toBe(true);
    expect(
      layout.skipped.some((block) => block.text === 'Affiliation' && block.role === 'identity'),
    ).toBe(true);
    expect(
      layout.skipped.some((block) => block.text === 'Email' && block.role === 'identity'),
    ).toBe(true);
    expect(layout.blocks.some((block) => block.text === 'Author')).toBe(false);
  });

  it('treats a marked author line on a front-matter page as identity', () => {
    const lines = groupLines([
      piece('Nonmember, and Kenichi', 40, 100, 150, { em: 10, bold: true }),
    ]);
    const layout = layoutPage(lines, { images: [] }, { height: 800, width: 600, index: 1 });
    expect(layout.blocks.some((block) => block.text.includes('Kenichi'))).toBe(false);
    expect(
      layout.skipped.some((block) => block.role === 'identity' && block.text.includes('Kenichi')),
    ).toBe(true);
  });

  it('keeps a title on a later page translatable even when it looks like names', () => {
    const lines = groupLines([
      piece('Alex Example and Blair Sample', 40, 80, 300, { em: 10 }),
      piece('A following paragraph continues the body of this later page.', 40, 120, 400),
    ]);
    const layout = layoutPage(lines, { images: [] }, { height: 800, width: 600, index: 2 });
    expect(layout.skipped.some((block) => block.role === 'identity')).toBe(false);
  });

  it('keeps a figure caption apart from the table header under it', () => {
    const lines = groupLines([
      piece('Figure 1: Comparison of translation backends on a long document.', 40, 200, 420),
      piece('Backend', 40, 230, 70, { em: 8, bold: true }),
      piece('GPU', 140, 230, 40, { em: 8, bold: true }),
      piece('CPU', 210, 230, 40, { em: 8, bold: true }),
      piece('wllama', 40, 244, 50, { em: 8 }),
      piece('32', 140, 244, 24, { em: 8 }),
      piece('2', 210, 244, 16, { em: 8 }),
    ]);
    const layout = layoutPage(lines, { images: [] }, { height: 800, width: 600 });
    const caption = layout.blocks.find((block) => block.role === 'caption');
    expect(caption?.text.startsWith('Figure 1:')).toBe(true);
    expect(caption?.text.includes('Backend')).toBe(false);
    expect(
      layout.blocks.some((block) => block.role !== 'caption' && /\bBackend\b/u.test(block.text)),
    ).toBe(true);
  });
});
