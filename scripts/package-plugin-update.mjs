import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { readdir, stat, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { deflateRawSync } from 'node:zlib';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, '..');
const options = parseArgs(process.argv.slice(2));
const pluginRoot = path.resolve(projectRoot, options.pluginRoot ?? path.join('workspace', 'haruneko', 'mini', 'plugins', 'current'));
const outDir = path.resolve(projectRoot, options.outDir ?? 'dist');
const zipName = options.zipName ?? 'moe-plugins-current.zip';
const manifestName = options.manifestName ?? 'moe-plugin-manifest.json';
const configName = options.configName ?? 'update-config.json';
const zipPath = path.join(outDir, zipName);
const manifestPath = path.join(outDir, manifestName);
const configPath = path.join(outDir, configName);

async function main() {
    await assertFile(path.join(pluginRoot, 'web', 'src', 'engine', 'HakuNeko.js'), 'Built HakuNeko plugin engine');
    await mkdir(outDir, { recursive: true });

    const files = await collectFiles(pluginRoot);
    const archive = createZip(files.map(file => ({
        absolutePath: file,
        zipPath: `current/${path.relative(pluginRoot, file).replace(/\\/g, '/')}`,
    })));
    await writeFile(zipPath, archive);

    const sourceCommit = clean(options.sourceCommit) ?? getSourceCommit() ?? 'unknown';
    const version = clean(options.version) ?? `${new Date().toISOString().slice(0, 10)}-${sourceCommit}`;
    const zipUrl = resolveAssetURL(zipName);
    const manifestUrl = resolveAssetURL(manifestName);
    const sha256 = crypto.createHash('sha256').update(archive).digest('hex');
    const manifest = {
        version,
        sourceCommit,
        updatedAt: new Date().toISOString(),
        zipUrl,
        sha256,
    };
    const config = {
        manifestUrl,
    };

    await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    await writeFile(configPath, `${JSON.stringify(config, null, 2)}\n`, 'utf8');

    console.log('Plugin update files created.');
    console.log(`Zip: ${zipPath}`);
    console.log(`Manifest: ${manifestPath}`);
    console.log(`Config: ${configPath}`);
    console.log(`SHA-256: ${sha256}`);
}

async function collectFiles(directory) {
    const output = [];
    const entries = await readdir(directory, { withFileTypes: true });
    for(const entry of entries) {
        const absolutePath = path.join(directory, entry.name);
        if(entry.isDirectory()) {
            output.push(...await collectFiles(absolutePath));
        } else if(entry.isFile()) {
            output.push(absolutePath);
        }
    }
    return output.sort((left, right) => left.localeCompare(right));
}

function createZip(files) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for(const file of files) {
        const data = readFileSyncBuffer(file.absolutePath);
        const compressed = deflateRawSync(data, { level: 9 });
        const name = Buffer.from(file.zipPath, 'utf8');
        const crc = crc32(data);
        const dos = dosDateTime(new Date());

        const local = Buffer.alloc(30 + name.length);
        local.writeUInt32LE(0x04034b50, 0);
        local.writeUInt16LE(20, 4);
        local.writeUInt16LE(0x0800, 6);
        local.writeUInt16LE(8, 8);
        local.writeUInt16LE(dos.time, 10);
        local.writeUInt16LE(dos.date, 12);
        local.writeUInt32LE(crc, 14);
        local.writeUInt32LE(compressed.length, 18);
        local.writeUInt32LE(data.length, 22);
        local.writeUInt16LE(name.length, 26);
        local.writeUInt16LE(0, 28);
        name.copy(local, 30);

        localParts.push(local, compressed);

        const central = Buffer.alloc(46 + name.length);
        central.writeUInt32LE(0x02014b50, 0);
        central.writeUInt16LE(20, 4);
        central.writeUInt16LE(20, 6);
        central.writeUInt16LE(0x0800, 8);
        central.writeUInt16LE(8, 10);
        central.writeUInt16LE(dos.time, 12);
        central.writeUInt16LE(dos.date, 14);
        central.writeUInt32LE(crc, 16);
        central.writeUInt32LE(compressed.length, 20);
        central.writeUInt32LE(data.length, 24);
        central.writeUInt16LE(name.length, 28);
        central.writeUInt16LE(0, 30);
        central.writeUInt16LE(0, 32);
        central.writeUInt16LE(0, 34);
        central.writeUInt16LE(0, 36);
        central.writeUInt32LE(0, 38);
        central.writeUInt32LE(offset, 42);
        name.copy(central, 46);
        centralParts.push(central);

        offset += local.length + compressed.length;
    }

    const centralOffset = offset;
    const central = Buffer.concat(centralParts);
    const end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0);
    end.writeUInt16LE(0, 4);
    end.writeUInt16LE(0, 6);
    end.writeUInt16LE(files.length, 8);
    end.writeUInt16LE(files.length, 10);
    end.writeUInt32LE(central.length, 12);
    end.writeUInt32LE(centralOffset, 16);
    end.writeUInt16LE(0, 20);

    return Buffer.concat([ ...localParts, central, end ]);
}

