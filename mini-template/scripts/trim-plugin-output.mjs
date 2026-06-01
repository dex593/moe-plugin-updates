import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const miniRoot = path.resolve(__dirname, '..');
const pluginRoot = path.join(miniRoot, 'plugins', 'current');

await fs.rm(path.join(pluginRoot, 'node_modules', 'pdfkit'), { recursive: true, force: true });

const exporterRegistry = path.join(pluginRoot, 'web', 'src', 'engine', 'exporters', 'MangaExporterRegistry.js');
await fs.mkdir(path.dirname(exporterRegistry), { recursive: true });
await fs.writeFile(exporterRegistry, [
    'var MangaExportFormat = {',
    '    RAWs: "image/*",',
    '    PNGs: "image/png",',
    '    JPEGs: "image/jpeg",',
    '    WEBPs: "image/webp",',
    '    CBZ: "application/x-cbz",',
    '    EPUB: "application/epub+zip",',
    '    PDF: "application/pdf"',
    '};',
    'function CreateChapterExportRegistry() {',
    '    throw new Error("Moe Downloader exports raw images directly and does not use the full UI exporter registry.");',
    '}',
    'export { CreateChapterExportRegistry, MangaExportFormat };',
    '',
].join('\n'), 'utf8');
