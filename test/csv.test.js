import test from 'node:test';
import assert from 'node:assert/strict';
import { QUESTION_COLUMNS, missingColumns, parseCSV, questionToRow, rowToQuestion, toCSV } from '../public/js/csv.js';
import { mostSimilar, stemIndex } from '../public/js/isi.js';
import { md } from '../public/js/md.js';

const question = { code: 'X-1', topic: 'Topic', subtopic: 'Sub', difficulty: 1, stem: 'Line one, with "quotes"\nline two; more', options: [{ key: 'A', text: 'Yes' }, { key: 'B', text: 'No' }], answer: 'B', explanation: 'Because', key_point: 'Remember', source: 'Test', tags: ['a', 'b'], image_url: null, status: 'draft' };

test('a question survives export and import', () => {
  const [row] = parseCSV(toCSV([questionToRow(question)], QUESTION_COLUMNS)), r = rowToQuestion(row, 0);
  assert.deepEqual(r.problems, []);
  assert.deepEqual(r.question, question);
});

test('semicolon files are read too', () => {
  assert.deepEqual(parseCSV('kode;topik\nX;"a;b"'), [{ kode: 'X', topik: 'a;b' }]);
});

test('a key that points to an empty option is reported', () => {
  const [row] = parseCSV('kode,topik,soal,opsi_a,opsi_b,kunci\nX,T,S,1,2,E');
  assert.equal(rowToQuestion(row, 0).problems.length, 1);
  assert.deepEqual(missingColumns([{ kode: 'X' }]).includes('kunci'), true);
});

test('near-duplicate stems are found, the same code is not', () => {
  const stem = 'one two three four five six seven eight', index = stemIndex([{ code: 'A', stem }]);
  assert.equal(mostSimilar({ code: 'B', stem: stem + ' nine' }, index).code, 'A');
  assert.equal(mostSimilar({ code: 'A', stem }, index), null);
});

test('markdown escapes HTML', () => {
  assert.ok(!md('<img src=x onerror=alert(1)>').includes('<img'));
});
