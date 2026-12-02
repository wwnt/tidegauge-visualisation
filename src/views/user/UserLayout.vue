<template>
  <v-container fluid class="pa-4">
    <v-row>
      <v-col cols="12" md="3" lg="2">
        <v-card class="sidebar-card">
          <v-list nav density="comfortable" color="primary">
            <v-list-item
              prepend-icon="mdi-account-group"
              :title="t('userconfig.tabs.tab1')"
              to="/user/manageUser"
            />
            <v-list-item
              prepend-icon="mdi-account-clock"
              :title="t('userconfig.tabs.tab2')"
              to="/user/accountRequest"
            >
              <template #append>
                <v-badge
                  v-if="stationStore.pendingApplications > 0"
                  color="error"
                  :content="stationStore.pendingApplications"
                  inline
                />
              </template>
            </v-list-item>
          </v-list>
        </v-card>
      </v-col>
      <v-col cols="12" md="9" lg="10">
        <router-view />
      </v-col>
    </v-row>
  </v-container>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useStationStore } from '@/stores/station';

const { t } = useI18n();
const stationStore = useStationStore();

onMounted(() => {
  stationStore.fetchPendingApplications();
});
</script>

<style scoped>
.sidebar-card {
  min-height: calc(100vh - 130px);
}
</style>
