import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { clearNotes } from '../../../../src/notes/features/clear/clear.ts';
import { NoteStore } from '../../../../src/notes/store.ts';
import { startAppWith } from '../../../support.ts';

describe('removing every note', () => {
  const store = new NoteStore();
  const call = startAppWith([clearNotes(store)]);

  it('removes every note and answers 204 with no body', async () => {
    store.add('Buy milk');
    store.add('Call the bank');
    store.add('Water the plants');
    assert.deepEqual(await call('DELETE', '/notes'), { status: 204, json: undefined });
    assert.deepEqual(store.all(), []);
  });

  it('answers 204 with no body when there are no notes', async () => {
    store.removeAll();
    assert.deepEqual(await call('DELETE', '/notes'), { status: 204, json: undefined });
    assert.deepEqual(store.all(), []);
  });

  it('keeps a note added afterwards, with a new id', async () => {
    const removed = store.add('Gone soon');
    assert.equal((await call('DELETE', '/notes')).status, 204);
    const added = store.add('Kept');
    assert.deepEqual(store.all(), [added]);
    assert.ok(added.id > removed.id);
  });

  it('leaves other methods and paths to other features', async () => {
    const note = store.add('Stay');
    assert.deepEqual(await call('GET', '/notes'), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('POST', '/notes', { text: 'x' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('DELETE', `/notes/${note.id}`), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(store.all().at(-1), note);
  });
});
