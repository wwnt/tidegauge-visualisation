<template>
  <v-container class="fill-height d-flex align-center justify-center bg-grey-lighten-4" fluid>
    <v-card class="pa-6" width="100%" max-width="500" elevation="4" rounded="lg">
      <div class="text-h5 font-weight-bold text-center mb-4">
        {{ t('account.accountSignUp') }}
      </div>
      <v-divider class="mb-5" />

      <v-form ref="formRef" @submit.prevent="submitApplication">
        <v-text-field
          v-model="form.username"
          :label="t('userconfig.username')"
          :rules="[(v) => Boolean(v) || t('account.nameRules')]"
          class="mb-2"
          @update:model-value="(v) => (form.username = (v || '').toLowerCase())"
        />
        <v-text-field
          v-model="form.email"
          :label="t('userconfig.mail')"
          :rules="[
            (v) => Boolean(v) || t('userconfig.mailRequire'),
            (v) => /.+@.+\..+/.test(v) || t('userconfig.mailValid'),
          ]"
          class="mb-2"
        />
        <v-text-field
          v-model="form.password"
          :label="t('userconfig.password')"
          type="password"
          :rules="[(v) => Boolean(v) || t('account.pwsRules')]"
          class="mb-2"
        />
        <v-text-field
          v-model="confirmPassword"
          :label="t('userconfig.confirmPassword')"
          type="password"
          :rules="[
            (v) => Boolean(v) || t('userconfig.confirmPasswordRules'),
            (v) => v === form.password || t('userconfig.confirmPasswordRules'),
          ]"
          class="mb-4"
        />

        <div class="d-flex justify-space-between align-center">
          <v-btn variant="text" to="/login">
            {{ t('accountRequest.backToLogin') }}
          </v-btn>
          <v-btn type="submit" color="primary" variant="flat" :loading="submitting">
            {{ t('userconfig.save') }}
          </v-btn>
        </div>
      </v-form>
    </v-card>
  </v-container>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { VForm } from 'vuetify/components';
import { applyAccountApi } from '@/api/endpoints';
import { useNotifyStore } from '@/stores/notify';

const { t } = useI18n();
const notify = useNotifyStore();

const formRef = ref<VForm | null>(null);
const submitting = ref(false);
const confirmPassword = ref('');

const form = ref({
  username: '',
  email: '',
  password: '',
});

async function submitApplication(): Promise<void> {
  const valid = await formRef.value?.validate();
  if (!valid?.valid) return;

  submitting.value = true;
  try {
    const res = await applyAccountApi({
      username: form.value.username.trim().toLowerCase(),
      email: form.value.email.trim(),
      password: form.value.password,
    });
    if (res === 'ok') {
      notify.toast(t('userconfig.applicationSuccess'), 'success', 5000);
      form.value = { username: '', email: '', password: '' };
      confirmPassword.value = '';
      formRef.value?.resetValidation();
    } else {
      notify.toast(t('userconfig.applicationFailed'), 'error');
    }
  } catch {
    notify.toast(t('userconfig.applicationFailed'), 'error');
  } finally {
    submitting.value = false;
  }
}
</script>
