import React from 'react';
import { useTranslation } from 'react-i18next';
import { UtensilsCrossed } from 'lucide-react';
import { useFamily } from '../../context/FamilyContext';
import { MealOpinionSummary, MealVoteButtons } from './MealOpinions';

// Children and teenagers say what they like; planning stays with the others.
export default function MealFavourites() {
  const { t } = useTranslation('meals');
  const { savedRecipes, members, activeMember, setMealPreference } = useFamily();
  return (
    <section className="card meal-favourites">
      <h2 className="card-title"><UtensilsCrossed size={24} /> {t('favourites.title')}</h2>
      <p>{t('favourites.description')}</p>
      {savedRecipes.length ? (
        <ul>
          {savedRecipes.map(recipe => (
            <li key={recipe.id}>
              <div>
                <strong>{recipe.title}</strong>
                <MealOpinionSummary recipe={recipe} members={members} />
              </div>
              <MealVoteButtons
                recipe={recipe}
                member={activeMember}
                onVote={setMealPreference}
              />
            </li>
          ))}
        </ul>
      ) : <p className="meal-favourites-empty">{t('favourites.empty')}</p>}
    </section>
  );
}
