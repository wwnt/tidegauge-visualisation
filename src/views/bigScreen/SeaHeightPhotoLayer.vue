<template>
  <div class="photo-layer pa-4 d-flex flex-column align-center">
    <div class="d-flex align-center flex-wrap ga-3 mb-3 w-100 justify-center">
      <v-btn
        :color="playing ? 'warning' : 'primary'"
        :prepend-icon="playing ? 'mdi-pause' : 'mdi-play'"
        @click="togglePlay"
      >
        {{ playing ? t('showData.photo.pauseBtn') : t('showData.photo.playBtn') }}
      </v-btn>
      <v-btn
        color="teal"
        prepend-icon="mdi-open-in-new"
        :href="commonConfig.reportUrl"
        target="_blank"
        rel="noopener"
      >
        {{ t('showData.photo.viewReport') }}
      </v-btn>
      <v-chip color="light-blue-lighten-3" variant="elevated" class="font-weight-bold">
        {{ currentSlide.label }}
      </v-chip>
    </div>

    <div class="photo-stage">
      <v-btn
        icon="mdi-chevron-left"
        variant="tonal"
        color="white"
        class="nav-btn nav-prev"
        @click="step(-1)"
      />
      <img
        :src="currentSlide.src"
        :alt="currentSlide.label"
        class="photo-img"
      />
      <v-btn
        icon="mdi-chevron-right"
        variant="tonal"
        color="white"
        class="nav-btn nav-next"
        @click="step(1)"
      />
    </div>

    <div class="slider-bar mt-3">
      <v-slider
        v-model="currentIndex"
        :min="0"
        :max="slides.length - 1"
        :step="1"
        color="amber"
        hide-details
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import commonConfig from '@/config/common';

interface SlideItem {
  year: number;
  month: number;
  src: string;
}

const props = defineProps<{
  active: boolean;
}>();

const { t } = useI18n();

const slides: SlideItem[] = [];
for (let y = commonConfig.seaHeightPhotoStartYear; y <= commonConfig.seaHeightPhotoEndYear; y++) {
  const maxMonth = y === commonConfig.seaHeightPhotoEndYear ? commonConfig.seaHeightPhotoLessMonths : 12;
  for (let m = 1; m <= maxMonth; m++) {
    const prefix = m < 10 ? `${y}0${m}` : `${y}${m}`;
    slides.push({
      year: y,
      month: m,
      src: `${commonConfig.seaHeightPhoto}${prefix}.png`,
    });
  }
}

const currentIndex = ref(0);
const playing = ref(false);
let playTimer: ReturnType<typeof setInterval> | null = null;

const currentSlide = computed(() => {
  const s = slides[currentIndex.value] || slides[0];
  return {
    src: s.src,
    label: `${s.year}-${s.month} ${t('showData.photo.seaLevel')}`,
  };
});

function preloadAhead(idx: number): void {
  for (let offset = 1; offset <= 2; offset++) {
    const target = slides[(idx + offset) % slides.length];
    if (target) {
      const img = new Image();
      img.src = target.src;
    }
  }
}

function step(delta: number): void {
  currentIndex.value = (currentIndex.value + delta + slides.length) % slides.length;
}

function stopPlay(): void {
  playing.value = false;
  if (playTimer !== null) {
    clearInterval(playTimer);
    playTimer = null;
  }
}

function togglePlay(): void {
  if (playing.value) {
    stopPlay();
    return;
  }
  playing.value = true;
  playTimer = setInterval(() => {
    step(1);
  }, 1000);
}

watch(currentIndex, (idx) => {
  if (props.active) {
    preloadAhead(idx);
  }
});

watch(
  () => props.active,
  (isActive) => {
    if (isActive) {
      preloadAhead(currentIndex.value);
    } else {
      stopPlay();
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  stopPlay();
});
</script>

<style scoped>
.photo-layer {
  height: calc(100vh - 80px);
  width: 100%;
  background: #000337;
}

.photo-stage {
  position: relative;
  flex: 1;
  width: 100%;
  max-width: 1100px;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.photo-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 6px;
}

.nav-btn {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
}

.nav-prev {
  left: 8px;
}

.nav-next {
  right: 8px;
}

.slider-bar {
  width: min(760px, 90%);
}
</style>
