<script lang="ts">
    import * as Collapsible from '$lib/components/ui/collapsible';
    import { Button } from '$lib/components/ui/button';
    import * as ContextMenu from '$lib/components/ui/context-menu';
    import FileListNodeStore from './FileListNodeStore.svelte';
    import {
        assignFilesToFolder,
        deleteFolder,
        moveFolder,
        setFolderCollapsed,
    } from './folders';
    import {
        openCreateFolderDialog,
        openRenameFolderDialog,
    } from './folder-dialog.svelte';
    import { clearFolderDrag, folderDrag, startFolderDrag } from './folder-drag.svelte';
    import { clearFileDrag, fileDrag } from './file-drag.svelte';
    import { triggerFileInput } from '$lib/logic/file-actions';
    import { fileStateCollection } from '$lib/logic/file-state';
    import { settings } from '$lib/logic/settings';
    import { setHiddenOnItems } from '$lib/logic/file-actions';
    import { ListFileItem } from './file-list';
    import {
        FolderOpen,
        FolderPlus,
        Pencil,
        Trash2,
        Eye,
        EyeOff,
        ChevronRight,
        ChevronDown,
        GripVertical,
    } from '@lucide/svelte';

    let {
        folderId,
        fileIds,
    }: {
        folderId: string;
        fileIds: string[];
    } = $props();

    const { folders } = settings;

    let folder = $derived($folders[folderId]);
    let open = $state(false);
    let isDropTarget = $state(false);
    let folderDropPosition = $state<'before' | 'after' | null>(null);
    let allHidden = $state(false);

    function computeAllHidden(fileIds: string[]) {
        if (fileIds.length === 0) {
            return false;
        }

        return fileIds.every((fileId) => fileStateCollection.getFile(fileId)?._data.hidden === true);
    }

    $effect(() => {
        if (folder) {
            open = !(folder.collapsed ?? false);
        }
    });

    $effect(() => {
        allHidden = computeAllHidden(fileIds);

        const unsubscribes = fileIds
            .map((fileId) =>
                fileStateCollection.getFileState(fileId)?.subscribe(() => {
                    allHidden = computeAllHidden(fileIds);
                })
            )
            .filter((unsubscribe) => unsubscribe !== undefined);

        return () => {
            unsubscribes.forEach((unsubscribe) => unsubscribe());
        };
    });

    let draggedFileIds = $derived(fileDrag.fileIds);
    let draggedFolderId = $derived(folderDrag.folderId);
    let canDropFiles = $derived(
        draggedFileIds.length > 0 &&
            draggedFileIds.some((draggedFileId: string) => !fileIds.includes(draggedFileId))
    );
    let canDropFolder = $derived(
        draggedFolderId !== undefined && draggedFolderId !== folderId
    );

    function handleDrop(event: DragEvent) {
        event.preventDefault();
        event.stopPropagation();

        if (canDropFolder && draggedFolderId && folderDropPosition) {
            moveFolder(draggedFolderId, folderId, folderDropPosition);
            folderDropPosition = null;
            isDropTarget = false;
            clearFolderDrag();
            return;
        }

        if (!canDropFiles) {
            isDropTarget = false;
            folderDropPosition = null;
            clearFileDrag();
            return;
        }

        assignFilesToFolder(draggedFileIds, folderId);
        isDropTarget = false;
        folderDropPosition = null;
        open = true;
        clearFileDrag();
    }

    function updateFolderDropPosition(event: DragEvent) {
        if (!canDropFolder || !event.currentTarget || !(event.currentTarget instanceof HTMLElement)) {
            folderDropPosition = null;
            return;
        }

        const rect = event.currentTarget.getBoundingClientRect();
        const offsetY = event.clientY - rect.top;
        folderDropPosition = offsetY < rect.height / 2 ? 'before' : 'after';
    }
</script>

