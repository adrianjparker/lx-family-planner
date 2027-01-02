// All interface texts. Static imports keep this file loadable outside Vite,
// for example in Node tests that import hooks.
import admin from './locales/en/admin.json' with { type: 'json' };
import adminCloud from './locales/en/adminCloud.json' with { type: 'json' };
import auth from './locales/en/auth.json' with { type: 'json' };
import board from './locales/en/board.json' with { type: 'json' };
import calendar from './locales/en/calendar.json' with { type: 'json' };
import chat from './locales/en/chat.json' with { type: 'json' };
import chrome from './locales/en/chrome.json' with { type: 'json' };
import common from './locales/en/common.json' with { type: 'json' };
import context from './locales/en/context.json' with { type: 'json' };
import dashboard from './locales/en/dashboard.json' with { type: 'json' };
import familyLife from './locales/en/familyLife.json' with { type: 'json' };
import familyMail from './locales/en/familyMail.json' with { type: 'json' };
import familyTree from './locales/en/familyTree.json' with { type: 'json' };
import meals from './locales/en/meals.json' with { type: 'json' };
import notifications from './locales/en/notifications.json' with { type: 'json' };
import profile from './locales/en/profile.json' with { type: 'json' };
import shared from './locales/en/shared.json' with { type: 'json' };
import shopping from './locales/en/shopping.json' with { type: 'json' };
import tasks from './locales/en/tasks.json' with { type: 'json' };
import widgets from './locales/en/widgets.json' with { type: 'json' };

export const resources = {
  en: {
    admin,
    adminCloud,
    auth,
    board,
    calendar,
    chat,
    chrome,
    common,
    context,
    dashboard,
    familyLife,
    familyMail,
    familyTree,
    meals,
    notifications,
    profile,
    shared,
    shopping,
    tasks,
    widgets
  }
};

export default resources;
