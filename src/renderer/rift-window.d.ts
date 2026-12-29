import type { RiftApi } from '../shared/contract';

declare global {
  interface Window {
    rift: RiftApi;
  }
}

export {};
