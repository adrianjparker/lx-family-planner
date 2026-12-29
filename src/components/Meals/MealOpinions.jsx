import React from 'react';
import { useTranslation } from 'react-i18next';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { memberCanEat, recipeOpinions } from '../../../shared/mealPreferences.js';

function firstName(member) {
  return String(member?.name || '').split(' ')[0];
}

// Read-only summary: who likes a meal and who does not.
export function MealOpinionSummary({ recipe, members, awayIds = [] }) {
  const { t } = useTranslation('meals');
  const { likes, dislikes } = recipeOpinions(recipe, members);
  if (!likes.length && !dislikes.length) {
    return <span className="meal-opinions is-empty">{t('opinions.none')}</span>;
  }
  const names = group => group.map(member => (
    <span key={member.id} className={awayIds.includes(member.id) ? 'is-away' : ''}>
      {firstName(member)}
    </span>
  ));
  return (
    <span className="meal-opinions">
      {likes.length ? (
        <span className="meal-opinion is-like">
          <ThumbsUp size={13} aria-label={t('opinions.likes')} /> {names(likes)}
        </span>
      ) : null}
      {dislikes.length ? (
        <span className="meal-opinion is-dislike">
          <ThumbsDown size={13} aria-label={t('opinions.dislikes')} /> {names(dislikes)}
        </span>
      ) : null}
    </span>
  );
}

export function MealVoteButtons({ recipe, member, onVote }) {
  const { t } = useTranslation('meals');
  const current = recipe.preferences?.[member.id] || '';
  const vote = value => onVote(recipe.id, member.id, current === value ? '' : value);
  return (
    <span className="meal-vote-buttons">
      <button
        type="button"
        className={current === 'like' ? 'is-like' : ''}
        aria-pressed={current === 'like'}
        aria-label={t('opinions.likeAria', { name: firstName(member), meal: recipe.title })}
        onClick={() => vote('like')}
      >
        <ThumbsUp size={17} />
      </button>
      <button
        type="button"
        className={current === 'dislike' ? 'is-dislike' : ''}
        aria-pressed={current === 'dislike'}
        aria-label={t('opinions.dislikeAria', { name: firstName(member), meal: recipe.title })}
        onClick={() => vote('dislike')}
      >
        <ThumbsDown size={17} />
      </button>
    </span>
  );
}

// Voting on a recipe card. Adults may also record opinions for the others.
export default function MealVotes({ recipe, members, activeMember, canVoteForOthers, onVote }) {
  const { t } = useTranslation('meals');
  const others = members.filter(member =>
    memberCanEat(member) && member.id !== activeMember?.id
  );
  return (
    <div className="meal-votes">
      {memberCanEat(activeMember) ? (
        <div className="meal-vote-row is-own">
          <strong>{t('opinions.own')}</strong>
          <MealVoteButtons recipe={recipe} member={activeMember} onVote={onVote} />
        </div>
      ) : null}
      {canVoteForOthers && others.length ? (
        <details>
          <summary>
            <MealOpinionSummary recipe={recipe} members={members} />
            <small>{t('opinions.everyone')}</small>
          </summary>
          {others.map(member => (
            <div className="meal-vote-row" key={member.id}>
              <span>{firstName(member)}</span>
              <MealVoteButtons recipe={recipe} member={member} onVote={onVote} />
            </div>
          ))}
        </details>
      ) : (
        <MealOpinionSummary recipe={recipe} members={members} />
      )}
    </div>
  );
}
