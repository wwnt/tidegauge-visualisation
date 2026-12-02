<template>
  <v-container class="fill-height d-flex align-center justify-center bg-grey-lighten-4" fluid>
    <div class="lang-switch">
      <v-menu>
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
    </div>

    <v-card class="pa-6" width="100%" max-width="460" elevation="4" rounded="lg">
      <div class="d-flex align-center justify-center ga-3 mb-4">
        <img :src="faviconImg" height="44" alt="logo" />
        <span class="text-h5 font-weight-bold text-center">{{ t('systemName') }}</span>
      </div>

      <v-divider class="mb-6" />

      <v-form ref="formRef" @submit.prevent="handleLogin">
        <v-text-field
          v-model="form.username"
          :label="t('account.username')"
          prepend-inner-icon="mdi-account"
          :rules="[(v) => Boolean(v) || t('account.nameRules')]"
          autofocus
          autocomplete="username"
          class="mb-2"
        />
        <v-text-field
          v-model="form.password"
          :label="t('account.password')"
          prepend-inner-icon="mdi-lock"
          :type="showPassword ? 'text' : 'password'"
          :append-inner-icon="showPassword ? 'mdi-eye-off' : 'mdi-eye'"
          :rules="[(v) => Boolean(v) || t('account.pwsRules')]"
          autocomplete="current-password"
          class="mb-4"
          @click:append-inner="showPassword = !showPassword"
        />
        <v-btn
          type="submit"
          color="primary"
          size="large"
          block
          :loading="submitting"
        >
          {{ t('account.signIn') }}
        </v-btn>
      </v-form>
    </v-card>

    <v-dialog v-model="showPrivacyDialog" max-width="420" persistent>
      <v-card>
        <v-card-title>{{ t('login.authorizationTitle') }}</v-card-title>
        <v-card-text>{{ t('login.authorizationInfo') }}</v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn color="success" variant="flat" @click="acceptPrivacy">
            {{ t('login.agree') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useLocale } from 'vuetify';
import type { VForm } from 'vuetify/components';
import faviconImg from '@/assets/i/favicon.png';
import commonConfig, { type LocaleCode } from '@/config/common';
import { useAuthStore } from '@/stores/auth';
import { useNotifyStore } from '@/stores/notify';

const route = useRoute();
const router = useRouter();
const { t, locale } = useI18n();
const vuetifyLocale = useLocale();
const auth = useAuthStore();
const notify = useNotifyStore();

const formRef = ref<VForm | null>(null);
const showPassword = ref(false);
const submitting = ref(false);
const showPrivacyDialog = ref(false);

const form = ref({
  username: localStorage.getItem('username') || '',
  password: '',
});

onMounted(() => {
  const accepted =
    localStorage.getItem('privacyAccepted') === 'true' ||
    localStorage.getItem('unauthorized') === 'false';
  showPrivacyDialog.value = !accepted;
});

function acceptPrivacy(): void {
  showPrivacyDialog.value = false;
  localStorage.setItem('privacyAccepted', 'true');
  localStorage.setItem('unauthorized', 'false');
}

function changeLocale(code: LocaleCode): void {
  locale.value = code;
  vuetifyLocale.current.value = code;
  localStorage.setItem('lang', code);
}

async function handleLogin(): Promise<void> {
  const valid = await formRef.value?.validate();
  if (!valid?.valid) return;

  submitting.value = true;
  try {
    await auth.login(form.value.username.trim(), form.value.password);
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/stationList';
    await router.replace(redirect);
  } catch {
    notify.toast(t('login.invalidCredentials'), 'error');
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.lang-switch {
  position: absolute;
  top: 16px;
  right: 16px;
}
</style>
