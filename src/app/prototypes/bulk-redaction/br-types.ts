import type { RuleSet } from './bulk-redaction.data';

/** A page asks the host to start detection (the host may first ask what to do with existing marks). */
export interface StartRequest {
  nodes: string[];
  rules: RuleSet;
  templateId: string | null;
  autoDetect: boolean;
  /** Another auto-detect rule already watches these folders: true = switch it off for them, false = keep both. */
  replaceSync?: boolean;
  done: () => void;
}
/** A page asks the host to open the full-screen viewer on a batch of files. */
/** `review` = the Review Files flow (several files selected + Review, or Review results in the tray). */
export interface ViewRequest { ids: string[]; index: number; review?: boolean }

/**
 * Menus rebuilt on every change-detection pass hand the DS droplist brand-new item objects, which
 * makes it re-create its buttons under the pointer and swallows clicks. Cache by a cheap key.
 */
export class Memo<T> {
  private cache = new Map<string, T>();
  get(key: string, make: () => T): T {
    let v = this.cache.get(key);
    if (v === undefined) {
      if (this.cache.size > 200) this.cache.clear();
      v = make();
      this.cache.set(key, v);
    }
    return v;
  }
}
