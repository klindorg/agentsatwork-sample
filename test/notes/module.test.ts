import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addNote } from '../../src/notes/features/add/add.ts';
import { deleteNote } from '../../src/notes/features/delete/delete.ts';
import { editNote } from '../../src/notes/features/edit/edit.ts';
import { listNotes } from '../../src/notes/features/list/list.ts';
import { readNote } from '../../src/notes/features/read/read.ts';
import { NoteStore } from '../../src/notes/store.ts';
import { startApp, startAppWith } from '../support.ts';

describe('the notes module, as the server serves it', () => {
  const call = startApp();

  it('adds a note, lists it, and deletes it', async () => {
    const added = await call('POST', '/notes', { text: '  Buy milk  ' });
    assert.equal(added.status, 201);
    const id = added.json!.id as number;
    assert.deepEqual(added.json, { id, text: 'Buy milk' });

    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [{ id, text: 'Buy milk' }] } });
    assert.deepEqual(await call('DELETE', `/notes/${id}`), { status: 204, json: undefined });
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [] } });
    assert.deepEqual(await call('DELETE', `/notes/${id}`), { status: 404, json: { error: 'not found' } });
  });

  it('refuses a bad note with 400 and does not list it', async () => {
    const before = await call('GET', '/notes');
    assert.equal(before.status, 200);
    assert.deepEqual(await call('POST', '/notes', { text: '   ' }), { status: 400, json: { error: 'text must be text' } });
    assert.deepEqual(await call('POST', '/notes', { text: 'a'.repeat(501) }), { status: 400, json: { error: 'text must be at most 500 characters' } });
    assert.deepEqual(await call('GET', '/notes'), before);
  });

  it('keeps notes and tasks apart', async () => {
    const task = (await call('POST', '/tasks', { title: 'A task' })).json!;
    const note = (await call('POST', '/notes', { text: 'A note' })).json!;

    assert.deepEqual((await call('GET', '/tasks')).json, { tasks: [task] });
    assert.deepEqual((await call('GET', '/notes')).json, { notes: [note] });

    assert.equal((await call('DELETE', `/notes/${note.id}`)).status, 204);
    assert.deepEqual(await call('GET', `/tasks/${task.id}`), { status: 200, json: task });

    await call('DELETE', `/tasks/${task.id}`);
  });

  it('removes every note at once, and lists none after', async () => {
    await call('POST', '/notes', { text: 'Buy milk' });
    await call('POST', '/notes', { text: 'Call the bank' });
    assert.deepEqual(await call('DELETE', '/notes'), { status: 204, json: undefined });
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [] } });
  });

  it('answers 204 when asked to remove every note and there are none', async () => {
    assert.equal((await call('DELETE', '/notes')).status, 204);
    assert.deepEqual(await call('DELETE', '/notes'), { status: 204, json: undefined });
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [] } });
  });

  it('stores a note added after every note was removed, as usual', async () => {
    await call('POST', '/notes', { text: 'Gone soon' });
    assert.equal((await call('DELETE', '/notes')).status, 204);

    const added = await call('POST', '/notes', { text: '  Kept  ' });
    assert.equal(added.status, 201);
    const id = added.json!.id as number;
    assert.deepEqual(added.json, { id, text: 'Kept' });
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [{ id, text: 'Kept' }] } });

    assert.equal((await call('DELETE', '/notes')).status, 204);
  });

  it('still deletes one note by its id next to removing every note', async () => {
    const first = (await call('POST', '/notes', { text: 'One' })).json!;
    const second = (await call('POST', '/notes', { text: 'Two' })).json!;

    assert.deepEqual(await call('DELETE', `/notes/${first.id}`), { status: 204, json: undefined });
    assert.deepEqual((await call('GET', '/notes')).json, { notes: [second] });
    assert.deepEqual(await call('DELETE', `/notes/${first.id}`), { status: 404, json: { error: 'not found' } });

    assert.equal((await call('DELETE', `/notes/${second.id}`)).status, 204);
  });

  it('leaves the tasks alone when it removes every note', async () => {
    const task = (await call('POST', '/tasks', { title: 'Keep me' })).json!;
    await call('POST', '/notes', { text: 'A note' });

    assert.equal((await call('DELETE', '/notes')).status, 204);
    assert.deepEqual(await call('GET', `/tasks/${task.id}`), { status: 200, json: task });

    await call('DELETE', `/tasks/${task.id}`);
  });

  it('changes a note\'s text, keeping its id and its place in the list', async () => {
    const first = (await call('POST', '/notes', { text: 'One' })).json!;
    const second = (await call('POST', '/notes', { text: 'Two' })).json!;

    assert.deepEqual(await call('PATCH', `/notes/${first.id}`, { text: '  First  ' }), { status: 200, json: { id: first.id, text: 'First' } });
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [{ id: first.id, text: 'First' }, second] } });

    assert.equal((await call('DELETE', '/notes')).status, 204);
  });

  it('refuses bad text for a note with 400 and lists the note unchanged', async () => {
    const note = (await call('POST', '/notes', { text: 'Buy milk' })).json!;

    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: '   ' }), { status: 400, json: { error: 'text must be text' } });
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: 7 }), { status: 400, json: { error: 'text must be text' } });
    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: 'a'.repeat(501) }), { status: 400, json: { error: 'text must be at most 500 characters' } });
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [note] } });

    assert.equal((await call('DELETE', '/notes')).status, 204);
  });

  it('answers 404 when asked to change a note that was deleted', async () => {
    const note = (await call('POST', '/notes', { text: 'Gone' })).json!;
    assert.equal((await call('DELETE', `/notes/${note.id}`)).status, 204);

    assert.deepEqual(await call('PATCH', `/notes/${note.id}`, { text: 'Back' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [] } });
  });

  it('reads one note by its id, and still lists every note', async () => {
    const first = (await call('POST', '/notes', { text: '  Buy milk  ' })).json!;
    const second = (await call('POST', '/notes', { text: 'Call the bank' })).json!;

    assert.deepEqual(await call('GET', `/notes/${first.id}`), { status: 200, json: { id: first.id, text: 'Buy milk' } });
    assert.deepEqual(await call('GET', `/notes/${second.id}`), { status: 200, json: { id: second.id, text: 'Call the bank' } });
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [first, second] } });

    assert.equal((await call('DELETE', '/notes')).status, 204);
  });

  it('reads a note\'s new text after it was changed', async () => {
    const note = (await call('POST', '/notes', { text: 'One' })).json!;
    assert.equal((await call('PATCH', `/notes/${note.id}`, { text: 'First' })).status, 200);

    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 200, json: { id: note.id, text: 'First' } });

    assert.equal((await call('DELETE', '/notes')).status, 204);
  });

  it('answers 404 when asked to read a note that was deleted', async () => {
    const note = (await call('POST', '/notes', { text: 'Gone' })).json!;
    assert.equal((await call('DELETE', `/notes/${note.id}`)).status, 204);

    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 404, json: { error: 'not found' } });
  });

  it('answers 404 when asked to read a note after every note was removed', async () => {
    const note = (await call('POST', '/notes', { text: 'Gone too' })).json!;
    assert.equal((await call('DELETE', '/notes')).status, 204);

    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 404, json: { error: 'not found' } });
  });

  it('answers 404 when asked to read a note by an id that is not a whole number above zero, as DELETE does', async () => {
    for (const id of ['abc', '0', '-1', '1.5']) {
      assert.deepEqual(await call('GET', `/notes/${id}`), { status: 404, json: { error: 'not found' } });
      assert.deepEqual(await call('DELETE', `/notes/${id}`), { status: 404, json: { error: 'not found' } });
    }
  });

  it('reads notes and tasks apart, each by its own id', async () => {
    const task = (await call('POST', '/tasks', { title: 'A task' })).json!;
    const note = (await call('POST', '/notes', { text: 'A note' })).json!;

    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 200, json: note });
    assert.deepEqual(await call('GET', `/tasks/${task.id}`), { status: 200, json: task });

    assert.equal((await call('DELETE', '/notes')).status, 204);
    assert.deepEqual(await call('GET', `/tasks/${task.id}`), { status: 200, json: task });

    await call('DELETE', `/tasks/${task.id}`);
  });

  it('answers a note count of 0 when there are no notes', async () => {
    assert.equal((await call('DELETE', '/notes')).status, 204);
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 0 } });
  });

  it('counts a note added with POST, and one fewer after it is deleted', async () => {
    assert.equal((await call('DELETE', '/notes')).status, 204);
    const first = (await call('POST', '/notes', { text: 'One' })).json!;
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 1 } });
    await call('POST', '/notes', { text: 'Two' });
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 2 } });

    assert.equal((await call('DELETE', `/notes/${first.id}`)).status, 204);
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 1 } });

    assert.equal((await call('DELETE', '/notes')).status, 204);
  });

  it('does not count a note it refused', async () => {
    assert.equal((await call('DELETE', '/notes')).status, 204);
    assert.equal((await call('POST', '/notes', { text: '   ' })).status, 400);
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 0 } });
  });

  it('answers GET /notes/count as a count, and still reads a note by its id', async () => {
    assert.equal((await call('DELETE', '/notes')).status, 204);
    const note = (await call('POST', '/notes', { text: 'Buy milk' })).json!;

    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 1 } });
    assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 200, json: note });

    assert.equal((await call('DELETE', '/notes')).status, 204);
  });

  it('counts 0 notes after every note was removed', async () => {
    await call('POST', '/notes', { text: 'One' });
    await call('POST', '/notes', { text: 'Two' });
    assert.equal((await call('DELETE', '/notes')).status, 204);
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 0 } });
  });

  it('counts the notes apart from the tasks', async () => {
    assert.equal((await call('DELETE', '/notes')).status, 204);
    const task = (await call('POST', '/tasks', { title: 'A task' })).json!;
    assert.deepEqual(await call('GET', '/notes/count'), { status: 200, json: { count: 0 } });

    await call('DELETE', `/tasks/${task.id}`);
  });

  it('answers 404 for a path or method it does not have', async () => {
    assert.deepEqual(await call('PUT', '/notes', { text: 'x' }), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('GET', '/notes/abc'), { status: 404, json: { error: 'not found' } });
    assert.deepEqual(await call('GET', '/notes/1/extra'), { status: 404, json: { error: 'not found' } });
  });

  it('leaves the tasks routes to the tasks', async () => {
    const added = await call('POST', '/tasks', { title: 'Still works' });
    assert.equal(added.status, 201);
    const id = added.json!.id as number;
    assert.deepEqual(await call('GET', `/tasks/${id}`), { status: 200, json: { id, title: 'Still works', done: false } });
    assert.equal((await call('DELETE', `/tasks/${id}`)).status, 204);
  });

  it('leaves the health check to the server', async () => {
    assert.deepEqual(await call('GET', '/health'), { status: 200, json: { status: 'ok' } });
  });
});

