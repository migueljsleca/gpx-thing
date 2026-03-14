import { get } from 'svelte/store';
import { settings } from '$lib/logic/settings';
import { scheduleLocalLibrarySync } from '$lib/local-library-sync';

const { folders, folderOrder, fileFolders, fileOrder } = settings;

function getFolderIds() {
    return Object.keys(get(folders));
}

function getNextFolderId() {
    let index = 0;
    const ids = new Set(getFolderIds());
    while (ids.has(`folder-${index}`)) {
        index++;
    }
    return `folder-${index}`;
}

function getUniqueFolderName(baseName: string) {
    const usedNames = new Set(
        Object.values(get(folders)).map((folder) => folder.name.trim().toLowerCase())
    );
    if (!usedNames.has(baseName.trim().toLowerCase())) {
        return baseName;
    }

    let index = 2;
    while (usedNames.has(`${baseName} ${index}`.trim().toLowerCase())) {
        index++;
    }
    return `${baseName} ${index}`;
}

export function createFolder(name: string) {
    const trimmed = name.trim();
    if (!trimmed) {
        return undefined;
    }

    const id = getNextFolderId();
    const uniqueName = getUniqueFolderName(trimmed);
    folders.update((current) => ({
        ...current,
        [id]: {
            name: uniqueName,
            collapsed: false,
        },
    }));
    folderOrder.update((current) => [...current, id]);
    scheduleLocalLibrarySync();
    return id;
}

export function renameFolder(folderId: string, name: string) {
    const folder = get(folders)[folderId];
    if (!folder) {
        return false;
    }
    const trimmed = name.trim();
    if (!trimmed) {
        return false;
    }

    folders.update((current) => ({
        ...current,
        [folderId]: {
            ...current[folderId],
            name: trimmed,
        },
    }));
    scheduleLocalLibrarySync();
    return true;
}

export function deleteFolder(folderId: string) {
    folders.update((current) => {
        const next = { ...current };
        delete next[folderId];
        return next;
    });
    folderOrder.update((current) => current.filter((id: string) => id !== folderId));
    fileFolders.update((current) => {
        const next = { ...current };
        Object.keys(next).forEach((fileId) => {
            if (next[fileId] === folderId) {
                delete next[fileId];
            }
        });
        return next;
    });
    scheduleLocalLibrarySync();
}

export function setFolderCollapsed(folderId: string, collapsed: boolean) {
    folders.update((current) => {
        const folder = current[folderId];
        if (!folder) {
            return current;
        }
        return {
            ...current,
            [folderId]: {
                ...folder,
                collapsed,
            },
        };
    });
    scheduleLocalLibrarySync();
}

export function assignFilesToFolder(fileIds: string[], folderId?: string) {
    fileFolders.update((current) => {
        const next = { ...current };
        fileIds.forEach((fileId) => {
            if (folderId && get(folders)[folderId]) {
                next[fileId] = folderId;
            } else {
                delete next[fileId];
            }
        });
        return next;
    });
    scheduleLocalLibrarySync();
}

export function moveFilesToFolderPosition(
    fileIds: string[],
    targetFileId: string,
    position: 'before' | 'after',
    folderId?: string
) {
    const movedFileIds = Array.from(new Set(fileIds)).filter((fileId) => fileId !== targetFileId);
    if (movedFileIds.length === 0) {
        return;
    }

    fileOrder.update((current) => {
        const movedSet = new Set(movedFileIds);
        const remaining = current.filter((fileId: string) => !movedSet.has(fileId));
        const moved = current.filter((fileId: string) => movedSet.has(fileId));
        const targetIndex = remaining.indexOf(targetFileId);

        if (targetIndex === -1) {
            return current;
        }

        const insertIndex = position === 'before' ? targetIndex : targetIndex + 1;
        remaining.splice(insertIndex, 0, ...moved);
        return remaining;
    });

    if (folderId !== undefined) {
        fileFolders.update((current) => {
            const next = { ...current };
            movedFileIds.forEach((fileId) => {
                next[fileId] = folderId;
            });
            return next;
        });
    }

    scheduleLocalLibrarySync();
}

export function getFolderFileIds(folderId: string) {
    const currentFileFolders = get(fileFolders);
    return get(fileOrder).filter((fileId) => currentFileFolders[fileId] === folderId);
}

export function moveFolder(folderId: string, targetFolderId: string, position: 'before' | 'after') {
    if (folderId === targetFolderId) {
        return;
    }

    folderOrder.update((current) => {
        const next = current.filter((id: string) => id !== folderId);
        const targetIndex = next.indexOf(targetFolderId);

        if (targetIndex === -1) {
            next.push(folderId);
            return next;
        }

        const insertIndex = position === 'before' ? targetIndex : targetIndex + 1;
        next.splice(insertIndex, 0, folderId);
        return next;
    });
    scheduleLocalLibrarySync();
}
