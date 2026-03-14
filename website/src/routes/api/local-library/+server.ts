import { json } from '@sveltejs/kit';
import { copyFile, cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';

type LocalLibrarySyncFile = {
    content: string;
    name: string;
};

type LocalLibrarySyncFolder = {
    collapsed?: boolean;
    files?: LocalLibrarySyncFile[];
    name: string;
};

type LocalLibraryManifestEntry = {
    name: string;
    path: string;
};

type LocalLibraryManifestFolder = {
    collapsed?: boolean;
    files: LocalLibraryManifestEntry[];
    name: string;
};

type LocalLibrarySyncPayload = {
    files?: LocalLibrarySyncFile[];
    folders?: LocalLibrarySyncFolder[];
};

const LOCAL_LIBRARY_ROOT = new URL('../../../../static/local-library/', import.meta.url);
const LOCAL_LIBRARY_FILES_ROOT = new URL('files/', LOCAL_LIBRARY_ROOT);
const LOCAL_LIBRARY_MANIFEST = new URL('manifest.json', LOCAL_LIBRARY_ROOT);
const LOCAL_LIBRARY_BACKUP_ROOT = new URL('.backup/', LOCAL_LIBRARY_ROOT);
const LOCAL_LIBRARY_BACKUP_FILES_ROOT = new URL('files/', LOCAL_LIBRARY_BACKUP_ROOT);
const LOCAL_LIBRARY_BACKUP_MANIFEST = new URL('manifest.json', LOCAL_LIBRARY_BACKUP_ROOT);

function toSlug(value: string, fallback: string) {
    const normalized = value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return normalized || fallback;
}

function padIndex(index: number) {
    return String(index + 1).padStart(3, '0');
}

async function pathExists(url: URL) {
    try {
        await stat(url);
        return true;
    } catch {
        return false;
    }
}

async function backupExistingLibrary() {
    await rm(LOCAL_LIBRARY_BACKUP_ROOT, { recursive: true, force: true });
    await mkdir(LOCAL_LIBRARY_BACKUP_ROOT, { recursive: true });

    if (await pathExists(LOCAL_LIBRARY_MANIFEST)) {
        await copyFile(LOCAL_LIBRARY_MANIFEST, LOCAL_LIBRARY_BACKUP_MANIFEST);
    }

    if (await pathExists(LOCAL_LIBRARY_FILES_ROOT)) {
        await cp(LOCAL_LIBRARY_FILES_ROOT, LOCAL_LIBRARY_BACKUP_FILES_ROOT, { recursive: true });
    }
}

async function writeLibraryFile(
    file: LocalLibrarySyncFile,
    folderPath: string,
    index: number
): Promise<LocalLibraryManifestEntry> {
    const fileName = `${padIndex(index)}-${toSlug(file.name, 'track')}.gpx`;
    const normalizedFolderPath = `${folderPath
        .split('/')
        .filter((segment) => segment.length > 0)
        .join('/')}/`;
    const relativePath = `${normalizedFolderPath}${fileName}`;
    const folderUrl = new URL(normalizedFolderPath, LOCAL_LIBRARY_ROOT);
    const fileUrl = new URL(fileName, folderUrl);

    await mkdir(folderUrl, { recursive: true });
    await writeFile(fileUrl, file.content, 'utf8');

    return {
        name: file.name,
        path: relativePath,
    };
}

export async function POST({ request }) {
    const payload = (await request.json()) as LocalLibrarySyncPayload;
    const rootFiles = payload.files ?? [];
    const folders = payload.folders ?? [];

    await mkdir(LOCAL_LIBRARY_ROOT, { recursive: true });
    await backupExistingLibrary();
    await rm(LOCAL_LIBRARY_FILES_ROOT, { recursive: true, force: true });

    const manifestFiles = await Promise.all(
        rootFiles.map((file, index) => writeLibraryFile(file, 'files/root', index))
    );

    const manifestFolders: LocalLibraryManifestFolder[] = [];
    for (const [folderIndex, folder] of folders.entries()) {
        const folderSlug = `${padIndex(folderIndex)}-${toSlug(folder.name, 'folder')}`;
        const manifestFolderFiles = await Promise.all(
            (folder.files ?? []).map((file, fileIndex) =>
                writeLibraryFile(file, `files/${folderSlug}`, fileIndex)
            )
        );

        manifestFolders.push({
            name: folder.name,
            collapsed: folder.collapsed ?? false,
            files: manifestFolderFiles,
        });
    }

    await writeFile(
        LOCAL_LIBRARY_MANIFEST,
        `${JSON.stringify(
            {
                files: manifestFiles,
                folders: manifestFolders,
            },
            null,
            2
        )}\n`,
        'utf8'
    );

    return json({ ok: true });
}
