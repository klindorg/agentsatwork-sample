import type { Handler } from '../http.ts';
import { addNote } from './features/add/add.ts';
import { clearNotes } from './features/clear/clear.ts';
import { countNotes } from './features/count/count.ts';
import { deleteNote } from './features/delete/delete.ts';
import { editNote } from './features/edit/edit.ts';
import { listNotes } from './features/list/list.ts';
import { readNote } from './features/read/read.ts';
import { NoteStore } from './store.ts';

/**
 * The notes module: its features, asked in turn. A new feature is one more line here.
 * `countNotes` comes before `readNote`, which would otherwise take `GET /notes/count` for a note's id.
 */
export function notes(store: NoteStore = new NoteStore()): Handler {
  const features: Handler[] = [addNote(store), listNotes(store), countNotes(store), readNote(store), deleteNote(store), editNote(store), clearNotes(store)];
  return async (route) => {
    for (const feature of features) if (await feature(route)) return true;
    return false;
  };
}
