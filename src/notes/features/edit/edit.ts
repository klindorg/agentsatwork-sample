import { body, send, type Handler } from '../../../http.ts';
import { checkedText, type NoteStore } from '../../store.ts';

/** PATCH /notes/:id, body {"text": "..."}: changes the note's text and answers 200 with it, or 404 when there is no such note. */
export function editNote(store: NoteStore): Handler {
  return async ({ method, parts, request, response }) => {
    if (method !== 'PATCH' || parts.length !== 2 || parts[0] !== 'notes') return false;
    const id = Number(parts[1]);
    if (!Number.isInteger(id) || id < 1 || store.get(id) === undefined) {
      send(response, 404, { error: 'not found' });
      return true;
    }
    const text = checkedText((await body(request)).text);
    // The note may have been removed while the body was being read.
    const note = store.changeText(id, text);
    if (note === undefined) send(response, 404, { error: 'not found' });
    else send(response, 200, note);
    return true;
  };
}
