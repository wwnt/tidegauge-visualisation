<template>
  <v-container fluid class="pa-4">
    <v-row>
      <v-col cols="12" md="3" lg="2">
        <v-card class="sidebar-card">
          <v-list nav density="comfortable" color="primary">
            <v-list-item
              prepend-icon="mdi-wrench-outline"
              :title="t('otherConfig.tabs.tab1')"
              to="/otherConfig/sensor"
            />
            <v-list-item
              prepend-icon="mdi-cloud-sync-outline"
              :title="t('otherConfig.tabs.tab2')"
              to="/otherConfig/dataSource"
            />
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
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
</script>

<style scoped>
.sidebar-card {
  min-height: calc(100vh - 130px);
}
</style>
