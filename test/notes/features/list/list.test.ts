import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { listNotes } from '../../../../src/notes/features/list/list.ts';
import { NoteStore } from '../../../../src/notes/store.ts';
import { startAppWith } from '../../../support.ts';

describe('listing the notes', () => {
  const store = new NoteStore();
  const call = startAppWith([listNotes(store)]);

  it('answers an empty list when there are none', async () => {
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [] } });
  });

  it('lists every note, with its id and text, in the order they were added', async () => {
    const first = store.add('Buy milk');
    const second = store.add('Call the bank');
    const third = store.add('Water the plants');
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [first, second, third] } });
  });

  it('leaves out a note that was removed, keeping the others in order', async () => {
    const [first, second, third] = store.all();
    store.remove(second!.id);
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [first, third] } });
  });

  it('leaves other methods and paths to other features', async () => {
    assert.deepEqual(await call('POST', '/notes', { text: 'x' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('DELETE', '/notes'), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('GET', '/notes/1'), { status: 404, json: { error: 'not found' } });
  });
});

describe('searching the notes', () => {
  const store = new NoteStore();
  const buy = store.add('Buy milk');
  const bank = store.add('Call the bank');
  const cow = store.add('Milk the cow');
  const plants = store.add('Water the plants');
  const call = startAppWith([listNotes(store)]);

  it('lists only the notes whose text contains the word, in the order they were added', async () => {
    assert.deepEqual(await call('GET', '/notes?q=milk'), { status: 200, json: { notes: [buy, cow] } });
  });

  it('ignores the case of the word', async () => {
    assert.deepEqual(await call('GET', '/notes?q=MILK'), { status: 200, json: { notes: [buy, cow] } });
  });

  it('finds a word by part of it', async () => {
    assert.deepEqual(await call('GET', '/notes?q=mil'), { status: 200, json: { notes: [buy, cow] } });
  });

  it('answers an empty list when no note contains the word', async () => {
    assert.deepEqual(await call('GET', '/notes?q=zebra'), { status: 200, json: { notes: [] } });
  });

  it('lists every note without a search word', async () => {
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [buy, bank, cow, plants] } });
  });

  it('treats an empty search word as no search', async () => {
    assert.deepEqual(await call('GET', '/notes?q='), { status: 200, json: { notes: [buy, bank, cow, plants] } });
  });

  it('leaves the notes as they were', async () => {
    await call('GET', '/notes?q=milk');
    assert.deepEqual(store.all(), [buy, bank, cow, plants]);
  });
});
