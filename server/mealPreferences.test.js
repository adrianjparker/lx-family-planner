import assert from 'node:assert/strict';
import test from 'node:test';
import {
  recipeForMeal,
  recipeOpinions,
  sortRecipesForMeal
} from '../shared/mealPreferences.js';

const members = [
  { id: 'a', role: 'adult' },
  { id: 'b', role: 'child' },
  { id: 'dog', role: 'pet' }
];
const pie = { id: 'pie', title: 'Fish pie', preferences: { a: 'like', b: 'dislike', dog: 'like', gone: 'like' } };
const pasta = { id: 'pasta', title: 'Pasta', preferences: { b: 'like' } };

test('opinions only include people who still eat with the family', () => {
  const { likes, dislikes } = recipeOpinions(pie, members);
  assert.deepEqual(likes.map(member => member.id), ['a']);
  assert.deepEqual(dislikes.map(member => member.id), ['b']);
});

test('meal suggestions ignore the opinions of people who are away', () => {
  assert.deepEqual(sortRecipesForMeal([pie, pasta], members).map(r => r.id), ['pasta', 'pie']);
  assert.deepEqual(sortRecipesForMeal([pasta, pie], members, ['b']).map(r => r.id), ['pie', 'pasta']);
});

test('planned meals find their recipe by id and older entries by title', () => {
  assert.equal(recipeForMeal({ recipe: 'Renamed', recipeId: 'pie' }, [pasta, pie]), pie);
  assert.equal(recipeForMeal({ recipe: 'pasta ' }, [pasta, pie]), pasta);
  assert.equal(recipeForMeal({ recipe: 'Toast' }, [pasta, pie]), null);
});
