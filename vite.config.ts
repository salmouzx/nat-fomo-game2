import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const rootDir = fileURLToPath(new URL('.', import.meta.url));
const AUDIO_MANIFEST_ID = 'virtual:gbl-audio-manifest';
const RESOLVED_AUDIO_MANIFEST_ID = `\0${AUDIO_MANIFEST_ID}`;

function gblAudioManifestPlugin(): Plugin {
  const audioDir = resolve(rootDir, 'public/assets/audio');

  return {
    name: 'gbl-audio-manifest',
    resolveId(id) {
      if (id === AUDIO_MANIFEST_ID) return RESOLVED_AUDIO_MANIFEST_ID;
      return null;
    },
    load(id) {
      if (id !== RESOLVED_AUDIO_MANIFEST_ID) return null;
      const files = existsSync(audioDir)
        ? readdirSync(audioDir)
            .filter((name) => name.toLowerCase().endsWith('.mp3'))
            .sort()
        : [];
      return `export const availableAudioFiles = ${JSON.stringify(files)};`;
    },
  };
}

export default defineConfig({
  plugins: [gblAudioManifestPlugin()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(rootDir, 'index.html'),
        spriteTool: resolve(rootDir, 'sprite-tool.html'),
      },
    },
  },
});