describe('the notes features, served together over one store', () => {
  const store = new NoteStore();
  const call = startAppWith([addNote(store), listNotes(store), readNote(store), deleteNote(store), editNote(store)]);

  it('lists the notes it added, their text trimmed, in the order they were added', async () => {
    const first = (await call('POST', '/notes', { text: ' Buy milk ' })).json!;
    const second = (await call('POST', '/notes', { text: 'Call the bank\n' })).json!;
    assert.deepEqual(await call('GET', '/notes'), {
      status: 200,
      json: { notes: [{ id: first.id, text: 'Buy milk' }, { id: second.id, text: 'Call the bank' }] },
    });
  });

  it('does not list a note it refused', async () => {
    const before = (await call('GET', '/notes')).json;
    assert.equal((await call('POST', '/notes', { text: '' })).status, 400);
    assert.equal((await call('POST', '/notes', { text: 'a'.repeat(501) })).status, 400);
    assert.deepEqual((await call('GET', '/notes')).json, before);
  });

  it('deletes a note by the id it was added with, and lists the rest in order', async () => {
    const [first, second] = (await call('GET', '/notes')).json!.notes as Record<string, unknown>[];
    const third = (await call('POST', '/notes', { text: 'Water the plants' })).json!;

    assert.equal((await call('DELETE', `/notes/${second!.id}`)).status, 204);
    assert.deepEqual((await call('GET', '/notes')).json, { notes: [first, third] });
    assert.deepEqual(await call('DELETE', `/notes/${second!.id}`), { status: 404, json: { error: 'not found' } });
  });

  it('changes a note by the id it was added with, and lists it in its place', async () => {
    const before = (await call('GET', '/notes')).json!.notes as Record<string, unknown>[];
    const changed = { id: before[0]!.id, text: 'Buy oat milk' };

    assert.deepEqual(await call('PATCH', `/notes/${changed.id}`, { text: ' Buy oat milk ' }), { status: 200, json: changed });
    assert.deepEqual((await call('GET', '/notes')).json, { notes: [changed, ...before.slice(1)] });
  });

  it('reads each note by the id it was added with, as the list has it', async () => {
    for (const note of (await call('GET', '/notes')).json!.notes as Record<string, unknown>[]) {
      assert.deepEqual(await call('GET', `/notes/${note.id}`), { status: 200, json: note });
    }
  });

  it('lists none once every note is deleted', async () => {
    for (const note of (await call('GET', '/notes')).json!.notes as Record<string, unknown>[]) {
      assert.equal((await call('DELETE', `/notes/${note.id}`)).status, 204);
    }
    assert.deepEqual(await call('GET', '/notes'), { status: 200, json: { notes: [] } });
  });
});
