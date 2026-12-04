<template>
  <v-card class="pa-2 content-card">
    <v-data-table
      :headers="headers"
      :items="users"
      :loading="loading"
      item-value="username"
      :items-per-page-options="[5, 10, 15, 20]"
    >
      <template #top>
        <v-toolbar flat>
          <v-toolbar-title>{{ t('userconfig.title') }}</v-toolbar-title>
          <v-spacer />
          <v-btn color="primary" prepend-icon="mdi-plus" @click="openCreateDialog">
            {{ t('userconfig.create') }}
          </v-btn>
        </v-toolbar>
      </template>

      <template #[`item.role`]="{ item }">
        <v-chip size="small" :color="roleChipColor(item.role)" variant="tonal">
          {{ roleLabel(item.role) }}
        </v-chip>
      </template>

      <template #[`item.actions`]="{ item }">
        <v-tooltip location="top">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-eye"
              size="x-small"
              variant="text"
              @click="openViewPermissions(item)"
            />
          </template>
          {{ t('userconfig.check') }}
        </v-tooltip>

        <v-tooltip location="top">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-pencil"
              size="x-small"
              variant="text"
              :disabled="item.role >= Role.SuperAdmin"
              @click="openEditDialog(item)"
            />
          </template>
          {{ t('userconfig.edit_user') }}
        </v-tooltip>

        <v-tooltip location="top">
          <template #activator="{ props }">
            <v-btn
              v-bind="props"
              icon="mdi-delete"
              size="x-small"
              variant="text"
              color="error"
              :disabled="item.role >= Role.SuperAdmin"
              @click="confirmDeleteUser(item)"
            />
          </template>
          {{ t('userconfig.delete') }}
        </v-tooltip>
      </template>
    </v-data-table>

    <!-- View Permissions Dialog -->
    <v-dialog v-model="permDialog" max-width="580">
      <v-card>
        <v-card-title>{{ permDialogTitle }}</v-card-title>
        <v-card-text class="tree-scroll">
          <v-progress-linear v-if="loadingPermView" indeterminate color="primary" />
          <v-treeview
            v-else-if="permViewTree.length > 0"
            :items="permViewTree"
            item-value="id"
            item-title="title"
            density="compact"
            open-all
          />
          <div v-else class="text-medium-emphasis py-4 text-center">
            {{ t('userconfig.noPermission') }}
          </div>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="permDialog = false">{{ t('userconfig.close') }}</v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>

    <!-- Create / Edit User Dialog -->
    <v-dialog v-model="editDialog" max-width="640" persistent>
      <v-card>
        <v-card-title>
          {{ editMode === 'create' ? t('userconfig.create_user') : t('userconfig.edit_user') }}
        </v-card-title>
        <v-card-text class="dialog-scroll">
          <v-form ref="formRef">
            <v-row dense>
              <v-col cols="12" sm="6">
                <v-text-field
                  v-model="form.username"
                  :label="t('userconfig.username')"
                  :disabled="editMode === 'edit'"
                  :rules="[(v) => Boolean(v) || t('account.nameRules')]"
                  @update:model-value="(v) => (form.username = (v || '').toLowerCase())"
                />
              </v-col>
              <v-col cols="12" sm="6">
                <v-select
                  v-model="form.role"
                  :items="roleOptions"
                  item-title="title"
                  item-value="value"
                  item-props="props"
                  :label="t('userconfig.group')"
                  :disabled="form.role >= Role.SuperAdmin"
                  :rules="[(v) => v !== null && v !== undefined || t('userconfig.groupRules')]"
                />
              </v-col>
              <v-col cols="12">
                <v-text-field
                  v-model="form.email"
                  :label="t('userconfig.mail')"
                  :rules="[
                    (v) => Boolean(v) || t('userconfig.mailRequire'),
                    (v) => /.+@.+\..+/.test(v) || t('userconfig.mailValid'),
                  ]"
                />
              </v-col>
              <v-col cols="12">
                <v-text-field
                  v-model="form.password"
                  :label="t('userconfig.password')"
                  type="password"
                  :hint="editMode === 'edit' ? t('userconfig.passwordOptionalHint') : undefined"
                  persistent-hint
                  :rules="[
                    (v) => editMode === 'edit' || Boolean(v) || t('account.pwsRules'),
                  ]"
                />
              </v-col>

              <template v-if="form.role === Role.Normal">
                <v-col cols="12" class="mt-2">
                  <div class="text-subtitle-2 mb-1">{{ t('userconfig.data_permission') }}</div>
                  <v-sheet border rounded class="tree-box pa-2">
                    <v-treeview
                      v-if="itemTree.length > 0"
                      v-model:selected="selectedItemKeys"
                      :items="itemTree"
                      item-value="id"
                      item-title="title"
                      selectable
                      select-strategy="leaf"
                      density="compact"
                    />
                    <div v-else class="text-caption text-medium-emphasis pa-2">
                      {{ t('userconfig.noPermission') }}
                    </div>
                  </v-sheet>
                </v-col>

                <v-col cols="12" class="mt-2">
                  <div class="text-subtitle-2 mb-1">{{ t('userconfig.cameraPermissions') }}</div>
                  <v-sheet border rounded class="tree-box pa-2">
                    <v-treeview
                      v-if="cameraTree.length > 0"
                      v-model:selected="selectedCameraKeys"
                      :items="cameraTree"
                      item-value="id"
                      item-title="title"
                      selectable
                      select-strategy="leaf"
                      density="compact"
                    />
                    <div v-else class="text-caption text-medium-emphasis pa-2">
                      {{ t('userconfig.noPermission') }}
                    </div>
                  </v-sheet>
                </v-col>

                <v-col cols="12">
                  <v-switch
                    v-model="form.live_camera"
                    :label="t('userconfig.snapshotPermissions')"
                    color="primary"
                    hide-details
                  />
                </v-col>
              </template>
            </v-row>
          </v-form>
        </v-card-text>
        <v-card-actions>
          <v-spacer />
          <v-btn variant="text" @click="editDialog = false">{{ t('userconfig.cancel') }}</v-btn>
          <v-btn color="primary" variant="flat" :loading="saving" @click="saveUser">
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
import {
  createUserApi,
  delUserApi,
  editCameraPermissionsApi,
  editPermissionsApi,
  listCameraPermissionsApi,
  listPermissionsApi,
  listUsersApi,
  updateUserApi,
} from '@/api/endpoints';
import { useAuthStore } from '@/stores/auth';
import { useStationStore } from '@/stores/station';
import { useNotifyStore } from '@/stores/notify';
import { Role, type Item, type PermissionMap, type UserInfo } from '@/types/api';

