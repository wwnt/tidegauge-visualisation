<template>
  <v-card class="pa-3 content-card">
    <v-row align="center" class="mb-2">
      <v-col cols="12" sm="4" md="3">
        <v-btn color="primary" prepend-icon="mdi-plus" @click="openCreateDialog">
          {{ t('sensorConfig.btn.newBtnName') }}
        </v-btn>
      </v-col>
      <v-spacer />
      <v-col cols="12" sm="6" md="4">
        <v-text-field
          v-model="search"
          :placeholder="t('sensorConfig.search')"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          hide-details
          clearable
        />
      </v-col>
    </v-row>

    <v-data-table
      :headers="headers"
      :items="rows"
      :search="search"
      :loading="loading"
      :items-per-page-options="[5, 10, 15, 25]"
    >
      <template #[`item.record`]="{ item }">
        <v-tooltip v-if="item.record.length > 80" location="top" max-width="400">
          <template #activator="{ props }">
            <span v-bind="props">{{ item.record.slice(0, 60) }}…</span>
          </template>
          {{ item.record }}
        </v-tooltip>
        <span v-else>{{ item.record }}</span>
      </template>

      <template #[`item.actions`]="{ item }">
        <v-tooltip location="top">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-pencil"
              size="x-small"
              variant="text"
              :disabled="item.disabled"
              @click="openEditDialog(item)"
            />
          </template>
          {{ t('sensorConfig.modify') }}
        </v-tooltip>
      </template>
    </v-data-table>

    <v-dialog v-model="dialog" max-width="520" persistent>
      <v-card>
        <v-card-title>
          {{ form.id ? t('sensorConfig.formTitleUpdate') : t('sensorConfig.formTitleNew') }}
        </v-card-title>
        <v-card-text>
          <v-form ref="formRef">
            <v-select
              v-model="form.stationId"
              :items="localStationOptions"
              item-title="title"
              item-value="value"
              :label="t('sensorConfig.form.deviceId')"
              :readonly="Boolean(form.id)"
              :rules="[requiredRule(t('sensorConfig.form.deviceId'))]"
              class="mb-2"
              @update:model-value="form.deviceName = ''"
            />
            <v-select
              v-model="form.deviceName"
              :items="deviceNameOptions"
              :label="t('sensorConfig.form.sensorName')"
              :readonly="Boolean(form.id)"
              :rules="[requiredRule(t('sensorConfig.form.sensorName'))]"
              class="mb-2"
            />
            <v-textarea
              v-model="form.record"
              :label="t('sensorConfig.form.textReason')"
              rows="4"
              counter="1000"
              clearable
              :rules="descriptionRules"
            />
          </v-form>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="dialog = false">{{ t('sensorConfig.btn.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" :loading="saving" @click="submitRecord">
            {{ t('sensorConfig.btn.submit') }}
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
import {
  createDeviceRecordApi,
  listDeviceRecordsApi,
  listDevicesApi,
  updateDeviceRecordApi,
} from '@/api/endpoints';
import { useStationStore } from '@/stores/station';
import { useNotifyStore } from '@/stores/notify';
import type { Device, DeviceRecord } from '@/types/api';
import { formatDateTime } from '@/utils/format';

interface RecordRow extends DeviceRecord {
  identifier: string;
  createdTimeString: string;
  updatedTimeString: string;
  disabled: boolean;
}

const { t } = useI18n();
const stationStore = useStationStore();
const notify = useNotifyStore();

const loading = ref(false);
const saving = ref(false);
const search = ref('');
const devices = ref<Device[]>([]);
const records = ref<DeviceRecord[]>([]);

const dialog = ref(false);
const formRef = ref<VForm | null>(null);
const form = ref({
  id: '',
  stationId: '',
  deviceName: '',
  record: '',
});

const headers = computed(() => [
  { title: t('sensorConfig.form.deviceId'), key: 'identifier' },
  { title: t('sensorConfig.form.sensorName'), key: 'device_name' },
  { title: t('sensorConfig.table.createdTime'), key: 'createdTimeString' },
  { title: t('sensorConfig.table.updatedTime'), key: 'updatedTimeString' },
  { title: t('sensorConfig.form.textReason'), key: 'record', sortable: false },
  { title: t('sensorConfig.table.operation'), key: 'actions', sortable: false },
]);

const rows = computed<RecordRow[]>(() =>
  records.value.map((rec) => {
    const station = stationStore.stationById.get(rec.station_id);
    return {
      ...rec,
      identifier: station?.identifier || rec.station_id,
      createdTimeString: formatDateTime(rec.created_at),
      updatedTimeString: formatDateTime(rec.updated_at),
      disabled: station ? station.upstream : true,
    };
  }),
);

const localStationOptions = computed(() =>
  stationStore.stations
    .filter((s) => !s.upstream)
    .map((s) => ({ title: `${s.identifier} (${s.name})`, value: s.id })),
);

const deviceNameOptions = computed(() =>
  devices.value
    .filter((d) => d.station_id === form.value.stationId)
    .map((d) => d.name),
);

function requiredRule(label: string) {
  return (v: string) => Boolean(v && v.trim()) || `${label}${t('sensorConfig.formValidate')}`;
}

const descriptionRules = computed(() => [
  requiredRule(t('sensorConfig.form.textReason')),
  (v: string) => (v && v.length <= 1000) || t('sensorConfig.charactersRestrictions'),
]);

async function loadData(): Promise<void> {
  loading.value = true;
  try {
    const [devList, recList] = await Promise.all([
      listDevicesApi(),
      listDeviceRecordsApi(),
      stationStore.stations.length === 0 ? stationStore.fetchStations() : Promise.resolve(),
    ]);
    devices.value = devList;
    records.value = recList;
  } catch {
    records.value = [];
  } finally {
    loading.value = false;
  }
}

function openCreateDialog(): void {
  form.value = { id: '', stationId: '', deviceName: '', record: '' };
  dialog.value = true;
  formRef.value?.resetValidation();
}

function openEditDialog(row: RecordRow): void {
  form.value = {
    id: row.id,
    stationId: row.station_id,
    deviceName: row.device_name,
    record: row.record,
  };
  dialog.value = true;
}

async function submitRecord(): Promise<void> {
  const valid = await formRef.value?.validate();
  if (!valid?.valid) return;

  saving.value = true;
  try {
    if (form.value.id) {
      await updateDeviceRecordApi(form.value.id, {
        record: form.value.record.trim(),
      });
    } else {
      await createDeviceRecordApi({
        station_id: form.value.stationId,
        device_name: form.value.deviceName,
        record: form.value.record.trim(),
      });
    }
    notify.toast(t('sensorConfig.tips.saveSuccess'), 'success');
    dialog.value = false;
    records.value = await listDeviceRecordsApi();
  } catch {
    notify.toast(t('sensorConfig.tips.saveFail'), 'error');
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<style scoped>
.content-card {
  min-height: calc(100vh - 130px);
}
</style>
