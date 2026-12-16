// Preact + htm (vendored, no build step) plus a small useId helper.
export * from '../vendor/preact-htm.js';
import { useRef } from '../vendor/preact-htm.js';

let next = 0;
export function useId() {
  const ref = useRef(null);
  if (ref.current == null) ref.current = 'u' + (next++).toString(36);
  return ref.current;
}
