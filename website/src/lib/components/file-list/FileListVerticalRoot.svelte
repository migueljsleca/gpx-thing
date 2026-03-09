<script lang="ts">
    import FileListNodeStore from './FileListNodeStore.svelte';
    import FolderListNode from './FolderListNode.svelte';
    import { settings } from '$lib/logic/settings';
    import { fileStateCollection } from '$lib/logic/file-state';

    const { folders, folderOrder, fileFolders, fileOrder } = settings;

    let visibleFolderIds = $derived(
        $folderOrder.filter((folderId) => $folders[folderId] !== undefined)
    );

    let ungroupedFileIds = $derived(
        $fileOrder.filter((fileId) => {
            const folderId = $fileFolders[fileId];
            return folderId === undefined || $folders[folderId] === undefined;
        })
    );

    function getFolderFileIds(folderId: string) {
        return $fileOrder.filter((fileId) => $fileFolders[fileId] === folderId);
    }
</script>

<div class="flex flex-col gap-0.5">
    {#each visibleFolderIds as folderId (folderId)}
        <FolderListNode folderId={folderId} fileIds={getFolderFileIds(folderId)} />
    {/each}

    {#each ungroupedFileIds as fileId (fileId)}
        {@const file = $fileStateCollection.get(fileId)}
        {#if file}
            <div data-id={fileId}>
                <FileListNodeStore {file} />
            </div>
        {/if}
    {/each}
</div>
