import { readFileSync } from 'fs';
import { join } from 'path';

/** protocol/test-vectors (the copy every VoiceMint mobile SDK repository carries). */
export const VECTORS_DIR = join(__dirname, '..', 'protocol', 'test-vectors');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function load(name: string): any {
  return JSON.parse(readFileSync(join(VECTORS_DIR, name), 'utf8'));
}
