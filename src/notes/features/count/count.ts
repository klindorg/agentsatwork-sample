import { send, type Handler } from '../../../http.ts';
import type { NoteStore } from '../../store.ts';

/** GET /notes/count: how many notes there are, without the notes. */
export function countNotes(store: NoteStore): Handler {
  return async ({ method, parts, response }) => {
    if (method !== 'GET' || parts.length !== 2 || parts[0] !== 'notes' || parts[1] !== 'count') return false;
    send(response, 200, { count: store.count() });
    return true;
  };
}