interface TreeNode {
  id: string;
  title: string;
  children?: TreeNode[];
}

const KEY_SEP = '::';

const { t } = useI18n();
const auth = useAuthStore();
const stationStore = useStationStore();
const notify = useNotifyStore();

const loading = ref(false);
const saving = ref(false);
const users = ref<UserInfo[]>([]);

const permDialog = ref(false);
const permDialogTitle = ref('');
const loadingPermView = ref(false);
const permViewTree = ref<TreeNode[]>([]);

const editDialog = ref(false);
const editMode = ref<'create' | 'edit'>('create');
const formRef = ref<VForm | null>(null);
const form = ref({
  username: '',
  email: '',
  password: '',
  role: Role.Normal as number,
  live_camera: false,
});
const selectedItemKeys = ref<string[]>([]);
const selectedCameraKeys = ref<string[]>([]);

const headers = computed(() => [
  { title: t('userconfig.username'), key: 'username', sortable: false },
  { title: t('userconfig.mail'), key: 'email' },
  { title: t('userconfig.group'), key: 'role' },
  { title: t('userconfig.operation'), key: 'actions', sortable: false },
]);

const roleOptions = computed(() => [
  { title: t('userconfig.user'), value: Role.Normal, props: { disabled: false } },
  { title: t('userconfig.admin'), value: Role.Admin, props: { disabled: false } },
  { title: t('userconfig.superAdmin'), value: Role.SuperAdmin, props: { disabled: true } },
]);

