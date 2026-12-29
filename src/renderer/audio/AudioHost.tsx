import { useEffect, useRef } from 'react';
import type { RiftState } from '../../shared/contract';
import { disposeEngine, playUiClick, updateEngine, getAnalyser, getAnalyserData } from './engine';

export interface AudioHostProps {
  state: RiftState;
  cloaked: boolean;
}

export { getAnalyser, getAnalyserData };

export function AudioHost({ state, cloaked }: AudioHostProps) {
  const latest = useRef({ state, cloaked });
  latest.current = { state, cloaked };
  const audio = state.audio;
  const audible = state.tabs.tabs.some((tab) => tab.audible);

  useEffect(() => {
    const gesture = () => {
      const cur = latest.current;
      updateEngine(cur.state.audio, cur.state.tabs.tabs.some((tab) => tab.audible), cur.cloaked);
    };
    window.addEventListener('pointerdown', gesture, true);
    window.addEventListener('keydown', gesture, true);
    return () => {
      window.removeEventListener('pointerdown', gesture, true);
      window.removeEventListener('keydown', gesture, true);
    };
  }, []);

  useEffect(() => {
    updateEngine(audio, audible, cloaked);
  }, [
    audio.enabled,
    audio.muted,
    audio.masterVolume,
    audio.waves,
    audio.wind,
    audio.rift,
    audio.shoreMix,
    audio.autoDuck,
    audio.uiSounds,
    audible,
    cloaked
  ]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      if (!target || typeof target.closest !== 'function') return;
      const hit = target.closest('button, [role="button"], select, summary, a, input[type="checkbox"], input[type="range"]');
      if (!hit) return;
      playUiClick(hit.tagName === 'INPUT' && (hit as HTMLInputElement).type === 'range' ? 'click' : 'click');
    };
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, []);

  useEffect(() => {
    return () => {
      disposeEngine();
    };
  }, []);

  return null;
}

export default AudioHost;
