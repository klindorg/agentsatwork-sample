import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { countNotes } from '../../../../src/notes/features/count/count.ts';
import { NoteStore } from '../../../../src/notes/store.ts';
import { startAppWith } from '../../../support.ts';

describe('counting the notes', () => {
  const store = new NoteStore();
  const call = startAppWith([countNotes(store)]);

  it('answers a count of 0 when there are none', async () => {
    store.removeAll();
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 0 } });
  });

  it('answers how many notes are stored, and nothing else', async () => {
    store.removeAll();
    store.add('Buy milk');
    store.add('Call the bank');
    store.add('Water the plants');
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 3 } });
  });

  it('counts one more after a note is added', async () => {
    store.removeAll();
    store.add('One');
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 1 } });
    store.add('Two');
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 2 } });
  });

  it('counts one fewer after a note is removed', async () => {
    store.removeAll();
    const first = store.add('One');
    store.add('Two');
    store.remove(first.id);
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 1 } });
  });

  it('leaves the notes as they were', async () => {
    store.removeAll();
    store.add('Stay');
    const before = store.all();
    assert.equal((await call('GET', '/notes/count')).status, 200);
    assert.deepEqual(store.all(), before);
  });

  it('leaves other methods and paths to other features', async () => {
    store.removeAll();
    const note = store.add('Stay');
    assert.deepEqual(await call('POST', '/notes/count', { text: 'x' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('DELETE', '/notes/count'), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('PATCH', '/notes/count', { text: 'x' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('GET', '/notes'), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('GET', '/notes/count/extra'), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(store.all(), [note]);
  });
});
