import type Phaser from 'phaser';
import {
  loadAudioSettings,
  saveAudioSettings,
  type AudioSettings,
} from './storage.ts';

export type SfxKind = 'click' | 'up' | 'down' | 'choice' | 'lock' | 'notif' | 'good' | 'bad' | 'save';

/**
 * Pengelola audio ringan: memutar berkas MP3 dari Phaser cache jika sudah tersedia,
 * serta memberi fallback senyap/aman saat aset audio LD belum diunggah ke public/assets/.
 */
class AudioManager {
  private settings: AudioSettings = loadAudioSettings();
  private activeBgm: Phaser.Sound.BaseSound | null = null;
  private activeBgmKey: string | null = null;

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  setMuted(muted: boolean): void {
    this.settings = { ...this.settings, muted };
    saveAudioSettings(this.settings);
    this.syncBgmVolume();
  }

  setVolume(volume: number): void {
    this.settings = {
      ...this.settings,
      volume: Math.max(0, Math.min(1, volume)),
    };
    saveAudioSettings(this.settings);
    this.syncBgmVolume();
  }

  playBgm(scene: Phaser.Scene, key?: string): void {
    if (!key || !scene.cache.audio.exists(key)) {
      return;
    }
    if (this.activeBgmKey === key && this.activeBgm?.isPlaying) {
      this.syncBgmVolume();
      return;
    }
    this.stopBgm();
    const sound = scene.sound.add(key, {
      loop: true,
      volume: this.settings.muted ? 0 : this.settings.volume * 0.6,
    });
    sound.play();
    this.activeBgm = sound;
    this.activeBgmKey = key;
  }

  stopBgm(): void {
    if (this.activeBgm) {
      this.activeBgm.stop();
      this.activeBgm.destroy();
      this.activeBgm = null;
      this.activeBgmKey = null;
    }
  }

  playSfx(scene: Phaser.Scene | null, key?: string, _kind?: SfxKind): void {
    if (this.settings.muted || !scene || !key) {
      return;
    }
    if (!scene.cache.audio.exists(key)) {
      return;
    }
    scene.sound.play(key, { volume: this.settings.volume });
  }

  private syncBgmVolume(): void {
    if (!this.activeBgm) return;
    if ('setVolume' in this.activeBgm && typeof this.activeBgm.setVolume === 'function') {
      this.activeBgm.setVolume(
        this.settings.muted ? 0 : this.settings.volume * 0.6,
      );
    }
  }
}

export const audioManager = new AudioManager();
