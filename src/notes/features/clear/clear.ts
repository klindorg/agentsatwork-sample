import { send, type Handler } from '../../../http.ts';
import type { NoteStore } from '../../store.ts';

/** DELETE /notes: removes every note and answers 204, whether there were any or not. */
export function clearNotes(store: NoteStore): Handler {
  return async ({ method, parts, response }) => {
    if (method !== 'DELETE' || parts.length !== 1 || parts[0] !== 'notes') return false;
    store.removeAll();
    send(response, 204);
    return true;
  };
}
