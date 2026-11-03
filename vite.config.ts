import { fileURLToPath, URL } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, normalizePath } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import manifest from './public/manifest.json' with { type: 'json' };

const pdfAsset = (path: string) =>
  normalizePath(
    fileURLToPath(
      new URL(`./node_modules/pdfjs-dist/${path}`, import.meta.url),
    ),
  );

export default defineConfig({
  root: fileURLToPath(new URL('./src', import.meta.url)),
  publicDir: fileURLToPath(new URL('./public', import.meta.url)),
  base: './',
  plugins: [
    react(),
    {
      name: 'preserve-unpacked-extension-path',
      apply: 'build',
      writeBundle() {
        // Unpacked IDs depend on their folder path. Existing installs must be
        // reloadable at the original project path to retain their Chrome data.
        const icons = Object.fromEntries(
          Object.entries(manifest.icons).map(([size, path]) => [
            size,
            `public/${path}`,
          ]),
        );
        writeFileSync(
          new URL('./manifest.json', import.meta.url),
          `${JSON.stringify(
            {
              ...manifest,
              action: {
                ...manifest.action,
                default_popup: 'popup.html',
                default_icon: icons,
              },
              icons,
            },
            null,
            2,
          )}\n`,
        );
        // Older installations still open /popup.html. Serve the compiled shell
        // there too, with the same asset base as the packaged build.
        const popup = readFileSync(
          new URL('./dist/popup.html', import.meta.url),
          'utf8',
        );
        writeFileSync(
          new URL('./popup.html', import.meta.url),
          popup.replace('<head>', '<head>\n    <base href="./dist/" />'),
        );
      },
    },
    viteStaticCopy({
      targets: [
        ...['cmaps', 'standard_fonts'].map((asset) => ({
          src: pdfAsset(`${asset}/*`),
          dest: `vendor/pdf/${asset}`,
          rename: { stripBase: true as const },
        })),
        {
          src: pdfAsset('LICENSE'),
          dest: 'vendor/pdf',
          rename: { stripBase: true },
        },
        ...['react', 'react-dom', 'scheduler'].map((name) => ({
          src: normalizePath(
            fileURLToPath(
              new URL(`./node_modules/${name}/LICENSE`, import.meta.url),
            ),
          ),
          dest: 'licenses',
          rename: { stripBase: true as const, name: `${name}.txt` },
        })),
      ],
    }),
  ],
  build: {
    outDir: fileURLToPath(new URL('./dist', import.meta.url)),
    emptyOutDir: true,
    target: 'chrome125',
    rollupOptions: {
      input: fileURLToPath(new URL('./src/popup.html', import.meta.url)),
    },
  },
});
