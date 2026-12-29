export const MEAL_PREFERENCES = Object.freeze(['like', 'dislike']);

export function normalizeMealPreference(value) {
  return MEAL_PREFERENCES.includes(value) ? value : '';
}

export function memberCanEat(member) {
  return Boolean(member) && member.role !== 'pet' && member.role !== 'wall';
}

export function recipeOpinions(recipe, members = []) {
  const preferences = recipe?.preferences || {};
  const eaters = members.filter(memberCanEat);
  return {
    likes: eaters.filter(member => preferences[member.id] === 'like'),
    dislikes: eaters.filter(member => preferences[member.id] === 'dislike')
  };
}

// Best meals first: opinions of people who will not be there do not count.
export function sortRecipesForMeal(recipes, members = [], awayIds = []) {
  const present = members.filter(member => !awayIds.includes(member.id));
  const score = recipe => {
    const { likes, dislikes } = recipeOpinions(recipe, present);
    return likes.length - dislikes.length;
  };
  return [...recipes]
    .map(recipe => ({ recipe, score: score(recipe) }))
    .sort((left, right) =>
      right.score - left.score ||
      String(left.recipe.title || '').localeCompare(String(right.recipe.title || ''))
    )
    .map(entry => entry.recipe);
}

export function recipeForMeal(meal, recipes = []) {
  if (!meal?.recipe) return null;
  const title = String(meal.recipe).trim().toLocaleLowerCase();
  return recipes.find(recipe => meal.recipeId && recipe.id === meal.recipeId) ||
    recipes.find(recipe =>
      String(recipe.title || '').trim().toLocaleLowerCase() === title
    ) ||
    null;
}
