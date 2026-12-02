import { computed, ref } from 'vue';
import { defineStore } from 'pinia';
import { getUserInfoApi, loginApi, logoutApi } from '@/api/endpoints';
import { Role, type UserInfo } from '@/types/api';

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(localStorage.getItem('token') || '');
  const refreshToken = ref<string>(localStorage.getItem('refresh_token') || '');
  const user = ref<UserInfo | null>(null);
  const loaded = ref(false);
  let inflightUserFetch: Promise<UserInfo> | null = null;

  const isAuthenticated = computed(() => Boolean(token.value));
  const role = computed(() => user.value?.role ?? Role.Normal);
  const isAdmin = computed(() => role.value >= Role.Admin);
  const isSuperAdmin = computed(() => role.value >= Role.SuperAdmin);
  const canLiveCamera = computed(() => isAdmin.value || Boolean(user.value?.live_camera));

  async function login(username: string, password: string): Promise<void> {
    const res = await loginApi(username, password);
    token.value = res.access_token;
    refreshToken.value = res.refresh_token || '';
    localStorage.setItem('token', token.value);
    if (refreshToken.value) {
      localStorage.setItem('refresh_token', refreshToken.value);
    } else {
      localStorage.removeItem('refresh_token');
    }
    localStorage.setItem('username', username);
    loaded.value = false;
    await fetchUserInfo(true);
  }

  async function fetchUserInfo(force = false): Promise<UserInfo> {
    if (!force && loaded.value && user.value) {
      return user.value;
    }
    if (inflightUserFetch) {
      return inflightUserFetch;
    }
    inflightUserFetch = getUserInfoApi()
      .then((info) => {
        user.value = info;
        loaded.value = true;
        localStorage.setItem('username', info.username);
        return info;
      })
      .finally(() => {
        inflightUserFetch = null;
      });
    return inflightUserFetch;
  }

  function updateLocalEmail(email: string): void {
    if (user.value) {
      user.value = { ...user.value, email };
    }
  }

  function clearSession(): void {
    token.value = '';
    refreshToken.value = '';
    user.value = null;
    loaded.value = false;
    localStorage.removeItem('token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('role');
    localStorage.removeItem('email');
    localStorage.removeItem('live_camera');
  }

  async function logout(): Promise<void> {
    const currentRefresh = refreshToken.value;
    try {
      if (token.value) {
        await logoutApi(currentRefresh);
      }
    } catch {
      // Clear local session even if server-side logout fails or token already expired.
    } finally {
      clearSession();
    }
  }

  return {
    token,
    refreshToken,
    user,
    loaded,
    isAuthenticated,
    role,
    isAdmin,
    isSuperAdmin,
    canLiveCamera,
    login,
    fetchUserInfo,
    updateLocalEmail,
    clearSession,
    logout,
  };
});
