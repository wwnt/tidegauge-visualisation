import { createApp } from 'vue';
import { createPinia } from 'pinia';
import 'leaflet/dist/leaflet.css';
import App from './App.vue';
import router from './router';
import vuetify from './plugins/vuetify';
import '@/styles/main.css';
import i18n from './i18n';
import { registerUnauthorizedHandler } from './api/http';
import { useAuthStore } from './stores/auth';
import { useStationStore } from './stores/station';
import { useNotifyStore } from './stores/notify';

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);
app.use(vuetify);
app.use(i18n);

let redirectingToLogin = false;
function handleUnauthorized(): void {
  const auth = useAuthStore();
  const stationStore = useStationStore();
  const notify = useNotifyStore();
  auth.clearSession();
  stationStore.reset();
  if (!redirectingToLogin && router.currentRoute.value.path !== '/login') {
    redirectingToLogin = true;
    notify.toast(i18n.global.t('account.authFailed'), 'error');
    router
      .replace({
        path: '/login',
        query: { redirect: router.currentRoute.value.fullPath },
      })
      .finally(() => {
        redirectingToLogin = false;
      });
  }
}

registerUnauthorizedHandler(handleUnauthorized);
useStationStore().setWsUnauthorizedHandler(handleUnauthorized);

app.mount('#app');
