<template>
  <v-app>
    <router-view />
    <GlobalFeedback />
  </v-app>
</template>

<script setup lang="ts">
import GlobalFeedback from '@/components/GlobalFeedback.vue';
</script>
