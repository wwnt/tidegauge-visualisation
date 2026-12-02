<template>
  <v-card class="pa-2 content-card">
    <v-data-table :headers="headers" :items="upstreams" :loading="loading" item-value="id">
      <template #top>
        <v-toolbar flat>
          <v-toolbar-title>{{ t('otherConfig.tabs.tab2') }}</v-toolbar-title>
          <v-spacer />
          <v-btn color="primary" prepend-icon="mdi-plus" @click="openCreateDialog">
            {{ t('userconfig.create') }}
          </v-btn>
        </v-toolbar>
      </template>

      <template #[`item.actions`]="{ item }">
        <v-tooltip location="top">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-pencil"
              size="x-small"
              variant="text"
              @click="openEditDialog(item)"
            />
          </template>
          {{ t('otherConfig.modify') }}
        </v-tooltip>

        <v-tooltip location="top">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-delete"
              size="x-small"
              variant="text"
              color="error"
              @click="confirmDeleteUpstream(item)"
            />
          </template>
          {{ t('otherConfig.delete') }}
        </v-tooltip>
      </template>
    </v-data-table>

    <v-dialog v-model="dialog" max-width="540" persistent>
      <v-card>
        <v-card-title>
          {{ form.id ? t('dataSource.editConfig') : t('dataSource.addConfig') }}
        </v-card-title>
        <v-card-text>
          <v-form ref="formRef">
            <v-text-field
              v-model="form.url"
              :label="t('dataSource.upstreamUrl')"
              :placeholder="t('dataSource.upstreamUrlPlaceholder')"
              :rules="[requiredRule(t('dataSource.upstreamUrl'))]"
              class="mb-2"
            />
            <v-text-field
              v-model="form.username"
              :label="t('dataSource.username')"
              :rules="[requiredRule(t('dataSource.username'))]"
              class="mb-2"
            />
            <v-text-field
              v-model="form.password"
              :label="t('dataSource.password')"
              type="password"
              :hint="form.id ? t('dataSource.passwordOptionalHint') : undefined"
              persistent-hint
              :rules="[
                (v) => Boolean(form.id) || Boolean(v) || `${t('dataSource.password')}${t('sensorConfig.formValidate')}`,
              ]"
            />
          </v-form>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dialog = false">{{ t('userconfig.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" :loading="saving" @click="saveUpstream">
            {{ t('userconfig.save') }}
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-card>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { VForm } from 'vuetify/components';
import { delUpstreamApi, editUpstreamApi, listUpstreamsApi } from '@/api/endpoints';
import { useNotifyStore } from '@/stores/notify';
import type { Upstream } from '@/types/api';

const { t } = useI18n();
const notify = useNotifyStore();

const loading = ref(false);
const saving = ref(false);
const upstreams = ref<Upstream[]>([]);

const dialog = ref(false);
const formRef = ref<VForm | null>(null);
const form = ref({
  id: 0,
  url: '',
  username: '',
  password: '',
});

const headers = computed(() => [
  { title: 'ID', key: 'id', width: 80 },
  { title: t('dataSource.upstreamUrl'), key: 'url' },
  { title: t('dataSource.username'), key: 'username' },
  { title: t('dataSource.operation'), key: 'actions', sortable: false, width: 120 },
]);

function requiredRule(label: string) {
  return (v: string) => Boolean(v && v.trim()) || `${label}${t('sensorConfig.formValidate')}`;
}

async function fetchUpstreams(): Promise<void> {
  loading.value = true;
  try {
    upstreams.value = await listUpstreamsApi();
  } catch {
    upstreams.value = [];
  } finally {
    loading.value = false;
  }
}

function openCreateDialog(): void {
  form.value = { id: 0, url: '', username: '', password: '' };
  dialog.value = true;
  formRef.value?.resetValidation();
}

function openEditDialog(item: Upstream): void {
  form.value = {
    id: item.id,
    url: item.url,
    username: item.username,
    password: '',
  };
  dialog.value = true;
}

async function saveUpstream(): Promise<void> {
  const valid = await formRef.value?.validate();
  if (!valid?.valid) return;

  saving.value = true;
  try {
    const res = await editUpstreamApi({
      id: form.value.id || undefined,
      url: form.value.url.trim(),
      username: form.value.username.trim(),
      password: form.value.password,
    });
    if (res === 'ok') {
      notify.toast(t('sensorConfig.tips.saveSuccess'), 'success');
      dialog.value = false;
      await fetchUpstreams();
    } else {
      notify.toast(t('sensorConfig.tips.saveFail'), 'error');
    }
  } catch {
    notify.toast(t('sensorConfig.tips.saveFail'), 'error');
  } finally {
    saving.value = false;
  }
}

async function confirmDeleteUpstream(item: Upstream): Promise<void> {
  const ok = await notify.confirm({
    title: t('dataSource.del'),
    text: `${t('dataSource.confirmDeluser')} (${item.url})`,
    confirmColor: 'error',
  });
  if (!ok) return;

  try {
    const res = await delUpstreamApi(item.id);
    if (res === 'ok') {
      notify.toast(t('dataSource.deleteSuccess'), 'success');
      await fetchUpstreams();
    } else {
      notify.toast(t('dataSource.deleteFail'), 'error');
    }
  } catch {
    notify.toast(t('dataSource.deleteFail'), 'error');
  }
}

onMounted(() => {
  fetchUpstreams();
});
</script>

<style scoped>
.content-card {
  min-height: calc(100vh - 130px);
}
</style>
