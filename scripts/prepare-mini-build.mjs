import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, '..');
const options = parseArgs(process.argv.slice(2));
const sourceRepository = options.sourceRepo ?? process.env.HARUNEKO_REPOSITORY ?? 'manga-download/haruneko';
const sourceRef = options.sourceRef ?? process.env.HARUNEKO_REF ?? 'master';
const targetRepo = path.resolve(projectRoot, options.repo ?? path.join('workspace', 'haruneko'));
const templateDirectory = path.join(projectRoot, 'mini-template');

await main();

async function main() {
    await cloneOrRefreshSource();
    await overlayMiniTemplate();
    await patchKnownUpstreamIssues();
    const commit = commandOutput('git', [ 'rev-parse', '--short', 'HEAD' ], targetRepo) ?? 'unknown';
    console.log(`Prepared HaruNeko ${commit} for Moe plugin build at ${targetRepo}`);
}

async function cloneOrRefreshSource() {
    await fs.mkdir(path.dirname(targetRepo), { recursive: true });
    if(await pathExists(path.join(targetRepo, '.git'))) {
        run('git', [ 'fetch', '--depth', '1', 'origin', sourceRef ], targetRepo);
        run('git', [ 'checkout', '--detach', 'FETCH_HEAD' ], targetRepo);
        return;
    }

    await fs.rm(targetRepo, { recursive: true, force: true });
    run('git', [ 'clone', '--depth', '1', `https://github.com/${sourceRepository}.git`, targetRepo ], projectRoot);
    run('git', [ 'fetch', '--depth', '1', 'origin', sourceRef ], targetRepo);
    run('git', [ 'checkout', '--detach', 'FETCH_HEAD' ], targetRepo);
}

async function overlayMiniTemplate() {
    const miniTarget = path.join(targetRepo, 'mini');
    await fs.rm(miniTarget, { recursive: true, force: true });
    await fs.cp(templateDirectory, miniTarget, { recursive: true });
}

async function patchKnownUpstreamIssues() {
    await patchHoneytoonFetchImport();
}

async function patchHoneytoonFetchImport() {
    const file = path.join(targetRepo, 'web', 'src', 'engine', 'websites', 'Honeytoon.ts');
    let text;
    try {
        text = await fs.readFile(file, 'utf8');
    } catch(error) {
        if(error?.code !== 'ENOENT') {
            throw error;
        }
        return;
    }

    const before = "import { FetchCSS, FetchWindowScript } from '../platform/FetchProvider';";
    const after = "import { Fetch, FetchCSS, FetchWindowScript } from '../platform/FetchProvider';";
    if(text.includes(after) || !text.includes(before)) {
        return;
    }
    await fs.writeFile(file, text.replace(before, after), 'utf8');
    console.log('Patched Honeytoon Fetch import for current upstream compatibility.');
}

function parseArgs(rawArgs) {
    const parsed = {};
    for(let index = 0; index < rawArgs.length; index++) {
        const arg = rawArgs[index];
        switch(arg) {
            case '--repo':
                parsed.repo = requireValue(rawArgs, ++index, arg);
                break;
            case '--source-repo':
                parsed.sourceRepo = requireValue(rawArgs, ++index, arg);
                break;
            case '--source-ref':
                parsed.sourceRef = requireValue(rawArgs, ++index, arg);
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
  node scripts/prepare-mini-build.mjs --repo workspace/haruneko --source-repo manga-download/haruneko --source-ref master
`);
}

function run(command, args, cwd) {
    console.log(`> ${command} ${args.join(' ')}`);
    const result = spawnSync(command, args, {
        cwd,
        stdio: 'inherit',
        env: process.env,
    });
    if(result.status !== 0) {
        throw new Error(`Command failed (${result.status}): ${command} ${args.join(' ')}`);
    }
}

function commandOutput(command, args, cwd) {
    const result = spawnSync(command, args, {
        cwd,
        encoding: 'utf8',
    });
    return result.status === 0 ? result.stdout.trim() : undefined;
}

async function pathExists(target) {
    try {
        await fs.access(target);
        return true;
    } catch {
        return false;
    }
}
