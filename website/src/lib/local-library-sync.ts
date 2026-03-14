import { browser } from '$app/environment';
import { buildGPX, type GPXFile } from 'gpx';
import { db } from '$lib/db';
import { fileStateCollection } from '$lib/logic/file-state';
import { settings } from '$lib/logic/settings';
import { get } from 'svelte/store';

type LocalLibrarySyncFile = {
    content: string;
    name: string;
};

type LocalLibrarySyncFolder = {
    collapsed?: boolean;
    files: LocalLibrarySyncFile[];
    name: string;
};

type LocalLibrarySyncPayload = {
    files: LocalLibrarySyncFile[];
    folders: LocalLibrarySyncFolder[];
};

let syncTimeout: ReturnType<typeof setTimeout> | undefined;
let pauseDepth = 0;
let dirty = false;

function getFilePayload(file: GPXFile, fallbackName: string): LocalLibrarySyncFile {
    const name = file.metadata.name?.trim() || fallbackName;
    return {
        name,
        content: buildGPX(file, []),
    };
}

function buildPayload(): LocalLibrarySyncPayload {
    const fileOrder = get(settings.fileOrder);
    const fileFolders = get(settings.fileFolders);
    const folders = get(settings.folders);
    const folderOrder = get(settings.folderOrder);

    const files = fileOrder
        .filter((fileId) => fileFolders[fileId] === undefined || folders[fileFolders[fileId]] === undefined)
        .map((fileId) => fileStateCollection.getFile(fileId))
        .filter((file): file is GPXFile => file !== undefined)
        .map((file) => getFilePayload(file, file._data.id));

    const folderEntries = folderOrder
        .filter((folderId) => folders[folderId] !== undefined)
        .map((folderId) => {
            const folder = folders[folderId];
            const folderFiles = fileOrder
                .filter((fileId) => fileFolders[fileId] === folderId)
                .map((fileId) => fileStateCollection.getFile(fileId))
                .filter((file): file is GPXFile => file !== undefined)
                .map((file) => getFilePayload(file, file._data.id));

            return {
                name: folder.name,
                collapsed: folder.collapsed ?? false,
                files: folderFiles,
            };
        });

    return {
        files,
        folders: folderEntries,
    };
}

async function flushLocalLibrarySync(keepalive = false) {
    if (!browser) {
        return;
    }

    if (!dirty) {
        return;
    }

    const payload = buildPayload();

    const response = await fetch('/api/local-library', {
        method: 'POST',
        headers: {
            'content-type': 'application/json',
        },
        keepalive,
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        return;
    }

    const result = (await response.json()) as { manifest?: string; ok: boolean };
    if (result.manifest !== undefined) {
        await db.settings.put(result.manifest, 'localLibrarySignature');
    }
    dirty = false;
}

export function scheduleLocalLibrarySync(delay = 300) {
    if (!browser) {
        return;
    }

    if (pauseDepth > 0) {
        return;
    }

    dirty = true;

    if (syncTimeout) {
        clearTimeout(syncTimeout);
    }

    syncTimeout = setTimeout(() => {
        syncTimeout = undefined;
        void flushLocalLibrarySync();
    }, delay);
}

export function flushLocalLibrarySyncNow() {
    if (!browser || pauseDepth > 0) {
        return;
    }

    if (!dirty) {
        return;
    }

    if (syncTimeout) {
        clearTimeout(syncTimeout);
        syncTimeout = undefined;
    }

    void flushLocalLibrarySync(true);
}

export async function runWithLocalLibrarySyncPaused<T>(callback: () => Promise<T> | T) {
    pauseDepth++;
    if (syncTimeout) {
        clearTimeout(syncTimeout);
        syncTimeout = undefined;
    }

    try {
        return await callback();
    } finally {
        pauseDepth = Math.max(0, pauseDepth - 1);
    }
}

export function markLocalLibrarySyncClean() {
    dirty = false;
}
