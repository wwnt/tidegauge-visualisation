<template>
  <v-card class="pa-2 content-card">
    <v-data-table
      v-model="selected"
      :headers="headers"
      :items="applicants"
      :loading="loading"
      item-value="username"
      show-select
      :items-per-page-options="[5, 10, 15, 20]"
    >
      <template #top>
        <v-toolbar flat>
          <v-toolbar-title>{{ t('accountRequest.title') }}</v-toolbar-title>
          <v-spacer />
          <v-btn color="primary" variant="tonal" class="mr-2" prepend-icon="mdi-qrcode" @click="openQrDialog">
            {{ t('accountRequest.registrationCode') }}
          </v-btn>
          <v-btn
            color="primary"
            class="mr-2"
            :disabled="selected.length === 0"
            @click="approveUsers(selected)"
          >
            {{ t('accountRequest.markAllAgree') }}
          </v-btn>
          <v-btn
            color="error"
            :disabled="selected.length === 0"
            @click="confirmRejectUsers(selected)"
          >
            {{ t('accountRequest.markAllRefuse') }}
          </v-btn>
        </v-toolbar>
      </template>

      <template #[`item.actions`]="{ item }">
        <v-tooltip location="top">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-check"
              size="x-small"
              variant="text"
              color="success"
              @click="approveUsers([item.username])"
            />
          </template>
          {{ t('accountRequest.agree') }}
        </v-tooltip>

        <v-tooltip location="top">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-close"
              size="x-small"
              variant="text"
              color="error"
              @click="confirmRejectUsers([item.username])"
            />
          </template>
          {{ t('accountRequest.refuse') }}
        </v-tooltip>
      </template>
    </v-data-table>

    <v-dialog v-model="qrDialog" max-width="340">
      <v-card>
        <v-card-title>{{ t('accountRequest.registrationCode') }}</v-card-title>
        <v-card-text class="d-flex flex-column align-center">
          <img v-if="qrDataUrl" :src="qrDataUrl" width="260" height="260" alt="Registration QR" />
          <div class="text-caption text-medium-emphasis mt-2 text-center text-break">
            {{ registerUrl }}
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="qrDialog = false">{{ t('userconfig.close') }}</v-btn>
          <v-btn color="primary" variant="flat" prepend-icon="mdi-download" @click="downloadQr">
            {{ t('accountRequest.downloadQr') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import QRCode from 'qrcode';
import { delUsersApi, listUsersApi, passApplicationsApi } from '@/api/endpoints';
import { useStationStore } from '@/stores/station';
import { useNotifyStore } from '@/stores/notify';
import type { UserInfo } from '@/types/api';

const { t } = useI18n();
const stationStore = useStationStore();
const notify = useNotifyStore();

const loading = ref(false);
const applicants = ref<UserInfo[]>([]);
const selected = ref<string[]>([]);

const qrDialog = ref(false);
const qrDataUrl = ref('');
const registerUrl = computed(
  () => `${window.location.origin}${window.location.pathname}#/registered`,
);

const headers = computed(() => [
  { title: t('userconfig.username'), key: 'username', sortable: false },
  { title: t('userconfig.mail'), key: 'email' },
  { title: t('userconfig.operation'), key: 'actions', sortable: false },
]);

async function fetchApplicants(): Promise<void> {
  loading.value = true;
  selected.value = [];
  try {
    applicants.value = await listUsersApi(true);
    stationStore.pendingApplications = applicants.value.length;
  } catch {
    applicants.value = [];
  } finally {
    loading.value = false;
  }
}

async function openQrDialog(): Promise<void> {
  qrDialog.value = true;
  if (!qrDataUrl.value) {
    qrDataUrl.value = await QRCode.toDataURL(registerUrl.value, { width: 280, margin: 2 });
  }
}

function downloadQr(): void {
  if (!qrDataUrl.value) return;
  const a = document.createElement('a');
  a.href = qrDataUrl.value;
  a.download = `${t('accountRequest.registrationCode')}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

async function approveUsers(usernames: string[]): Promise<void> {
  if (usernames.length === 0) return;
  try {
    const res = await passApplicationsApi(usernames);
    if (res === 'ok') {
      notify.toast(t('accountRequest.agreeSuccess'), 'success');
      await fetchApplicants();
    } else {
      notify.toast(t('accountRequest.agreeFailed'), 'error');
    }
  } catch {
    notify.toast(t('accountRequest.agreeFailed'), 'error');
  }
}

async function confirmRejectUsers(usernames: string[]): Promise<void> {
  if (usernames.length === 0) return;
  const ok = await notify.confirm({
    title: t('accountRequest.refuseUserApply'),
    text: t('accountRequest.confirmRefuseUserApply'),
    confirmColor: 'error',
  });
  if (!ok) return;

  try {
    const res = await delUsersApi(usernames);
    if (res === 'ok') {
      notify.toast(t('accountRequest.refuseSuccess'), 'success');
      await fetchApplicants();
    } else {
      notify.toast(t('accountRequest.refuseFailed'), 'error');
    }
  } catch {
    notify.toast(t('accountRequest.refuseFailed'), 'error');
  }
}

onMounted(() => {
  fetchApplicants();
});
</script>

<style scoped>
.content-card {
  min-height: calc(100vh - 130px);
}
</style>
