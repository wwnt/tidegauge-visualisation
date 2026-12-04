/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const component: DefineComponent<Record<string, any>, Record<string, any>, any>;
  export default component;
}

declare module 'echarts-gl';
declare module 'echarts-gl/charts' {
  import type { EChartsExtensionInstallRegisters } from 'echarts/core';
  export function Bar3DChart(registers: EChartsExtensionInstallRegisters): void;
}
declare module 'echarts-gl/components' {
  import type { EChartsExtensionInstallRegisters } from 'echarts/core';
  export function GlobeComponent(registers: EChartsExtensionInstallRegisters): void;
  export function Geo3DComponent(registers: EChartsExtensionInstallRegisters): void;
}
declare module 'world-atlas/countries-110m.json' {
  import type { Topology, GeometryCollection } from 'topojson-specification';
  const topology: Topology<{ countries: GeometryCollection<{ name: string }> }>;
  export default topology;
}
