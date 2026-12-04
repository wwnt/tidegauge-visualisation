import 'vuetify/styles';
import { createVuetify } from 'vuetify';
import { en, pt, zhHans } from 'vuetify/locale';
import { detectInitialLocale } from '@/i18n';
import { appMdiSvgSet, mdiSvgAliases } from './icons';

export const vuetify = createVuetify({
  icons: {
    defaultSet: 'mdi',
    aliases: mdiSvgAliases,
    sets: {
      mdi: appMdiSvgSet,
    },
  },
  locale: {
    locale: detectInitialLocale(),
    fallback: 'en',
    messages: {
      zhHans,
      en,
      pt,
    },
  },
  theme: {
    defaultTheme: 'light',
    themes: {
      light: {
        colors: {
          primary: '#1976D2',
          secondary: '#424242',
          accent: '#82B1FF',
          error: '#FF5252',
          info: '#2196F3',
          success: '#4CAF50',
          warning: '#FB8C00',
        },
      },
    },
  },
  defaults: {
    VBtn: {
      variant: 'elevated',
    },
    VTextField: {
      density: 'comfortable',
      variant: 'outlined',
    },
    VSelect: {
      density: 'comfortable',
      variant: 'outlined',
    },
    VAutocomplete: {
      density: 'comfortable',
      variant: 'outlined',
    },
    VTextarea: {
      variant: 'outlined',
    },
  },
});

export default vuetify;
