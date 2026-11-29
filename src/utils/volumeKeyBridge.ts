/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export type VolumeKeyDirection = 'next' | 'prev';

interface VolumeKeyPressedEvent {
  direction: VolumeKeyDirection;
  keyCode?: number;
}

interface VolumeKeyPluginInterface {
  setCaptureEnabled(options: { enabled: boolean }): Promise<{ enabled: boolean }>;
  getCaptureEnabled(): Promise<{ enabled: boolean }>;
  addListener(
    eventName: 'volumeKeyPressed',
    listenerFunc: (event: VolumeKeyPressedEvent) => void
  ): Promise<PluginListenerHandle>;
}

const VolumeKeyPlugin = registerPlugin<VolumeKeyPluginInterface>('VolumeKey');

export function isNativeAndroidVolumeKeySupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function setNativeVolumeKeyCapture(enabled: boolean): Promise<boolean> {
  if (!isNativeAndroidVolumeKeySupported()) {
    return false;
  }
  try {
    const res = await VolumeKeyPlugin.setCaptureEnabled({ enabled });
    return Boolean(res?.enabled);
  } catch (err) {
    console.warn('VolumeKeyPlugin.setCaptureEnabled unavailable:', err);
    return false;
  }
}

export async function addNativeVolumeKeyListener(
  onDirection: (direction: VolumeKeyDirection) => void
): Promise<() => void> {
  if (!isNativeAndroidVolumeKeySupported()) {
    return () => {};
  }

  let removed = false;
  let listenerHandle: PluginListenerHandle | null = null;

  try {
    listenerHandle = await VolumeKeyPlugin.addListener('volumeKeyPressed', (event) => {
      if (event?.direction === 'next' || event?.direction === 'prev') {
        onDirection(event.direction);
      }
    });
    if (removed && listenerHandle) {
      await listenerHandle.remove();
      listenerHandle = null;
    }
  } catch (err) {
    console.warn('VolumeKeyPlugin.addListener unavailable:', err);
  }

  return () => {
    removed = true;
    if (listenerHandle) {
      listenerHandle.remove().catch(() => {});
      listenerHandle = null;
    }
  };
}
