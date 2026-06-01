export enum MangaExportFormat {
    RAWs = 'image/*',
    PNGs = 'image/png',
    JPEGs = 'image/jpeg',
    WEBPs = 'image/webp',
    CBZ = 'application/x-cbz',
    EPUB = 'application/epub+zip',
    PDF = 'application/pdf',
}

export function CreateChapterExportRegistry(_storageController: unknown): never {
    throw new Error('Moe Downloader exports raw images directly and does not use the full UI exporter registry.');
}
