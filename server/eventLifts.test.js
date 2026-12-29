import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyLiftAnswer,
  confirmedLiftEvents,
  liftDriverId,
  liftPassengers,
  memberCanDrive,
  normalizeLifts,
  openLiftRequests,
  pruneLiftState
} from '../shared/eventLifts.js';
import { expandCalendarEventSeries } from '../shared/calendarRecurrence.js';

const football = {
  id: 'football',
  title: 'Football',
  date: '2027-03-23',
  time: '17:30',
  endTime: '19:00',
  memberIds: ['mia'],
  location: 'Sports hall',
  recurrenceRule: 'weekly',
  lifts: {
    dropoff: { time: '', askIds: ['sam', 'jo'] },
    pickup: { time: '19:10', askIds: ['jo'] }
  }
};
const memberIds = ['sam', 'jo'];
const answer = (event, values) => ({ ...event, ...applyLiftAnswer(event, values) });
const entries = event => confirmedLiftEvents(event, {
  memberIds, from: '2027-03-23', to: '2027-04-06',
  titleFor: (kind, source) => `${kind}: ${source.title}`
});
const requests = (event, memberId, today = '2027-03-23') => openLiftRequests(
  expandCalendarEventSeries([event], { rangeStart: today, rangeEnd: '2027-06-01' }),
  { memberId, memberIds, today }
).map(({ date, kind }) => `${date} ${kind}`);

test('drop-off and collection are confirmed separately and per date', () => {
  const event = answer(football, {
    date: '2027-03-23', kind: 'dropoff', memberId: 'sam', answer: 'yes'
  });
  assert.equal(liftDriverId(event, '2027-03-23', 'dropoff'), 'sam');
  assert.equal(liftDriverId(event, '2027-03-23', 'pickup'), '');
  assert.equal(liftDriverId(event, '2027-03-30', 'dropoff'), '');
  assert.deepEqual(entries(event).map(({ id, title, date, time, endTime, memberIds: ids }) =>
    ({ id, title, date, time, endTime, ids })), [{
    id: 'lift-football-2027-03-23-dropoff',
    title: 'dropoff: Football',
    date: '2027-03-23', time: '17:30', endTime: '18:00', ids: ['sam']
  }]);
});

test('every time covers the series while single dates may differ', () => {
  let event = answer(football, {
    date: '2027-03-23', kind: 'pickup', memberId: 'jo', answer: 'yes', everyTime: true
  });
  assert.deepEqual(entries(event).map(entry => `${entry.date} ${entry.time}`), [
    '2027-03-23 19:10', '2027-03-30 19:10', '2027-04-06 19:10'
  ]);
  event = answer(event, {
    date: '2027-03-30', kind: 'pickup', memberId: 'jo', answer: 'withdraw'
  });
  assert.equal(liftDriverId(event, '2027-03-30', 'pickup'), '');
  event = answer(event, {
    date: '2027-03-30', kind: 'pickup', memberId: 'sam', answer: 'yes'
  });
  assert.deepEqual(entries(event).map(entry => entry.memberId), ['jo', 'sam', 'jo']);
});

test('requests reach only the people asked and disappear once answered', () => {
  assert.deepEqual(requests(football, 'jo').slice(0, 2), [
    '2027-03-23 dropoff', '2027-03-23 pickup'
  ]);
  assert.deepEqual(requests(football, 'sam'), [
    '2027-03-23 dropoff', '2027-03-30 dropoff', '2027-04-06 dropoff'
  ]);
  const declined = answer(football, {
    date: '2027-03-23', kind: 'dropoff', memberId: 'sam', answer: 'no'
  });
  assert.equal(requests(declined, 'sam').includes('2027-03-23 dropoff'), false);
  assert.equal(requests(declined, 'jo').includes('2027-03-23 dropoff'), true);
  const taken = answer(declined, {
    date: '2027-03-23', kind: 'dropoff', memberId: 'jo', answer: 'yes'
  });
  assert.equal(requests(taken, '').includes('2027-03-23 dropoff'), false);
});

test('single events are asked for no matter how far ahead they are', () => {
  const event = { ...football, recurrenceRule: 'none', date: '2027-05-20' };
  assert.deepEqual(requests(event, 'sam'), ['2027-05-20 dropoff']);
});

test('removing a lift or a driver reopens or clears the confirmation', () => {
  const event = answer(football, {
    date: '2027-03-23', kind: 'dropoff', memberId: 'gone', answer: 'yes'
  });
  assert.deepEqual(entries(event), []);
  assert.equal(requests(event, 'sam')[0], '2027-03-23 dropoff');
  const state = pruneLiftState({ ...event, lifts: { pickup: football.lifts.pickup } }, '2027-03-23');
  assert.deepEqual(state, { liftDefaults: {}, liftAnswers: {} });
});

test('lift settings are cleaned and only capable profiles can be asked', () => {
  assert.deepEqual(normalizeLifts({
    dropoff: { time: '25:00', askIds: ['sam', 'sam', 'stranger'] },
    pickup: null,
    other: { askIds: ['sam'] }
  }, memberIds), { dropoff: { time: '', askIds: ['sam'] } });
  assert.equal(memberCanDrive({ role: 'adult' }), true);
  assert.equal(memberCanDrive({ role: 'teen' }), true);
  for (const member of [{ role: 'child' }, { role: 'pet' }, { role: 'wall' }, { role: 'senior', isManaged: true }]) {
    assert.equal(memberCanDrive(member), false);
  }
});

test('children are named as passengers instead of the parent who planned it', () => {
  const members = [
    { id: 'sam', role: 'adult' }, { id: 'jo', role: 'adult' }, { id: 'mia', role: 'child' }
  ];
  const ids = memberIds => liftPassengers({ memberIds }, members).map(member => member.id);
  assert.deepEqual(ids(['sam', 'mia']), ['mia']);
  assert.deepEqual(ids(['sam']), ['sam']);
  assert.deepEqual(ids([]), []);
});
