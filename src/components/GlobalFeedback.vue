<template>
  <div class="toast-stack">
    <v-snackbar
      v-for="item in notify.toasts"
      :key="item.id"
      :model-value="true"
      :color="item.color"
      :timeout="item.timeout"
      location="top right"
      @update:model-value="(val) => { if (!val) notify.dismissToast(item.id); }"
    >
      {{ item.text }}
      <template #actions>
        <v-btn icon="mdi-close" variant="text" size="small" @click="notify.dismissToast(item.id)" />
      </template>
    </v-snackbar>
  </div>

  <v-dialog
    :model-value="Boolean(notify.confirmState)"
    max-width="440"
    persistent
    @update:model-value="(val) => { if (!val) notify.resolveConfirm(false); }"
  >
    <v-card v-if="notify.confirmState">
      <v-card-title class="text-h6">{{ notify.confirmState.title }}</v-card-title>
      <v-card-text>{{ notify.confirmState.text }}</v-card-text>
      <v-card-actions>
        <v-spacer />
        <v-btn variant="text" @click="notify.resolveConfirm(false)">
          {{ notify.confirmState.cancelText || t('account.btn.cancel') }}
        </v-btn>
        <v-btn
          :color="notify.confirmState.confirmColor || 'primary'"
          variant="flat"
          @click="notify.resolveConfirm(true)"
        >
          {{ notify.confirmState.confirmText || t('account.btn.confirm') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useNotifyStore } from '@/stores/notify';

const { t } = useI18n();
const notify = useNotifyStore();
</script>
