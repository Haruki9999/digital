/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_SENSOR_API_URL?: string;
  readonly VITE_CONTROL_API_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
