import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readNote } from '../../../../src/notes/features/read/read.ts';
import { NoteStore } from '../../../../src/notes/store.ts';
import { startAppWith } from '../../../support.ts';

describe('reading one note', () => {
  const store = new NoteStore();
  const call = startAppWith([readNote(store)]);

  it('answers 200 with the note, its id and its text', async () => {
    const note = store.add('Buy milk');
    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 200, json: { id: note.id, text: 'Buy milk' } });
  });

  it('answers the note asked for, among several', async () => {
    store.add('One');
    const second = store.add('Two');
    store.add('Three');
    assert.deepEqual(await call('GET', `/notes/${second.id}`), { status: 200, json: { id: second.id, text: 'Two' } });
  });

  it('answers the note\'s text as it is now, after it was changed', async () => {
    const note = store.add('Call the bank');
    store.changeText(note.id, 'Call the bank at nine');
    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 200, json: { id: note.id, text: 'Call the bank at nine' } });
  });

  it('leaves the notes as they were', async () => {
    const note = store.add('Water the plants');
    const before = store.all();
    assert.equal((await call('GET', `/notes/${note.id}`)).status, 200);
    assert.deepEqual(store.all(), before);
  });

  it('answers 404 when there is no such note', async () => {
    assert.deepEqual(await call('GET', '/notes/999'), { status: 404, json: { error: 'not found' } });
  });

  it('answers 404 when the note was removed', async () => {
    const note = store.add('Gone');
    store.remove(note.id);
    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 404, json: { error: 'not found' } });
  });

  it('answers 404 when every note was removed', async () => {
    const note = store.add('Gone too');
    store.removeAll();
    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 404, json: { error: 'not found' } });
  });

  it('answers 404 for an id that is not a whole number above zero', async () => {
    for (const id of ['abc', '0', '-1', '1.5']) {
      assert.deepEqual(await call('GET', `/notes/${id}`), { status: 404, json: { error: 'not found' } });
    }
  });

  it('leaves other methods and paths to other features', async () => {
    const note = store.add('Stay');
    assert.deepEqual(await call('GET', '/notes'), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('GET', `/notes/${note.id}/extra`), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('DELETE', `/notes/${note.id}`), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: 'x' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(store.get(note.id), note);
  });
});
