<template>
  <v-container fluid class="pa-4">
    <v-row>
      <v-col cols="12" md="3" lg="2">
        <v-card class="pa-4">
          <v-form ref="formRef" @submit.prevent="fetchSnapshots">
            <v-select
              v-model="selectedStationId"
              :items="stationOptions"
              item-title="title"
              item-value="value"
              :label="t('historyData.form.stationName')"
              :rules="[(v) => Boolean(v) || t('historyData.stationNameRequire')]"
              class="mb-2"
              @update:model-value="onStationChange"
            />

            <v-select
              v-model="selectedCamera"
              :items="cameraOptions"
              :label="t('historyData.form.cameraName')"
              :rules="[(v) => Boolean(v) || t('historyData.cameraNameRequire')]"
              class="mb-2"
              @update:model-value="onCameraChange"
            />

            <v-select
              v-model="queryMode"
              :items="modeOptions"
              item-title="title"
              item-value="value"
              item-props="props"
              :label="t('historyData.form.selectType')"
              class="mb-4"
            />

            <v-btn type="submit" color="primary" block :loading="loading">
              {{ t('historyData.btn.query') }}
            </v-btn>
          </v-form>
        </v-card>
      </v-col>

      <v-col cols="12" md="9" lg="10">
        <v-card class="pa-4 gallery-card" :loading="loading">
          <div
            v-if="images.length === 0 && !loading"
            class="d-flex flex-column align-center justify-center text-medium-emphasis empty-gallery"
          >
            <v-icon size="56" class="mb-2">mdi-camera-outline</v-icon>
            <div>{{ t('video.noImages') }}</div>
          </div>

          <v-row v-else>
            <v-col v-for="(img, idx) in images" :key="idx" cols="12" sm="6" md="4" lg="3">
              <v-card variant="outlined">
                <v-img
                  :src="img.src"
                  height="200"
                  cover
                  class="align-end cursor-pointer"
                  gradient="to bottom, rgba(0,0,0,.05), rgba(0,0,0,.55)"
                  @click="openPreview(idx)"
                >
                  <v-card-title class="text-white text-subtitle-2">
                    {{ img.title }}
                  </v-card-title>
                </v-img>
                <v-card-actions>
                  <v-spacer />
                  <v-btn
                    icon="mdi-download"
                    size="small"
                    variant="text"
                    @click="downloadImage(img.src, img.title)"
                  />
                  <v-btn
                    icon="mdi-eye"
                    size="small"
                    variant="text"
                    @click="openPreview(idx)"
                  />
                </v-card-actions>
              </v-card>
            </v-col>
          </v-row>
        </v-card>
      </v-col>
    </v-row>

    <v-dialog v-model="previewDialog" max-width="920">
      <v-card>
        <v-toolbar density="compact">
          <v-toolbar-title>{{ images[previewIndex]?.title }}</v-toolbar-title>
          <v-spacer />
          <v-btn icon="mdi-close" variant="text" @click="previewDialog = false" />
        </v-toolbar>
        <v-carousel v-model="previewIndex" height="560" hide-delimiters show-arrows="hover">
          <v-carousel-item v-for="(img, idx) in images" :key="idx">
            <v-img :src="img.src" height="560" contain class="bg-black" />
          </v-carousel-item>
        </v-carousel>
      </v-card>
    </v-dialog>
  </v-container>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { VForm } from 'vuetify/components';
import {
  getCameraLatestSnapshotApi,
  getCameraLiveSnapshotApi,
  listCameraPermissionsApi,
} from '@/api/endpoints';
import { ApiError } from '@/api/http';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';
import { useNotifyStore } from '@/stores/notify';
import type { PermissionMap } from '@/types/api';
import { formatDateTime } from '@/utils/format';
import { sanitizeFilename } from '@/utils/units';

interface GalleryImage {
  src: string;
  title: string;
  isBlobUrl: boolean;
}

const { t } = useI18n();
const auth = useAuthStore();
const stationStore = useStationStore();
const notify = useNotifyStore();

const formRef = ref<VForm | null>(null);
const cameraPerms = ref<PermissionMap>({});
const selectedStationId = ref<string | null>(null);
const selectedCamera = ref<string | null>(null);
const queryMode = ref<1 | 2>(1);
const loading = ref(false);
const images = ref<GalleryImage[]>([]);
const previewDialog = ref(false);
const previewIndex = ref(0);