function readFileSyncBuffer(file) {
    return readFileSync(file);
}

function crc32(buffer) {
    let crc = 0xffffffff;
    for(const byte of buffer) {
        crc = (crc >>> 8) ^ CrcTable[(crc ^ byte) & 0xff];
    }
    return (crc ^ 0xffffffff) >>> 0;
}

const CrcTable = Array.from({ length: 256 }, (_, index) => {
    let value = index;
    for(let bit = 0; bit < 8; bit++) {
        value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    return value >>> 0;
});

function dosDateTime(date) {
    return {
        time: date.getHours() << 11 | date.getMinutes() << 5 | Math.floor(date.getSeconds() / 2),
        date: date.getFullYear() - 1980 << 9 | date.getMonth() + 1 << 5 | date.getDate(),
    };
}

function resolveAssetURL(fileName) {
    if(fileName === zipName && options.zipUrl) {
        return options.zipUrl;
    }
    if(fileName === manifestName && options.manifestUrl) {
        return options.manifestUrl;
    }
    if(options.baseUrl) {
        return `${options.baseUrl.replace(/\/+$/g, '')}/${fileName}`;
    }
    return fileName;
}

function getSourceCommit() {
    const repo = options.sourceRepoPath
        ? path.resolve(projectRoot, options.sourceRepoPath)
        : path.resolve(projectRoot, 'workspace', 'haruneko');
    const result = spawnSync('git', [ 'rev-parse', '--short', 'HEAD' ], {
        cwd: repo,
        encoding: 'utf8',
    });
    return result.status === 0 ? result.stdout.trim() : undefined;
}

async function assertFile(target, label) {
    const info = await stat(target).catch(() => null);
    if(!info?.isFile()) {
        throw new Error(`${label} is missing: ${target}`);
    }
}

function parseArgs(rawArgs) {
    const parsed = {};
    for(let index = 0; index < rawArgs.length; index++) {
        const arg = rawArgs[index];
        switch(arg) {
            case '--plugin-root':
                parsed.pluginRoot = requireValue(rawArgs, ++index, arg);
                break;
            case '--out-dir':
                parsed.outDir = requireValue(rawArgs, ++index, arg);
                break;
            case '--base-url':
                parsed.baseUrl = requireValue(rawArgs, ++index, arg);
                break;
            case '--zip-url':
                parsed.zipUrl = requireValue(rawArgs, ++index, arg);
                break;
            case '--manifest-url':
                parsed.manifestUrl = requireValue(rawArgs, ++index, arg);
                break;
            case '--zip-name':
                parsed.zipName = requireValue(rawArgs, ++index, arg);
                break;
            case '--manifest-name':
                parsed.manifestName = requireValue(rawArgs, ++index, arg);
                break;
            case '--config-name':
                parsed.configName = requireValue(rawArgs, ++index, arg);
                break;
            case '--version':
                parsed.version = requireValue(rawArgs, ++index, arg);
                break;
            case '--source-commit':
                parsed.sourceCommit = requireValue(rawArgs, ++index, arg);
                break;
            case '--source-repo-path':
                parsed.sourceRepoPath = requireValue(rawArgs, ++index, arg);
                break;
            case '--help':
            case '-h':
                printHelp();
                process.exit(0);
                break;
            default:
                throw new Error(`Unknown argument: ${arg}`);
        }
    }
    return parsed;
}

function requireValue(rawArgs, index, flag) {
    const value = rawArgs[index];
    if(!value || value.startsWith('--')) {
        throw new Error(`${flag} requires a value`);
    }
    return value;
}

function printHelp() {
    console.log(`Usage:
  node scripts/package-plugin-update.mjs --plugin-root workspace/haruneko/mini/plugins/current --base-url https://github.com/OWNER/REPO/releases/download/plugin-latest
`);
}

function clean(value) {
    const text = String(value ?? '').trim();
    return text || undefined;
}

await main();
