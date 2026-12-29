import assert from 'node:assert/strict';
import test from 'node:test';
import {
  expandTrashEvents,
  groupTrashEventsByDate,
  normalizeExcludedDates,
  trashGroupIcons,
  trashGroupTitle,
  trashRecurrenceForWeeks,
  trashRepeatWeeks
} from '../shared/trashSchedule.js';

test('trash pickups on the same day become one readable schedule group', () => {
  const groups = groupTrashEventsByDate([
    { id: 'bio', title: 'Bio', type: 'bio', date: '2026-08-07' },
    { id: 'rest', title: 'Restmüll', type: 'rest', date: '2026-08-07' },
    { id: 'paper', title: 'Papier', type: 'papier', date: '2026-08-10' }
  ]);
  assert.equal(groups.length, 2);
  assert.deepEqual(groups[0].items.map(item => item.id), ['bio', 'rest']);
  assert.equal(trashGroupTitle(groups[0]), 'Bio · Restmüll');
});

test('trash dashboard symbols reflect the bin types in a grouped pickup', () => {
  const groups = groupTrashEventsByDate([
    { id: 'paper', title: 'Papier', type: 'papier', date: '2026-08-07' },
    { id: 'yellow', title: 'Gelber Sack', type: 'gelb', date: '2026-08-07' }
  ]);
  assert.deepEqual(trashGroupIcons(groups[0]), ['🟡', '📦']);
});

test('each bin follows its own weekly rhythm', () => {
  const pickups = expandTrashEvents([
    { id: 'black', type: 'rest', date: '2026-12-29', ...trashRecurrenceForWeeks(3) },
    { id: 'blue', type: 'recycling', date: '2027-01-05', ...trashRecurrenceForWeeks(2) },
    { id: 'green', type: 'food', date: '2026-12-29', ...trashRecurrenceForWeeks(1) },
    { id: 'single', type: 'rest', date: '2027-01-02' }
  ], { rangeStart: '2026-12-29', rangeEnd: '2027-01-26' });
  const datesFor = id =>
    pickups.filter(pickup => pickup.id === id).map(pickup => pickup.date);
  assert.deepEqual(datesFor('black'), ['2026-12-29', '2027-01-19']);
  assert.deepEqual(datesFor('blue'), ['2027-01-05', '2027-01-19']);
  assert.deepEqual(datesFor('green'), [
    '2026-12-29', '2027-01-05', '2027-01-12', '2027-01-19', '2027-01-26'
  ]);
  assert.deepEqual(datesFor('single'), ['2027-01-02']);
  assert.deepEqual(
    groupTrashEventsByDate(pickups)
      .find(group => group.date === '2027-01-19').items.map(item => item.id),
    ['green', 'blue', 'black']
  );
});

test('weekly rhythm keeps its weekday across the clock change', () => {
  const dates = expandTrashEvents([
    { id: 'black', date: '2027-03-16', ...trashRecurrenceForWeeks(1) }
  ], { rangeStart: '2027-03-16', rangeEnd: '2027-04-06' }).map(item => item.date);
  assert.deepEqual(dates, ['2027-03-16', '2027-03-23', '2027-03-30', '2027-04-06']);
});

test('a skipped pickup leaves the rest of the collection untouched', () => {
  const dates = expandTrashEvents([{
    id: 'black',
    date: '2026-12-22',
    ...trashRecurrenceForWeeks(1),
    excludedDates: ['2026-12-29']
  }], { rangeStart: '2026-12-22', rangeEnd: '2027-01-05' }).map(item => item.date);
  assert.deepEqual(dates, ['2026-12-22', '2027-01-05']);
  assert.deepEqual(
    normalizeExcludedDates(['2027-01-05', 'nope', '2026-12-29', '2027-01-05']),
    ['2026-12-29', '2027-01-05']
  );
});

test('repeat weeks survive storing and reopening a collection', () => {
  for (const weeks of [0, 1, 2, 3, 4, 6, 8]) {
    assert.equal(trashRepeatWeeks(trashRecurrenceForWeeks(weeks)), weeks);
  }
});
