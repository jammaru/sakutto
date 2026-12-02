import { EngineError } from './engine/errors';
import type {
  Engine,
  Formality,
  GlossaryEntry,
  TranslateOptions,
  TranslateSegment,
  TranslationChunk,
} from './engine/types';

/** User-facing translation options. Only `tgt` is required. */
export interface SakuttoTranslateOptions {
  src?: string | undefined;
  tgt: string;
  form?: Formality | undefined;
  glossary?: readonly GlossaryEntry[] | undefined;
  context?: string | undefined;
  priority?: number | undefined;
  signal?: AbortSignal | undefined;
  eager?: boolean | undefined;
  preempt?: boolean | undefined;
  bypassCache?: boolean | undefined;
}

function engineOptions(options: SakuttoTranslateOptions): TranslateOptions {
  return {
    src: options.src,
    tgt: options.tgt,
    form: options.form ?? 'polite',
    glossary: options.glossary,
    context: options.context,
    priority: options.priority ?? 0,
    signal: options.signal ?? new AbortController().signal,
    eager: options.eager,
    preempt: options.preempt,
    bypassCache: options.bypassCache,
  };
}

/** Stream chunks with Sakutto's defaults applied. */
export function translateSegments(
  engine: Engine,
  segments: readonly TranslateSegment[],
  options: SakuttoTranslateOptions,
): AsyncIterable<TranslationChunk> {
  return engine.translate(segments, engineOptions(options));
}

/**
 * Collect a streamed translation. A `restart` chunk discards the earlier partial text;
 * an error chunk rejects instead of silently returning source text.
 */
export async function collectTranslation(
  engine: Engine,
  segments: readonly TranslateSegment[],
  options: SakuttoTranslateOptions,
): Promise<Map<string, string>> {
  const output = new Map<string, string>();
  const unfinished = new Set(segments.map((segment) => segment.id));

  for await (const chunk of translateSegments(engine, segments, options)) {
    if (chunk.error === true) {
      throw new EngineError('unknown', `Translation failed for segment ${chunk.id}.`, {
        retryable: true,
      });
    }
    if (chunk.restart === true) output.set(chunk.id, '');
    if (typeof chunk.textDelta === 'string') {
      output.set(chunk.id, (output.get(chunk.id) ?? '') + chunk.textDelta);
    } else if (typeof chunk.final === 'string') {
      output.set(chunk.id, chunk.final);
      unfinished.delete(chunk.id);
    }
  }

  if (unfinished.size > 0) {
    throw new EngineError(
      'unknown',
      `Translation ended before ${unfinished.size} segment(s) finished.`,
      {
        retryable: true,
      },
    );
  }
  return output;
}

/** Translate one string and return its final text. */
export async function translateText(
  engine: Engine,
  text: string,
  options: SakuttoTranslateOptions,
): Promise<string> {
  const result = await collectTranslation(engine, [{ id: 'text', text }], options);
  return result.get('text') ?? '';
}

export type SakuttoTranslatorCallOptions = Partial<SakuttoTranslateOptions>;

export interface SakuttoTranslator {
  translateText(text: string, options?: SakuttoTranslatorCallOptions): Promise<string>;
  translateSegments(
    segments: readonly TranslateSegment[],
    options?: SakuttoTranslatorCallOptions,
  ): AsyncIterable<TranslationChunk>;
  collectTranslation(
    segments: readonly TranslateSegment[],
    options?: SakuttoTranslatorCallOptions,
  ): Promise<Map<string, string>>;
}

/** Small stable facade for apps that do not need scheduler/engine internals. */
export function createTranslator(
  engine: Engine,
  defaults: Partial<Omit<SakuttoTranslateOptions, 'tgt'>> & Pick<SakuttoTranslateOptions, 'tgt'>,
): SakuttoTranslator {
  const withDefaults = (options: SakuttoTranslatorCallOptions = {}): SakuttoTranslateOptions =>
    ({ ...defaults, ...options }) as SakuttoTranslateOptions;
  return {
    translateText: (text, options) => translateText(engine, text, withDefaults(options)),
    translateSegments: (segments, options) =>
      translateSegments(engine, segments, withDefaults(options)),
    collectTranslation: (segments, options) =>
      collectTranslation(engine, segments, withDefaults(options)),
  };
}
