import { describe, expect, it } from 'vitest';
import type { Engine, TranslationChunk } from '@sakutto/core';
import { collectTranslation, createTranslator, translateText } from '@sakutto/core';

function fakeEngine(chunks: TranslationChunk[]): Engine {
  return {
    async *translate() {
      yield* chunks;
    },
  };
}

describe('public core facade', () => {
  it('requires only tgt and applies polite priority-zero defaults', async () => {
    let seen: unknown;
    const engine: Engine = {
      async *translate(_segments, options) {
        seen = options;
        yield { id: 'text', final: 'こんにちは' };
      },
    };
    await expect(translateText(engine, 'hello', { tgt: 'ja' })).resolves.toBe('こんにちは');
    expect(seen).toMatchObject({ tgt: 'ja', form: 'polite', priority: 0 });
  });

  it('handles restart chunks by discarding earlier partial output', async () => {
    const engine = fakeEngine([
      { id: 'a', textDelta: 'wrong' },
      { id: 'a', textDelta: '', restart: true },
      { id: 'a', textDelta: 'right' },
      { id: 'a', final: 'right' },
    ]);
    await expect(
      collectTranslation(engine, [{ id: 'a', text: 'hello' }], { tgt: 'ja' }),
    ).resolves.toEqual(new Map([['a', 'right']]));
  });

  it('rejects error chunks instead of returning source text as a translation', async () => {
    const engine = fakeEngine([{ id: 'a', final: 'hello', error: true }]);
    await expect(
      collectTranslation(engine, [{ id: 'a', text: 'hello' }], { tgt: 'ja' }),
    ).rejects.toThrow('Translation failed');
  });

  it('creates a small reusable translator facade', async () => {
    const engine = fakeEngine([{ id: 'text', final: 'done' }]);
    const translator = createTranslator(engine, { tgt: 'en' });
    await expect(translator.translateText('hello')).resolves.toBe('done');
  });
});
