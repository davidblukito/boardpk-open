import test from 'node:test';
import assert from 'node:assert/strict';
import { allocate, latestAnswers, mastery, nextCard, pickFresh, reviewPlan } from '../public/js/study.js';

const day = 864e5, t0 = new Date(2026, 0, 5, 9).getTime();
const attempt = (at, ...answers) => ({ finished_at: new Date(at).toISOString(), answers: answers.map(([question_id, correct, topic = 'A']) => ({ question_id, correct, topic, chosen: 'A' })) });

test('only the latest answer counts towards mastery', () => {
  const latest = latestAnswers([attempt(t0 + day, ['q1', true]), attempt(t0, ['q1', false], ['q2', true])]);
  assert.deepEqual(mastery(latest, [{ topic: 'A', total: 4 }]), { known: 2, total: 4, pct: 50 });
});

test('mastery never exceeds the size of a topic', () => {
  const latest = latestAnswers([attempt(t0, ['q1', true], ['q2', true])]);
  assert.equal(mastery(latest, [{ topic: 'A', total: 1 }]).known, 1);
});

test('a missed question returns the next day, then after 3 days', () => {
  const missed = attempt(t0, ['q1', false]);
  assert.equal(reviewPlan([missed], t0).due.length, 0);
  assert.equal(reviewPlan([missed], t0 + day).due.length, 1);
  const again = [missed, attempt(t0 + day, ['q1', true])];
  assert.equal(reviewPlan(again, t0 + 3 * day).due.length, 0);
  assert.equal(reviewPlan(again, t0 + 4 * day).due.length, 1);
});

test('a card answered early keeps its interval', () => {
  const card = { step: 0, due_at: new Date(t0 + day).toISOString() };
  assert.deepEqual(nextCard(card, true, t0), card);
  assert.equal(nextCard(card, true, t0 + 2 * day).step, 1);
});

test('unseen questions come first', () => {
  assert.deepEqual(pickFresh([{ id: 'q1' }, { id: 'q2' }], [attempt(t0, ['q1', true])], 1), [{ id: 'q2' }]);
});

test('weights are shared out exactly and capped by what is available', () => {
  const r = allocate(10, { A: 1, B: 2 }, { A: 2, B: 50 });
  assert.equal(r.reduce((n, x) => n + x.want, 0), 10);
  assert.equal(r.find(x => x.topic === 'A').take, 2);
});
