import assert from 'node:assert/strict';
import test from 'node:test';
import {
  eventOverlapsMeal,
  mealConflicts,
  mealDateFor
} from '../shared/mealAttendance.js';

const members = [{ id: 'sam', name: 'Sam' }, { id: 'mia', name: 'Mia' }];
const date = '2027-01-06';
const conflicts = (events, mealType = 'Abendessen') =>
  mealConflicts({ events, members, date, mealType });

test('meal dates follow the planned week, also across the clock change', () => {
  assert.equal(mealDateFor('2027-01-04', 2), date);
  assert.equal(mealDateFor('2027-03-22', 6), '2027-03-28');
});

test('an appointment around dinner marks only the people it belongs to', () => {
  const football = {
    id: 'football', title: 'Football', date, time: '18:00', endTime: '19:30',
    memberIds: ['sam'], memberId: 'sam'
  };
  const result = conflicts([football]);
  assert.deepEqual(result.away.map(entry => entry.member.id), ['sam']);
  assert.deepEqual(result.family, []);
  assert.deepEqual(conflicts([football], 'Mittagessen').away, []);
  assert.deepEqual(conflicts([{ ...football, date: '2027-01-07' }]).away, []);
});

test('appointments that end before or start after the meal do not count', () => {
  const event = { date, memberIds: ['sam'] };
  assert.equal(eventOverlapsMeal({ ...event, time: '15:00', endTime: '17:00' }, date, 'Abendessen'), false);
  assert.equal(eventOverlapsMeal({ ...event, time: '20:00' }, date, 'Abendessen'), false);
  assert.equal(eventOverlapsMeal({ ...event, time: '16:30' }, date, 'Abendessen'), true);
  assert.equal(eventOverlapsMeal({ ...event, time: '15:30' }, date, 'Abendessen'), false);
});

test('trips and all-day absences cover every meal in between', () => {
  const trip = { date: '2027-01-05', time: '08:00', endDate: '2027-01-07', endTime: '18:00', memberIds: ['mia'] };
  assert.equal(conflicts([trip]).away[0].member.id, 'mia');
  assert.equal(conflicts([trip], 'Mittagessen').away.length, 1);
  const allDay = { date: '2027-01-05', allDay: true, endDate: '2027-01-07', memberIds: ['mia'] };
  assert.equal(conflicts([allDay]).away.length, 1);
  assert.equal(conflicts([{ ...allDay, endDate: '2027-01-06' }]).away.length, 0);
});

test('birthdays and family-wide all-day entries never mark anyone as away', () => {
  const result = conflicts([
    { id: 'b', date, allDay: true, isBirthday: true, memberId: 'all' },
    { id: 'h', date, allDay: true, memberId: 'all', title: 'School holidays' },
    { id: 'p', date, time: '18:00', memberId: 'all', title: 'Panto' }
  ]);
  assert.deepEqual(result.away, []);
  assert.deepEqual(result.family.map(event => event.id), ['p']);
});
