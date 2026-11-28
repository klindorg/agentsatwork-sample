import { send, type Handler } from '../../../http.ts';
import type { NoteStore } from '../../store.ts';

/** GET /notes/:id: answers 200 with the note, or 404 when there is no such note. */
export function readNote(store: NoteStore): Handler {
  return async ({ method, parts, response }) => {
    if (method !== 'GET' || parts.length !== 2 || parts[0] !== 'notes') return false;
    const id = Number(parts[1]);
    const note = Number.isInteger(id) && id >= 1 ? store.get(id) : undefined;
    if (note === undefined) send(response, 404, { error: 'not found' });
    else send(response, 200, note);
    return true;
  };
}
