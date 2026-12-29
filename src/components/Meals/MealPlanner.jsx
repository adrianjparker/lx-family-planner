import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFamily } from '../../context/FamilyContext';
import {
  UtensilsCrossed,
  ShoppingBag,
  Edit3,
  BookOpen,
  Trash2,
  X,
  CalendarDays,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import RecipeBook from './RecipeBook';
import MealAttendance from './MealAttendance';
import MealFavourites from './MealFavourites';
import { MealOpinionSummary } from './MealOpinions';
import { isYoungProfile } from '../../constants/roles';
import { mealConflicts, mealDateFor } from '../../../shared/mealAttendance.js';
import {
  memberCanEat,
  recipeForMeal,
  sortRecipesForMeal
} from '../../../shared/mealPreferences.js';
import { recipeShareTargetFromUrl } from '../../../shared/recipeShareTarget.js';
import { formatDate, getWeekdayNames } from '../../utils/formatting';
import {
  mealBelongsToWeek,
  shiftWeekStart,
  weekStartFor
} from '../../utils/mealPlanWeek.js';

// Gespeicherte Schlüssel im Speiseplan (meal.day / meal.meal) bleiben deutsch –
// nur die Anzeige wird übersetzt.
const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const MEAL_TYPE_LABEL_KEYS = {
  Mittagessen: 'planner.mealTypes.lunch',
  Abendessen: 'planner.mealTypes.dinner'
};

export default function MealPlanner() {
  const { activeMember } = useFamily();
  return isYoungProfile(activeMember) ? <MealFavourites /> : <MealPlannerWorkspace />;
}

function MealPlannerWorkspace() {
  const { t } = useTranslation('meals');
  const {
    meals,
    updateMeal,
    deleteMeal,
    addMealIngredientsToShopping,
    savedRecipes,
    events,
    members,
    activeHousehold
  } = useFamily();
  const [subTab, setSubTab] = useState(() =>
    recipeShareTargetFromUrl(window.location.href).isShareTarget
      ? 'recipes'
      : 'plan'
  ); // 'plan' or 'recipes'
  
  // Quick Pick Modal
  const [selectedMealSlot, setSelectedMealSlot] = useState(null); // { day, meal }
  const [selectedRecipeId, setSelectedRecipeId] = useState('');
  const [mealSearch, setMealSearch] = useState('');
  const [customRecipeTitle, setCustomRecipeTitle] = useState('');
  const [customIngredientsText, setCustomIngredientsText] = useState('');
  const [saving, setSaving] = useState(false);
  const [visibleWeekStart, setVisibleWeekStart] = useState(() => weekStartFor());

  const weekdayLabels = getWeekdayNames('long');
  const currentWeekStart = weekStartFor();
  const visibleWeekLabel = formatDate(`${visibleWeekStart}T12:00:00`, {
    day: 'numeric', month: 'long', year: 'numeric'
  });
  const dayLabelFor = day => {
    const index = DAYS.indexOf(day);
    return index >= 0 ? weekdayLabels[index] : day;
  };
  const mealLabelFor = mealType =>
    MEAL_TYPE_LABEL_KEYS[mealType] ? t(MEAL_TYPE_LABEL_KEYS[mealType]) : mealType;

  const eaters = members.filter(memberCanEat);
  const conflictsFor = (dayIndex, mealType) => mealConflicts({
    events: events.filter(
      event => (event.household || 'familie') === activeHousehold
    ),
    members: eaters,
    date: mealDateFor(visibleWeekStart, dayIndex),
    mealType
  });
  const slotConflicts = selectedMealSlot
    ? conflictsFor(DAYS.indexOf(selectedMealSlot.day), selectedMealSlot.meal)
    : { away: [], family: [] };
  const slotAwayIds = slotConflicts.away.map(entry => entry.member.id);
  const mealChoices = selectedMealSlot
    ? sortRecipesForMeal(savedRecipes, eaters, slotAwayIds).filter(recipe =>
        String(recipe.title || '').toLocaleLowerCase()
          .includes(mealSearch.trim().toLocaleLowerCase())
      )
    : [];

  const chooseRecipe = recipe => {
    setSelectedRecipeId(recipe.id);
    setCustomRecipeTitle(recipe.title || '');
    setCustomIngredientsText((recipe.ingredients || []).join('\n'));
  };

  const handleStartEditSlot = (day, mealType, existingMeal) => {
    setMealSearch('');
    setSelectedMealSlot({ day, meal: mealType, id: existingMeal?.id || '' });
    setCustomRecipeTitle(existingMeal?.recipe || '');
    setCustomIngredientsText((existingMeal?.ingredients || []).join('\n'));
    setSelectedRecipeId(recipeForMeal(existingMeal, savedRecipes)?.id || '');
  };

  const handleSaveMealSlot = async (e) => {
    e.preventDefault();
    if (!selectedMealSlot) return;

    // One ingredient per line, so amounts such as "1,5 kg" stay intact. A
    // single line may still use commas.
    const separator = customIngredientsText.includes('\n') || selectedRecipeId ? '\n' : ',';
    const finalIngredients = customIngredientsText
      .split(separator)
      .map(entry => entry.trim())
      .filter(Boolean);

    setSaving(true);
    const saved = await updateMeal(
      selectedMealSlot.day,
      selectedMealSlot.meal,
      customRecipeTitle.trim(),
      finalIngredients,
      visibleWeekStart,
      selectedRecipeId
    );
    setSaving(false);
    if (saved) setSelectedMealSlot(null);
  };

  const handleAddAllToShopping = async ingredientsList => {
    await addMealIngredientsToShopping(ingredientsList);
  };

  const handleDeleteMeal = async () => {
    if (!selectedMealSlot?.id) return;
    setSaving(true);
    const deleted = await deleteMeal(selectedMealSlot.id);
    setSaving(false);
    if (deleted) setSelectedMealSlot(null);
  };

  const renderSlot = (dayName, dayIndex, mealType, meal, icon) => {
    const mealLabel = mealLabelFor(mealType);
    const conflicts = conflictsFor(dayIndex, mealType);
    const recipe = recipeForMeal(meal, savedRecipes);
    return (
      <div className={`meal-slot ${conflicts.away.length ? 'has-conflict' : ''}`}>
        <div className="meal-slot-heading">
          <span>{icon} {mealLabel}</span>
          <button
            className="icon-circle-btn"
            style={{ width: 26, height: 26 }}
            onClick={() => handleStartEditSlot(dayName, mealType, meal)}
            aria-label={t('planner.slots.editAria', {
              day: weekdayLabels[dayIndex] || dayName,
              meal: mealLabel
            })}
          >
            <Edit3 size={13} />
          </button>
        </div>
        {meal?.recipe ? (
          <div>
            <div className="meal-slot-title">{meal.recipe}</div>
            {recipe ? (
              <MealOpinionSummary
                recipe={recipe}
                members={eaters}
                awayIds={conflicts.away.map(entry => entry.member.id)}
              />
            ) : null}
            {meal.ingredients?.length > 0 && (
              <button
                className="btn-secondary meal-slot-shopping"
                onClick={() => handleAddAllToShopping(meal.ingredients)}
              >
                <ShoppingBag size={12} /> {t('planner.slots.addIngredients', { count: meal.ingredients.length })}
              </button>
            )}
          </div>
        ) : (
          <div className="meal-slot-empty">{t('planner.slots.empty')}</div>
        )}
        <MealAttendance conflicts={conflicts} />
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Sub-navigation bar */}
      <div className="card" style={{ padding: 14 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <button
            className={`btn-secondary ${subTab === 'plan' ? 'btn-primary' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => setSubTab('plan')}
          >
            <UtensilsCrossed size={18} /> {t('planner.tabs.weeklyPlan', {
              household: activeHousehold === 'familie'
                ? t('planner.households.family')
                : t('planner.households.grandparents')
            })}
          </button>
          <button
            className={`btn-secondary ${subTab === 'recipes' ? 'btn-primary' : ''}`}
            style={{ flex: 1, justifyContent: 'center' }}
            onClick={() => setSubTab('recipes')}
          >
            <BookOpen size={18} /> {t('planner.tabs.recipeBook', { count: savedRecipes.length })}
          </button>
        </div>
      </div>

      {subTab === 'recipes' ? (
        <RecipeBook />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card" style={{ padding: 20 }}>
            <h2 className="card-title" style={{ color: '#d97706', marginBottom: 6 }}>
              <UtensilsCrossed size={24} /> {t('planner.header.title')}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              {t('planner.header.subtitle')}
            </p>
            <div className="meal-week-navigation">
              <button
                className="icon-circle-btn"
                onClick={() => setVisibleWeekStart(value => shiftWeekStart(value, -1))}
                aria-label={t('common:actions.back')}
              >
                <ChevronLeft size={18} />
              </button>
              <div>
                <strong><CalendarDays size={16} /> {visibleWeekLabel}</strong>
                <button
                  className="meal-week-current"
                  onClick={() => setVisibleWeekStart(currentWeekStart)}
                  disabled={visibleWeekStart === currentWeekStart}
                >
                  {t('planner.week.current')}
                </button>
              </div>
              <button
                className="icon-circle-btn"
                onClick={() => setVisibleWeekStart(value => shiftWeekStart(value, 1))}
                aria-label={t('common:actions.next')}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {/* Weekly Grid (Montag - Sonntag) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            {DAYS.map((dayName, dayIndex) => {
              const dayMeals = meals.filter(meal =>
                meal.day === dayName &&
                mealBelongsToWeek(meal, visibleWeekStart, currentWeekStart) &&
                (meal.household || 'familie') === activeHousehold
              );
              const mittag = dayMeals.find(m => m.meal === 'Mittagessen');
              const abend = dayMeals.find(m => m.meal === 'Abendessen');
              const dayLabel = weekdayLabels[dayIndex] || dayName;

              return (
                <div key={dayName} className="card" style={{ padding: 18 }}>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, borderBottom: '2px solid var(--border-color)', paddingBottom: 8, marginBottom: 14, color: 'var(--primary)' }}>
                    📅 {dayLabel}{' '}
                    <small>
                      {formatDate(`${mealDateFor(visibleWeekStart, dayIndex)}T12:00:00`, {
                        day: 'numeric', month: 'short'
                      })}
                    </small>
                  </div>

                  {renderSlot(dayName, dayIndex, 'Mittagessen', mittag, '☀️')}
                  {renderSlot(dayName, dayIndex, 'Abendessen', abend, '🌙')}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* QUICK PICK MODAL */}
      {selectedMealSlot && (
        <div className="modal-backdrop" onClick={() => setSelectedMealSlot(null)}>
          <div className="modal-card" onClick={e => e.stopPropagation()}>
            <div className="card-header" style={{ marginBottom: 16 }}>
              <h2 className="card-title">
                {t('planner.modal.title', {
                  day: dayLabelFor(selectedMealSlot.day),
                  meal: mealLabelFor(selectedMealSlot.meal)
                })}
              </h2>
              <button className="icon-circle-btn" onClick={() => setSelectedMealSlot(null)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveMealSlot}>
              <MealAttendance conflicts={slotConflicts} />
              {savedRecipes.length > 0 && (
                <div className="form-group">
                  <label className="form-label" htmlFor="meal-search">
                    {t('planner.modal.chooseFromBook')}
                  </label>
                  <input
                    id="meal-search"
                    type="search"
                    className="form-input"
                    placeholder={t('planner.modal.search')}
                    value={mealSearch}
                    onChange={event => setMealSearch(event.target.value)}
                  />
                  <div className="meal-choice-list" role="radiogroup" aria-label={t('planner.modal.chooseFromBook')}>
                    {mealChoices.map(recipe => (
                      <button
                        key={recipe.id}
                        type="button"
                        role="radio"
                        aria-checked={selectedRecipeId === recipe.id}
                        className={selectedRecipeId === recipe.id ? 'is-selected' : ''}
                        onClick={() => chooseRecipe(recipe)}
                      >
                        <strong>{recipe.title}</strong>
                        <MealOpinionSummary
                          recipe={recipe}
                          members={eaters}
                          awayIds={slotAwayIds}
                        />
                      </button>
                    ))}
                    {!mealChoices.length ? (
                      <p>{t('planner.modal.noMatches')}</p>
                    ) : null}
                  </div>
                </div>
              )}

              <div className="form-group">
                <label className="form-label">{t('planner.modal.customLabel')}</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder={t('planner.modal.customPlaceholder')}
                  value={customRecipeTitle}
                  onChange={e => {
                    setCustomRecipeTitle(e.target.value);
                    setSelectedRecipeId('');
                  }}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">{t('planner.modal.ingredientsLabel')}</label>
                <textarea
                  className="form-textarea"
                  rows="4"
                  placeholder={t('planner.modal.ingredientsPlaceholder').replaceAll(', ', '\n')}
                  value={customIngredientsText}
                  onChange={e => setCustomIngredientsText(e.target.value)}
                />
              </div>

              <div className="meal-modal-actions">
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? t('planner.modal.saving') : t('common:actions.save')}
                </button>
                <button type="button" className="btn-secondary" onClick={() => setSelectedMealSlot(null)}>
                  {t('common:actions.cancel')}
                </button>
                {selectedMealSlot.id && (
                  <button
                    type="button"
                    className="meal-delete-button"
                    onClick={handleDeleteMeal}
                    disabled={saving}
                  >
                    <Trash2 size={16} /> {t('planner.modal.removeEntry')}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