function roleLabel(role: number): string {
  if (role >= Role.SuperAdmin) return t('userconfig.superAdmin');
  if (role >= Role.Admin) return t('userconfig.admin');
  return t('userconfig.user');
}

function roleChipColor(role: number): string {
  if (role >= Role.SuperAdmin) return 'deep-purple';
  if (role >= Role.Admin) return 'primary';
  return 'teal';
}

function buildItemTree(items: Item[]): TreeNode[] {
  const stationMap = new Map<string, Map<string, Item[]>>();
  for (const it of items) {
    let devMap = stationMap.get(it.station_id);
    if (!devMap) {
      devMap = new Map();
      stationMap.set(it.station_id, devMap);
    }
    const devName = it.device_name || 'default';
    const list = devMap.get(devName) || [];
    list.push(it);
    devMap.set(devName, list);
  }

  const nodes: TreeNode[] = [];
  for (const [stationId, devMap] of stationMap.entries()) {
    const devNodes: TreeNode[] = [];
    for (const [devName, list] of devMap.entries()) {
      devNodes.push({
        id: `dev${KEY_SEP}${stationId}${KEY_SEP}${devName}`,
        title: devName,
        children: list.map((it) => ({
          id: `item${KEY_SEP}${stationId}${KEY_SEP}${it.name}`,
          title: it.name,
        })),
      });
    }
    nodes.push({
      id: `st${KEY_SEP}${stationId}`,
      title: stationStore.stationName(stationId),
      children: devNodes,
    });
  }
  return nodes;
}

const itemTree = computed<TreeNode[]>(() => buildItemTree(stationStore.items));

const cameraTree = computed<TreeNode[]>(() => {
  const nodes: TreeNode[] = [];
  for (const st of stationStore.stations) {
    if (!Array.isArray(st.cameras) || st.cameras.length === 0) continue;
    nodes.push({
      id: `camst${KEY_SEP}${st.id}`,
      title: st.name,
      children: st.cameras.map((cam) => ({
        id: `cam${KEY_SEP}${st.id}${KEY_SEP}${cam}`,
        title: cam,
      })),
    });
  }
  return nodes;
});

function keysToPermissionMap(keys: string[], prefix: 'item' | 'cam'): PermissionMap {
  const scopes: PermissionMap = {};
  const expectedPrefix = `${prefix}${KEY_SEP}`;
  for (const key of keys) {
    if (!key.startsWith(expectedPrefix)) continue;
    const rest = key.slice(expectedPrefix.length);
    const sepIdx = rest.indexOf(KEY_SEP);
    if (sepIdx <= 0) continue;
    const stationId = rest.slice(0, sepIdx);
    const name = rest.slice(sepIdx + KEY_SEP.length);
    if (!scopes[stationId]) scopes[stationId] = [];
    scopes[stationId].push(name);
  }
  return scopes;
}

function permissionMapToKeys(scopes: PermissionMap, prefix: 'item' | 'cam'): string[] {
  const keys: string[] = [];
  for (const [stationId, names] of Object.entries(scopes)) {
    for (const name of names || []) {
      keys.push(`${prefix}${KEY_SEP}${stationId}${KEY_SEP}${name}`);
    }
  }
  return keys;
}

async function fetchUsers(): Promise<void> {
  loading.value = true;
  try {
    const all = await listUsersApi(false);
    users.value = all.filter((u) => u.username !== auth.user?.username);
  } catch {
    users.value = [];
  } finally {
    loading.value = false;
  }
}

