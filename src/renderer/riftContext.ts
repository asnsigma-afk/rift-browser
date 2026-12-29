import { createContext, useContext } from 'react';
import type { RiftRoute, RiftState } from '../shared/contract';

export interface RiftUi {
  state: RiftState;
  openRoute: (route: RiftRoute, newTab?: boolean) => void;
  openUrl: (url: string) => void;
  toggleAi: () => void;
  toast: (message: string) => void;
}

export const RiftContext = createContext<RiftUi | null>(null);

export function useRift(): RiftUi {
  const value = useContext(RiftContext);
  if (!value) throw new Error('Rift UI context is not available.');
  return value;
}