{#if folder}
    <ContextMenu.Root>
        <ContextMenu.Trigger class="w-full">
            <Collapsible.Root
                bind:open
                onOpenChange={(isOpen) => {
                    setFolderCollapsed(folderId, !isOpen);
                }}
            >
                <div class="w-full rounded-md">
                    <div
                        role="presentation"
                        class="flex items-center gap-1 px-1 py-1 rounded-md transition-colors {isDropTarget
                            ? 'bg-primary/15 ring-1 ring-primary/50'
                            : folderDropPosition === 'before'
                              ? 'hover:bg-[var(--selection)] ring-1 ring-primary/40 ring-inset border-t-2 border-t-primary'
                              : folderDropPosition === 'after'
                                ? 'hover:bg-[var(--selection)] ring-1 ring-primary/40 ring-inset border-b-2 border-b-primary'
                                : 'hover:bg-[var(--selection)]'}"
                        ondragenter={(event) => {
                            if (!canDropFiles && !canDropFolder) {
                                return;
                            }
                            event.preventDefault();
                            if (canDropFolder) {
                                updateFolderDropPosition(event);
                            } else {
                                isDropTarget = true;
                            }
                        }}
                        ondragover={(event) => {
                            if (!canDropFiles && !canDropFolder) {
                                return;
                            }
                            event.preventDefault();
                            if (event.dataTransfer) {
                                event.dataTransfer.dropEffect = 'move';
                            }
                            if (canDropFolder) {
                                updateFolderDropPosition(event);
                                isDropTarget = false;
                            } else {
                                isDropTarget = true;
                                folderDropPosition = null;
                            }
                        }}
                        ondragleave={(event) => {
                            if (event.currentTarget === event.target) {
                                isDropTarget = false;
                                folderDropPosition = null;
                            }
                        }}
                        ondrop={handleDrop}
                    >
                        <button
                            type="button"
                            class="shrink-0 cursor-grab text-muted-foreground hover:text-foreground active:cursor-grabbing"
                            draggable="true"
                            ondragstart={(event) => {
                                startFolderDrag(folderId);
                                if (event.dataTransfer) {
                                    event.dataTransfer.effectAllowed = 'move';
                                    event.dataTransfer.setData('text/plain', folderId);
                                }
                            }}
                            ondragend={() => {
                                folderDropPosition = null;
                                clearFolderDrag();
                            }}
                        >
                            <GripVertical size="14" />
                        </button>
                        <button
                            class="shrink-0"
                            onclick={(event) => {
                                event.stopPropagation();
                                open = !open;
                            }}
                        >
                            {#if open}
                                <ChevronDown size="16" />
                            {:else}
                                <ChevronRight size="16" />
                            {/if}
                        </button>
                        <FolderOpen size="16" class="shrink-0" />
                        <span class="grow truncate text-left select-none">{folder.name}</span>
                        <span class="text-xs text-muted-foreground shrink-0">{fileIds.length}</span>
                        <button
                            type="button"
                            class="shrink-0 ml-1 text-muted-foreground hover:text-foreground"
                            onclick={(event) => {
                                event.stopPropagation();
                                setHiddenOnItems(
                                    fileIds.map((fileId) => new ListFileItem(fileId)),
                                    !allHidden
                                );
                            }}
                        >
                            {#if allHidden}
                                <EyeOff size="14" />
                            {:else}
                                <Eye size="14" />
                            {/if}
                        </button>
                    </div>
                    <Collapsible.Content>
                        <div class="ml-5 flex flex-col gap-0.5">
                            {#each fileIds as fileId (fileId)}
                                {@const file = $fileStateCollection.get(fileId)}
                                {#if file}
                                    <div data-id={fileId}>
                                        <FileListNodeStore {file} />
                                    </div>
                                {/if}
                            {/each}
                        </div>
                    </Collapsible.Content>
                </div>
            </Collapsible.Root>
        </ContextMenu.Trigger>
        <ContextMenu.Content>
            <ContextMenu.Item onclick={() => triggerFileInput(folderId)}>
                <FolderOpen size="16" />
                Import GPX here
            </ContextMenu.Item>
            <ContextMenu.Item onclick={() => openCreateFolderDialog('New folder')}>
                <FolderPlus size="16" />
                New folder
            </ContextMenu.Item>
            <ContextMenu.Item onclick={() => openRenameFolderDialog(folderId, folder.name)}>
                <Pencil size="16" />
                Rename folder
            </ContextMenu.Item>
            <ContextMenu.Item
                onclick={() =>
                    setHiddenOnItems(fileIds.map((fileId) => new ListFileItem(fileId)), !allHidden)}
            >
                {#if allHidden}
                    <Eye size="16" />
                    Show folder
                {:else}
                    <EyeOff size="16" />
                    Hide folder
                {/if}
            </ContextMenu.Item>
            <ContextMenu.Separator />
            <ContextMenu.Item onclick={() => deleteFolder(folderId)}>
                <Trash2 size="16" />
                Delete folder
            </ContextMenu.Item>
        </ContextMenu.Content>
    </ContextMenu.Root>
{/if}