async function openViewPermissions(user: UserInfo): Promise<void> {
  permDialogTitle.value = `${user.username} · ${t('userconfig.check')}`;
  permDialog.value = true;
  if (user.role >= Role.Admin) {
    permViewTree.value = buildItemTree(stationStore.items);
    return;
  }
  loadingPermView.value = true;
  try {
    const scopes = await listPermissionsApi(user.username);
    const permitted = stationStore.items.filter((it) =>
      (scopes[it.station_id] || []).includes(it.name),
    );
    permViewTree.value = buildItemTree(permitted);
  } catch {
    permViewTree.value = [];
  } finally {
    loadingPermView.value = false;
  }
}

function openCreateDialog(): void {
  editMode.value = 'create';
  form.value = {
    username: '',
    email: '',
    password: '',
    role: Role.Normal,
    live_camera: false,
  };
  selectedItemKeys.value = [];
  selectedCameraKeys.value = [];
  editDialog.value = true;
  formRef.value?.resetValidation();
}

async function openEditDialog(user: UserInfo): Promise<void> {
  editMode.value = 'edit';
  form.value = {
    username: user.username,
    email: user.email,
    password: '',
    role: user.role,
    live_camera: Boolean(user.live_camera),
  };
  selectedItemKeys.value = [];
  selectedCameraKeys.value = [];
  editDialog.value = true;

  if (user.role === Role.Normal) {
    const [itemScopes, camScopes] = await Promise.all([
      listPermissionsApi(user.username).catch(() => ({})),
      listCameraPermissionsApi(user.username).catch(() => ({})),
    ]);
    selectedItemKeys.value = permissionMapToKeys(itemScopes, 'item');
    selectedCameraKeys.value = permissionMapToKeys(camScopes, 'cam');
  }
}

async function saveUser(): Promise<void> {
  const valid = await formRef.value?.validate();
  if (!valid?.valid) return;

  saving.value = true;
  try {
    const isAdminRole = form.value.role >= Role.Admin;
    const uname = form.value.username.trim().toLowerCase();
    if (editMode.value === 'create') {
      await createUserApi({
        username: uname,
        email: form.value.email.trim(),
        password: form.value.password,
        role: form.value.role,
        live_camera: isAdminRole ? true : form.value.live_camera,
      });
    } else {
      await updateUserApi(uname, {
        email: form.value.email.trim(),
        password: form.value.password || undefined,
        role: form.value.role,
        live_camera: isAdminRole ? true : form.value.live_camera,
      });
    }

    if (form.value.role === Role.Normal) {
      await Promise.all([
        editPermissionsApi(uname, keysToPermissionMap(selectedItemKeys.value, 'item')),
        editCameraPermissionsApi(uname, keysToPermissionMap(selectedCameraKeys.value, 'cam')),
      ]);
    }

    notify.toast(
      editMode.value === 'create' ? t('account.createSuccess') : t('userconfig.editSuccess'),
      'success',
    );
    editDialog.value = false;
    await fetchUsers();
  } catch {
    notify.toast(
      editMode.value === 'create' ? t('account.create_error') : t('userconfig.editFailed'),
      'error',
    );
  } finally {
    saving.value = false;
  }
}

async function confirmDeleteUser(user: UserInfo): Promise<void> {
  const ok = await notify.confirm({
    title: t('account.delUser'),
    text: `${t('account.confirmDelUser')} (${user.username})`,
    confirmColor: 'error',
  });
  if (!ok) return;

  try {
    await delUserApi(user.username);
    notify.toast(t('account.deleteSuccess'), 'success');
    await fetchUsers();
  } catch {
    notify.toast(t('userconfig.editFailed'), 'error');
  }
}

onMounted(async () => {
  await Promise.all([
    fetchUsers(),
    stationStore.stations.length === 0 ? stationStore.fetchStations() : Promise.resolve(),
    stationStore.items.length === 0 ? stationStore.fetchAllItems() : Promise.resolve(),
  ]);
});
</script>

<style scoped>
.content-card {
  min-height: calc(100vh - 130px);
}

.dialog-scroll {
  max-height: 70vh;
  overflow-y: auto;
}

.tree-box {
  max-height: 220px;
  overflow-y: auto;
}

.tree-scroll {
  max-height: 60vh;
  overflow-y: auto;
}
</style>
