import { loadWllamaRuntime, type RuntimeFactory } from '@sakutto/runtime-wllama/runtime';
import { createWllama } from '../wllama';

export * from '@sakutto/runtime-wllama/runtime';

export const createWllamaRuntime: RuntimeFactory = (file, selection) =>
  loadWllamaRuntime(file, selection, createWllama);
