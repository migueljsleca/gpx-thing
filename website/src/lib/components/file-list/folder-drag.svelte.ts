export const folderDrag = $state<{
    folderId?: string;
}>({
    folderId: undefined,
});

export function startFolderDrag(folderId: string) {
    folderDrag.folderId = folderId;
}

export function clearFolderDrag() {
    folderDrag.folderId = undefined;
}
