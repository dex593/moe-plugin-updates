import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
    publicDir: false,
    esbuild: {
        charset: 'ascii',
    },
    resolve: {
        alias: [
            {
                find: '../frontend/classic/FrontendInfo',
                replacement: resolve(__dirname, 'src', 'stubs', 'FrontendInfo.ts'),
            },
            {
                find: './DownloadManager',
                replacement: resolve(__dirname, 'src', 'stubs', 'DownloadManager.ts'),
            },
            {
                find: '../exporters/MangaExporterRegistry',
                replacement: resolve(__dirname, 'src', 'stubs', 'MangaExporterRegistry.ts'),
            },
            {
                find: 'protobufjs',
                replacement: resolve(__dirname, '..', 'node_modules', 'protobufjs', 'dist', 'protobuf.min.js'),
            },
        ],
    },
    build: {
        minify: false,
        sourcemap: false,
        outDir: 'plugins/current',
        emptyOutDir: true,
        lib: {
            entry: resolve(__dirname, '..', 'web', 'src', 'engine', 'HakuNeko.ts'),
            formats: [ 'es' ],
        },
        rollupOptions: {
            output: {
                preserveModules: true,
                preserveModulesRoot: resolve(__dirname, '..'),
                entryFileNames: '[name].js',
                chunkFileNames: '[name].js',
                assetFileNames: '[name][extname]',
            },
        },
    },
});
