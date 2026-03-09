import { ListFileItem } from './file-list';
import { selection } from '$lib/logic/selection';
import { get } from 'svelte/store';

export const fileDrag = $state<{
    fileIds: string[];
}>({
    fileIds: [],
});

export function startFileDrag(item: ListFileItem) {
    const selectedItems = get(selection).getSelected();
    const selectedFiles = selectedItems.filter((selectedItem) => selectedItem instanceof ListFileItem);

    if (
        selectedFiles.length > 0 &&
        selectedFiles.length === selectedItems.length &&
        selectedFiles.some((selectedItem) => selectedItem.getFileId() === item.getFileId())
    ) {
        fileDrag.fileIds = selectedFiles.map((selectedItem) => selectedItem.getFileId());
        return fileDrag.fileIds;
    }

    selection.selectItem(item);
    fileDrag.fileIds = [item.getFileId()];
    return fileDrag.fileIds;
}

export function clearFileDrag() {
    fileDrag.fileIds = [];
}
