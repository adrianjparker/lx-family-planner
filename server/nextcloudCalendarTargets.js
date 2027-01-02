function text(value, limit = 2000) {
  return String(value || '').trim().slice(0, limit);
}

export function routeEventToCalendarTarget(
  event,
  { sharedTarget, personalTargets = [] }
) {
  if (!sharedTarget?.enabled) return null;
  const memberIds = [...new Set(
    Array.isArray(event?.memberIds) ? event.memberIds.filter(Boolean) :
      event?.memberId && event.memberId !== 'all' ? [event.memberId] : []
  )];
  if (memberIds.length === 1) {
    const personalTarget = personalTargets.find(target =>
      target?.kind === 'member' &&
      target.enabled &&
      target.memberId === memberIds[0]
    );
    if (personalTarget) return personalTarget;
  }
  return sharedTarget?.enabled ? sharedTarget : null;
}

export function targetProvider(target) {
  return target?.kind === 'family'
    ? 'nextcloud'
    : `nextcloud-target:${text(target?.id, 100)}`;
}

export function normalizePersonalCalendarTarget(
  input,
  members = [],
  existingTargets = []
) {
  const memberId = text(input?.memberId, 100);
  const memberIds = new Set(
    members.map(member => text(typeof member === 'string' ? member : member?.id, 100))
  );
  if (!memberId || !memberIds.has(memberId)) {
    throw new Error('The family member is invalid.');
  }
  if (existingTargets.some(target => target?.memberId === memberId)) {
    throw new Error('This family member already has a calendar target.');
  }
  const calendarHref = text(input?.calendarHref);
  if (!calendarHref) throw new Error('The calendar is missing.');

  return {
    id: text(input?.id, 100),
    kind: 'member',
    memberId,
    name: text(input?.name, 200),
    calendarHref,
    enabled: input?.enabled !== false
  };
}

export function calendarTargetIdentity(baseUrl, calendarHref) {
  const url = new URL(calendarHref, `${String(baseUrl).replace(/\/+$/, '')}/`);
  return `${url.origin}${decodeURIComponent(url.pathname).replace(/\/+$/, '')}`;
}
