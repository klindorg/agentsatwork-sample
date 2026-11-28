import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editNote } from '../../../../src/notes/features/edit/edit.ts';
import { NoteStore } from '../../../../src/notes/store.ts';
import { startAppWith } from '../../../support.ts';

describe('changing a note', () => {
  const store = new NoteStore();
  const call = startAppWith([editNote(store)]);

  it('answers 200 with the note, its id kept and its new text trimmed', async () => {
    const note = store.add('Buy milk');
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: '  Buy oat milk  ' }), { status: 200, json: { id: note.id, text: 'Buy oat milk' } });
  });

  it('keeps the new text', async () => {
    const note = store.add('Call the bank');
    await call('PATCH', `/notes/${note.id}`, { text: 'Call the bank at nine' });
    assert.deepEqual(store.get(note.id), { id: note.id, text: 'Call the bank at nine' });
  });

  it('keeps the note in its place among the others', async () => {
    store.removeAll();
    const first = store.add('One');
    const second = store.add('Two');
    const third = store.add('Three');
    assert.equal((await call('PATCH', `/notes/${second.id}`, { text: 'Second' })).status, 200);
    assert.deepEqual(store.all(), [first, { id: second.id, text: 'Second' }, third]);
  });

  it('ignores other fields in the body', async () => {
    const note = store.add('Water the plants');
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: 'Water the roses', id: note.id + 100 }), { status: 200, json: { id: note.id, text: 'Water the roses' } });
  });

  it('accepts text of exactly 500 characters, counted after trimming', async () => {
    const note = store.add('Short');
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: 'a'.repeat(500) }), { status: 200, json: { id: note.id, text: 'a'.repeat(500) } });
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: `   ${'b'.repeat(500)}   ` }), { status: 200, json: { id: note.id, text: 'b'.repeat(500) } });
  });

  it('refuses no text, or text that is not text, and leaves the note as it was', async () => {
    const note = store.add('Keep me');
    for (const body of [{ text: '   ' }, { text: '' }, { text: 7 }, {}]) {
      assert.deepEqual(await call('PATCH', `/notes/${note.id}`, body), { status: 400, json: { error: 'text must be text' } });
    }
    assert.deepEqual(store.get(note.id), note);
  });

  it('refuses text longer than 500 characters, even with spaces to trim, and leaves the note as it was', async () => {
    const note = store.add('Keep me too');
    for (const text of ['a'.repeat(501), ` ${'a'.repeat(501)} `]) {
      assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text }), { status: 400, json: { error: 'text must be at most 500 characters' } });
    }
    assert.deepEqual(store.get(note.id), note);
  });

  it('refuses a body that is not a JSON object', async () => {
    const note = store.add('Still here');
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, 'hello'), { status: 400, json: { error: 'the body must be JSON' } });
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, [1]), { status: 400, json: { error: 'the body must be a JSON object' } });
    assert.deepEqual(store.get(note.id), note);
  });

  it('answers 404 when there is no such note', async () => {
    const before = store.all();
    assert.deepEqual(await call('PATCH', '/notes/999', { text: 'Nothing' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(store.all(), before);
  });

  it('answers 404 when the note was removed', async () => {
    const note = store.add('Gone');
    store.remove(note.id);
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: 'Back' }), { status: 404, json: { error: 'not found' } });
    assert.equal(store.get(note.id), undefined);
  });

  it('answers 404 for a missing note even when the text is bad', async () => {
    assert.deepEqual(await call('PATCH', '/notes/999', { text: '' }), { status: 404, json: { error: 'not found' } });
  });

  it('answers 404 for an id that is not a whole number above zero', async () => {
    const before = store.all();
    for (const id of ['abc', '0', '-1', '1.5']) {
      assert.deepEqual(await call('PATCH', `/notes/${id}`, { text: 'x' }), { status: 404, json: { error: 'not found' } });
    }
    assert.deepEqual(store.all(), before);
  });

  it('leaves other methods and paths to other features', async () => {
    const note = store.add('Stay');
    assert.deepEqual(await call('PATCH', '/notes', { text: 'x' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('PATCH', `/notes/${note.id}/extra`, { text: 'x' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('POST', `/notes/${note.id}`, { text: 'x' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(store.get(note.id), note);
  });
});

describe('changing a note that is removed while the body is being read', () => {
  /** A store where the note goes away between the check and the change, as when DELETE /notes/:id lands while the PATCH body is still arriving. */
  class RacingStore extends NoteStore {
    override changeText(id: number, text: string) {
      this.remove(id);
      return super.changeText(id, text);
    }
  }
  const store = new RacingStore();
  const call = startAppWith([editNote(store)]);

  it('answers 404, not 200 with no note', async () => {
    const note = store.add('Going');
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: 'Gone' }), { status: 404, json: { error: 'not found' } });
    assert.equal(store.get(note.id), undefined);
  });
});
