import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { resources } from './resources.js';

// This family hub is English only. i18next stays because every screen reads
// its texts and plural forms through it.
export const APP_LANGUAGE = 'en';

export async function initI18n() {
  await i18n.use(initReactI18next).init({
    resources,
    lng: APP_LANGUAGE,
    fallbackLng: APP_LANGUAGE,
    defaultNS: 'common',
    interpolation: {
      // React already escapes values.
      escapeValue: false
    },
    returnNull: false
  });
  return i18n;
}

export default i18n;
