export type FolderDialogMode = 'closed' | 'create' | 'rename' | 'move';

export const folderDialog = $state<{
    mode: FolderDialogMode;
    folderId?: string;
    fileIds: string[];
    initialName: string;
}>({
    mode: 'closed',
    folderId: undefined,
    fileIds: [],
    initialName: '',
});

export function closeFolderDialog() {
    folderDialog.mode = 'closed';
    folderDialog.folderId = undefined;
    folderDialog.fileIds = [];
    folderDialog.initialName = '';
}

export function openCreateFolderDialog(initialName = 'New folder', fileIds: string[] = []) {
    folderDialog.mode = 'create';
    folderDialog.folderId = undefined;
    folderDialog.fileIds = [...fileIds];
    folderDialog.initialName = initialName;
}

export function openRenameFolderDialog(folderId: string, initialName: string) {
    folderDialog.mode = 'rename';
    folderDialog.folderId = folderId;
    folderDialog.fileIds = [];
    folderDialog.initialName = initialName;
}

export function openMoveFilesToFolderDialog(fileIds: string[]) {
    folderDialog.mode = 'move';
    folderDialog.folderId = undefined;
    folderDialog.fileIds = [...fileIds];
    folderDialog.initialName = '';
}
