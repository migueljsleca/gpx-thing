import { browser } from '$app/environment';
import { db } from '$lib/db';
import { loadFiles } from '$lib/logic/file-actions';
import { selection } from '$lib/logic/selection';
import { settings } from '$lib/logic/settings';
import { runWithLocalLibrarySyncPaused } from '$lib/local-library-sync';
import { get } from 'svelte/store';

type LocalLibraryEntry = {
    name?: string;
    path: string;
};

type LocalLibraryFolder = {
    collapsed?: boolean;
    files: LocalLibraryEntry[];
    name: string;
};

type LocalLibraryManifest = {
    files?: LocalLibraryEntry[];
    folders?: LocalLibraryFolder[];
};

const LOCAL_LIBRARY_ROOT = '/local-library';
const LOCAL_LIBRARY_MANIFEST = `${LOCAL_LIBRARY_ROOT}/manifest.json`;

function getFileUrl(path: string) {
    const normalized = path.replace(/^\/+/, '');
    return `${LOCAL_LIBRARY_ROOT}/${normalized}`;
}

function hasManifestEntries(manifest: LocalLibraryManifest) {
    const rootEntries = manifest.files ?? [];
    const folders = manifest.folders ?? [];
    return rootEntries.length > 0 || folders.length > 0;
}

async function fetchManifestText() {
    const response = await fetch(LOCAL_LIBRARY_MANIFEST, { cache: 'no-store' });
    if (!response.ok) {
        return undefined;
    }

    return await response.text();
}

function parseManifest(manifestText: string) {
    return JSON.parse(manifestText) as LocalLibraryManifest;
}

async function fetchManifest() {
    const response = await fetch(LOCAL_LIBRARY_MANIFEST, { cache: 'no-store' });
    if (!response.ok) {
        return undefined;
    }

    return (await response.json()) as LocalLibraryManifest;
}

async function fetchLibraryFiles(entries: LocalLibraryEntry[]) {
    return Promise.all(
        entries.map(async (entry) => {
            const response = await fetch(getFileUrl(entry.path), { cache: 'no-store' });
            if (!response.ok) {
                throw new Error(`Failed to load local library file: ${entry.path}`);
            }

            const blob = await response.blob();
            return new File([blob], entry.name ?? entry.path.split('/').pop() ?? 'track.gpx', {
                type: 'application/gpx+xml',
            });
        })
    );
}

async function resetLibraryState() {
    await db.transaction('rw', db.fileids, db.files, db.patches, db.settings, async () => {
        await db.fileids.clear();
        await db.files.clear();
        await db.patches.clear();
    });

    settings.fileOrder.set([]);
    settings.folders.set({});
    settings.folderOrder.set([]);
    settings.fileFolders.set({});
    selection.set([]);
}

export async function hasPersistedLocalAppState() {
    const fileCount = await db.fileids.count();
    if (fileCount > 0) {
        return true;
    }

    const storedFolders = (await db.settings.get('folders')) as Record<string, unknown> | undefined;
    const storedFolderOrder = (await db.settings.get('folderOrder')) as string[] | undefined;
    const storedFileFolders = (await db.settings.get('fileFolders')) as
        | Record<string, string | undefined>
        | undefined;

    return (
        Object.keys(storedFolders ?? get(settings.folders)).length > 0 ||
        (storedFolderOrder ?? get(settings.folderOrder)).length > 0 ||
        Object.keys(storedFileFolders ?? get(settings.fileFolders)).length > 0
    );
}

export async function shouldLoadLocalLibraryFromRepo() {
    if (!browser) {
        return false;
    }

    let manifestText: string | undefined;
    try {
        manifestText = await fetchManifestText();
    } catch {
        return false;
    }

    if (!manifestText) {
        return false;
    }

    const manifest = parseManifest(manifestText);
    if (!hasManifestEntries(manifest)) {
        return false;
    }

    const hasLocalState = await hasPersistedLocalAppState();
    if (!hasLocalState) {
        return true;
    }

    const storedSignature = (await db.settings.get('localLibrarySignature')) as string | undefined;
    return storedSignature !== manifestText;
}

export async function loadLocalLibraryFromRepo() {
    if (!browser) {
        return false;
    }

    let manifestText: string | undefined;
    try {
        manifestText = await fetchManifestText();
    } catch {
        return false;
    }

    if (!manifestText) {
        return false;
    }

    const manifest = parseManifest(manifestText);
    const rootEntries = manifest.files ?? [];
    const folders = manifest.folders ?? [];
    const hasEntries = hasManifestEntries(manifest);

    if (!hasEntries) {
        return false;
    }

    await runWithLocalLibrarySyncPaused(async () => {
        await resetLibraryState();

        const nextFolders: Record<string, { name: string; collapsed?: boolean }> = {};
        const nextFolderOrder: string[] = [];
        const nextFileFolders: Record<string, string> = {};

        for (const entry of rootEntries) {
            await loadFiles(await fetchLibraryFiles([entry]));
        }

        for (const [index, folder] of folders.entries()) {
            const folderId = `library-folder-${index}`;
            nextFolders[folderId] = {
                name: folder.name,
                collapsed: folder.collapsed ?? false,
            };
            nextFolderOrder.push(folderId);

            const ids = await loadFiles(await fetchLibraryFiles(folder.files ?? []));
            ids.forEach((id) => {
                nextFileFolders[id] = folderId;
            });
        }

        settings.folders.set(nextFolders);
        settings.folderOrder.set(nextFolderOrder);
        settings.fileFolders.set(nextFileFolders);
        await db.settings.put(manifestText, 'localLibrarySignature');
    });

    return true;
}
