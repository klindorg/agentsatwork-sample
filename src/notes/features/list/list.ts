import { send, type Handler } from '../../../http.ts';
import type { NoteStore } from '../../store.ts';

/**
 * GET /notes: every note, in the order they were added.
 * With ?q=... only those whose text contains it, ignoring case; an empty `q` is the same as none.
 */
export function listNotes(store: NoteStore): Handler {
  return async ({ method, parts, query, response }) => {
    if (method !== 'GET' || parts.length !== 1 || parts[0] !== 'notes') return false;
    const search = query.get('q');
    send(response, 200, { notes: search ? store.matching(search) : store.all() });
    return true;
  };
}
