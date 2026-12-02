<template>
  <v-app-bar color="primary" density="compact" class="header-row" dark>
    <v-app-bar-title class="font-weight-bold text-h6">
      {{ t('systemName') }}
    </v-app-bar-title>

    <template #extension>
      <v-tabs v-model="activeTab" bg-color="transparent" slider-color="amber-lighten-2">
        <v-tab value="/stationList" to="/stationList">
          {{ t('menu.stationList') }}
        </v-tab>
        <v-tab value="/stationDetail" to="/stationDetail/new">
          {{ t('menu.stationDetail') }}
        </v-tab>
        <v-tab value="/history" to="/history">
          {{ t('menu.historyData') }}
        </v-tab>
        <v-tab value="/video" to="/video">
          {{ t('menu.vedioQuery') }}
        </v-tab>
        <v-tab v-if="auth.isAdmin" value="/user" to="/user/manageUser">
          <v-badge
            color="error"
            dot
            :model-value="stationStore.pendingApplications > 0"
          >
            {{ t('menu.userManagement') }}
          </v-badge>
        </v-tab>
        <v-tab v-if="auth.isAdmin" value="/otherConfig" to="/otherConfig/sensor">
          {{ t('menu.otherConfig') }}
        </v-tab>
      </v-tabs>
    </template>

    <template #append>
      <v-tooltip location="bottom">
        <template #activator="{ props }">
          <v-icon
            v-bind="props"
            size="16"
            class="mr-2"
            :color="stationStore.wsConnected ? 'light-green-accent-2' : 'amber-lighten-2'"
          >
            {{ stationStore.wsConnected ? 'mdi-lan-connect' : 'mdi-lan-pending' }}
          </v-icon>
        </template>
        {{ stationStore.wsConnected ? t('home.wsOnline') : t('home.wsOffline') }}
      </v-tooltip>

      <v-tooltip v-if="auth.isAdmin" location="bottom">
        <template #activator="{ props }">
          <v-btn v-bind="props" icon="mdi-overscan" variant="text" to="/showData" />
        </template>
        {{ t('menu.bigScreen') }}
      </v-tooltip>

      <v-menu open-on-hover>
        <template #activator="{ props }">
          <v-btn v-bind="props" icon="mdi-translate" variant="text" />
        </template>
        <v-list density="compact">
          <v-list-item
            v-for="(label, code) in commonConfig.langs"
            :key="code"
            :active="locale === code"
            @click="changeLocale(code as LocaleCode)"
          >
            <v-list-item-title>{{ label }}</v-list-item-title>
          </v-list-item>
        </v-list>
      </v-menu>

      <v-btn icon variant="text" @click="showMsgDrawer = !showMsgDrawer">
        <v-badge
          color="error"
          :content="stationStore.unreadEventCount"
          :model-value="stationStore.unreadEventCount > 0"
          max="99"
        >
          <v-icon>mdi-bell-outline</v-icon>
        </v-badge>
      </v-btn>

      <v-menu>
        <template #activator="{ props }">
          <v-btn v-bind="props" icon="mdi-account" variant="text" />
        </template>
        <v-card min-width="240">
          <v-card-title class="text-subtitle-1">
            {{ t('account.account') }}: {{ auth.user?.username }}
          </v-card-title>
          <v-card-subtitle v-if="auth.user?.email" class="pb-2">
            {{ auth.user.email }}
          </v-card-subtitle>
          <v-divider />
          <v-card-actions>
            <v-btn variant="text" size="small" color="primary" @click="openAccountDialog">
              {{ t('account.editAccount') }}
            </v-btn>
            <v-spacer />
            <v-btn variant="text" size="small" color="error" @click="handleLogout">
              {{ t('account.logout') }}
            </v-btn>
          </v-card-actions>
        </v-card>
      </v-menu>

      <v-btn icon="mdi-information-outline" variant="text" @click="aboutDialog = true" />
    </template>
  </v-app-bar>

  <MessageCenterDrawer v-model="showMsgDrawer" />

  <v-dialog v-model="accountDialog" max-width="500">
    <v-card>
      <v-card-title>{{ t('account.editAccount') }}</v-card-title>
      <v-card-text>
        <v-form ref="accountFormRef">
          <v-text-field
            v-model="accountForm.email"
            :label="t('userconfig.mail')"
            :rules="emailRules"
            required
          />
          <v-text-field
            v-model="accountForm.password"
            :label="t('userconfig.password')"
            :hint="t('userconfig.passwordOptionalHint')"
            persistent-hint
            type="password"
          />
        </v-form>
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="accountDialog = false">{{ t('userconfig.cancel') }}</v-btn>
        <v-btn color="primary" variant="flat" :loading="savingAccount" @click="saveAccount">
          {{ t('userconfig.save') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-dialog v-model="aboutDialog" max-width="520">
    <v-card>
      <v-card-title>{{ t('home.aboutUs') }}</v-card-title>
      <v-card-text class="text-center">
        <div class="text-subtitle-1 mb-3">Powered by</div>
        <v-img :src="wuzhouLogo" max-height="180" contain />
      </v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="aboutDialog = false">{{ t('userconfig.close') }}</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-main>
    <router-view />
  </v-main>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useLocale } from 'vuetify';
import type { VForm } from 'vuetify/components';
import wuzhouLogo from '@/assets/wuzhou.png';
import commonConfig, { type LocaleCode } from '@/config/common';
import { editUserApi } from '@/api/endpoints';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';
import { useNotifyStore } from '@/stores/notify';
import MessageCenterDrawer from '@/components/MessageCenterDrawer.vue';

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const vuetifyLocale = useLocale();
const auth = useAuthStore();
const stationStore = useStationStore();
const notify = useNotifyStore();

const showMsgDrawer = ref(false);
const aboutDialog = ref(false);
const accountDialog = ref(false);
const savingAccount = ref(false);
const accountFormRef = ref<VForm | null>(null);
const accountForm = ref({
  email: '',
  password: '',
});

const activeTab = computed(() => {
  if (route.path.startsWith('/stationDetail')) return '/stationDetail';
  if (route.path.startsWith('/history')) return '/history';
  if (route.path.startsWith('/video')) return '/video';
  if (route.path.startsWith('/user')) return '/user';
  if (route.path.startsWith('/otherConfig')) return '/otherConfig';
  return '/stationList';
});

const emailRules = computed(() => [
  (v: string) => Boolean(v) || t('userconfig.mailRequire'),
  (v: string) => /.+@.+\..+/.test(v) || t('userconfig.mailValid'),
]);

const unsubStatus = stationStore.onStatusEvent((ev) => {
  const stationLabel = stationStore.stationName(ev.station_id, ev.identifier);
  const statusText = t(`status.${ev.status || 'NoStatus'}`);
  const detailSuffix = ev.detail ? ` (${ev.detail})` : '';
  const color = ev.status === 'Normal' ? 'success' : ev.status === 'Abnormal' ? 'warning' : 'error';
  if (!ev.item_name) {
    notify.toast(`${stationLabel} ${statusText}${detailSuffix}`, color);
  } else {
    notify.toast(`${stationLabel} · ${ev.item_name} ${statusText}${detailSuffix}`, color);
  }
});

onMounted(async () => {
  stationStore.connectGlobalWs();
  await Promise.allSettled([
    stationStore.fetchStations(),
    stationStore.fetchAllItems(),
    stationStore.fetchPendingApplications(),
  ]);
});

onUnmounted(() => {
  unsubStatus();
  stationStore.disconnectGlobalWs();
});

function changeLocale(code: LocaleCode): void {
  locale.value = code;
  vuetifyLocale.current.value = code;
  localStorage.setItem('lang', code);
}

function openAccountDialog(): void {
  accountForm.value = {
    email: auth.user?.email || '',
    password: '',
  };
  accountDialog.value = true;
}

async function saveAccount(): Promise<void> {
  const valid = await accountFormRef.value?.validate();
  if (!valid?.valid) return;
  savingAccount.value = true;
  try {
    const res = await editUserApi({
      username: auth.user?.username,
      email: accountForm.value.email,
      password: accountForm.value.password || undefined,
    });
    if (res === 'ok') {
      auth.updateLocalEmail(accountForm.value.email);
      notify.toast(t('userconfig.editSuccess'), 'success');
      accountDialog.value = false;
    } else {
      notify.toast(t('userconfig.editFailed'), 'error');
    }
  } catch {
    notify.toast(t('userconfig.editFailed'), 'error');
  } finally {
    savingAccount.value = false;
  }
}

async function handleLogout(): Promise<void> {
  stationStore.reset();
  await auth.logout();
  router.replace('/login');
}
</script>