const stationOptions = computed(() => {
  if (auth.canLiveCamera) {
    return stationStore.stations
      .filter((s) => Array.isArray(s.cameras) && s.cameras.length > 0)
      .map((s) => ({ title: s.name, value: s.id }));
  }
  return Object.keys(cameraPerms.value)
    .filter((sid) => (cameraPerms.value[sid] || []).length > 0)
    .map((sid) => {
      const station = stationStore.stationById.get(sid);
      return station ? { title: station.name, value: station.id } : null;
    })
    .filter((v): v is { title: string; value: string } => v !== null);
});

const cameraOptions = computed(() => {
  if (!selectedStationId.value) return [];
  if (auth.canLiveCamera) {
    return stationStore.stationById.get(selectedStationId.value)?.cameras || [];
  }
  return cameraPerms.value[selectedStationId.value] || [];
});

const canLatestForSelectedCamera = computed(() => {
  if (auth.isAdmin) return true;
  if (!selectedStationId.value || !selectedCamera.value) return false;
  return (cameraPerms.value[selectedStationId.value] || []).includes(selectedCamera.value);
});

const modeOptions = computed(() => [
  {
    title: t('video.realTime'),
    value: 1,
    props: { disabled: !auth.canLiveCamera },
  },
  {
    title: t('video.show9images'),
    value: 2,
    props: { disabled: !canLatestForSelectedCamera.value },
  },
]);

function revokeBlobUrls(): void {
  for (const img of images.value) {
    if (img.isBlobUrl) {
      URL.revokeObjectURL(img.src);
    }
  }
}

function onStationChange(): void {
  selectedCamera.value = null;
}

function onCameraChange(): void {
  if (!auth.canLiveCamera && canLatestForSelectedCamera.value) {
    queryMode.value = 2;
  } else if (auth.canLiveCamera && !canLatestForSelectedCamera.value) {
    queryMode.value = 1;
  }
}

async function fetchSnapshots(): Promise<void> {
  const valid = await formRef.value?.validate();
  if (!valid?.valid || !selectedStationId.value || !selectedCamera.value) return;

  loading.value = true;
  revokeBlobUrls();
  images.value = [];

  try {
    if (queryMode.value === 1) {
      const blob = await getCameraLiveSnapshotApi(selectedStationId.value, selectedCamera.value);
      if (!blob || blob.size === 0) {
        notify.toast(t('video.connect_error'), 'error');
        return;
      }
      const objectUrl = URL.createObjectURL(blob);
      images.value = [
        {
          src: objectUrl,
          title: formatDateTime(new Date()),
          isBlobUrl: true,
        },
      ];
    } else {
      const list = await getCameraLatestSnapshotApi(selectedStationId.value, selectedCamera.value);
      if (list.length === 0) {
        notify.toast(t('video.connect_error'), 'error');
        return;
      }
      images.value = list.map((entry) => ({
        src: `data:image/jpeg;base64,${entry.img}`,
        title: formatDateTime(entry.millisecond),
        isBlobUrl: false,
      }));
    }
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) {
      notify.toast(t('stationDetail.tips.noAuth'), 'error');
    } else {
      notify.toast(t('video.connect_error'), 'error');
    }
  } finally {
    loading.value = false;
  }
}

function openPreview(index: number): void {
  previewIndex.value = index;
  previewDialog.value = true;
}

function downloadImage(src: string, title: string): void {
  const a = document.createElement('a');
  a.href = src;
  a.download = `${sanitizeFilename(`img_${title}`)}.jpg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

onMounted(async () => {
  if (stationStore.stations.length === 0) {
    await stationStore.fetchStations();
  }
  if (!auth.isAdmin) {
    try {
      cameraPerms.value = await listCameraPermissionsApi(auth.user?.username);
    } catch {
      cameraPerms.value = {};
    }
    if (!auth.canLiveCamera) {
      queryMode.value = 2;
    }
  }
});

onBeforeUnmount(() => {
  revokeBlobUrls();
});
</script>

<style scoped>
.gallery-card {
  min-height: calc(100vh - 130px);
}

.empty-gallery {
  height: 460px;
}

.cursor-pointer {
  cursor: pointer;
}
</style>
