import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { Role } from '@/types/api';

declare module 'vue-router' {
  interface RouteMeta {
    requireAuth?: boolean;
    minRole?: number;
  }
}

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: () => import('@/views/HomeView.vue'),
    meta: { requireAuth: true, minRole: Role.Normal },
    children: [
      {
        path: '',
        redirect: '/stationList',
      },
      {
        path: 'stationList',
        name: 'stationList',
        component: () => import('@/views/StationListView.vue'),
        meta: { requireAuth: true, minRole: Role.Normal },
      },
      {
        path: 'stationDetail/:id',
        name: 'stationDetail',
        component: () => import('@/views/StationDetailView.vue'),
        meta: { requireAuth: true, minRole: Role.Normal },
      },
      {
        path: 'history',
        name: 'history',
        component: () => import('@/views/HistoryView.vue'),
        meta: { requireAuth: true, minRole: Role.Normal },
      },
      {
        path: 'video',
        name: 'video',
        component: () => import('@/views/VideoView.vue'),
        meta: { requireAuth: true, minRole: Role.Normal },
      },
      {
        path: 'user',
        component: () => import('@/views/user/UserLayout.vue'),
        meta: { requireAuth: true, minRole: Role.Admin },
        children: [
          { path: '', redirect: '/user/manageUser' },
          {
            path: 'manageUser',
            name: 'manageUser',
            component: () => import('@/views/user/ManageUserView.vue'),
            meta: { requireAuth: true, minRole: Role.Admin },
          },
          {
            path: 'accountRequest',
            name: 'accountRequest',
            component: () => import('@/views/user/AccountRequestView.vue'),
            meta: { requireAuth: true, minRole: Role.Admin },
          },
        ],
      },
      {
        path: 'otherConfig',
        component: () => import('@/views/otherConfig/ConfigLayout.vue'),
        meta: { requireAuth: true, minRole: Role.Admin },
        children: [
          { path: '', redirect: '/otherConfig/sensor' },
          {
            path: 'sensor',
            name: 'sensor',
            component: () => import('@/views/otherConfig/SensorMaintenanceView.vue'),
            meta: { requireAuth: true, minRole: Role.Admin },
          },
          {
            path: 'dataSource',
            name: 'dataSource',
            component: () => import('@/views/otherConfig/DataSourceView.vue'),
            meta: { requireAuth: true, minRole: Role.Admin },
          },
        ],
      },
    ],
  },
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
  },
  {
    path: '/registered',
    name: 'registered',
    component: () => import('@/views/RegisterView.vue'),
  },
  {
    path: '/showData',
    name: 'bigScreen',
    component: () => import('@/views/bigScreen/BigScreenView.vue'),
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/stationList',
  },
];

const router = createRouter({
  history: createWebHashHistory(),
  routes,
});

router.beforeEach(async (to) => {
  const needsAuth = to.matched.some((record) => record.meta.requireAuth);
  if (!needsAuth) {
    return true;
  }

  const auth = useAuthStore();
  if (!auth.isAuthenticated) {
    return { path: '/login', query: { redirect: to.fullPath } };
  }

  if (!auth.loaded) {
    try {
      await auth.fetchUserInfo();
    } catch {
      auth.clearSession();
      return { path: '/login', query: { redirect: to.fullPath } };
    }
  }

  const requiredRole = Math.max(
    ...to.matched
      .map((record) => record.meta.minRole)
      .filter((r): r is number => typeof r === 'number'),
    Role.Normal,
  );
  if (auth.role < requiredRole) {
    return { path: '/stationList' };
  }

  return true;
});

export default router;
