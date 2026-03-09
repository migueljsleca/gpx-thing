<script lang="ts">
    import * as Dialog from '$lib/components/ui/dialog';
    import { Button } from '$lib/components/ui/button';
    import { Input } from '$lib/components/ui/input';
    import { Label } from '$lib/components/ui/label';
    import { settings } from '$lib/logic/settings';
    import {
        assignFilesToFolder,
        createFolder,
        renameFolder,
    } from '$lib/components/file-list/folders';
    import {
        closeFolderDialog,
        folderDialog,
        type FolderDialogMode,
    } from '$lib/components/file-list/folder-dialog.svelte';
    import { FolderOpen, FolderPlus, Pencil, Files } from '@lucide/svelte';

    const { folders } = settings;

    let open = $derived(folderDialog.mode !== 'closed');
    let name = $state('');
    let input: HTMLInputElement | null = $state(null);

    let modeCopy: Record<
        Exclude<FolderDialogMode, 'closed'>,
        {
            title: string;
            description: string;
            icon: typeof FolderPlus;
            action: string;
            placeholder: string;
        }
    > = {
        create: {
            title: 'Create folder',
            description: 'Group related GPX files under a single folder in the file tree.',
            icon: FolderPlus,
            action: 'Create folder',
            placeholder: 'Trail da Calheta',
        },
        rename: {
            title: 'Rename folder',
            description: 'Update the folder name without changing the files inside it.',
            icon: Pencil,
            action: 'Save name',
            placeholder: 'Folder name',
        },
        move: {
            title: 'Move files to folder',
            description: 'Type a folder name or pick one below to group the selected GPX files.',
            icon: Files,
            action: 'Move files',
            placeholder: 'Choose or create a folder',
        },
    };

    let currentMode = $derived(folderDialog.mode === 'closed' ? 'create' : folderDialog.mode);
    let currentConfig = $derived(modeCopy[currentMode]);
    let orderedFolders = $derived(
        Object.entries($folders).sort(([, a], [, b]) => a.name.localeCompare(b.name))
    );

    function initializeName() {
        name = folderDialog.initialName;
        queueMicrotask(() => {
            input?.focus();
            input?.select();
        });
    }

    $effect(() => {
        if (open) {
            initializeName();
        }
    });

    function resolveFolderId(rawName: string) {
        const trimmed = rawName.trim();
        if (!trimmed) {
            return undefined;
        }

        const existingEntry = orderedFolders.find(
            ([, folder]) => folder.name.trim().toLowerCase() === trimmed.toLowerCase()
        );
        return existingEntry?.[0] ?? createFolder(trimmed);
    }

    function submit() {
        const trimmed = name.trim();
        if (!trimmed) {
            return;
        }

        if (folderDialog.mode === 'create') {
            const folderId = createFolder(trimmed);
            if (folderId && folderDialog.fileIds.length > 0) {
                assignFilesToFolder(folderDialog.fileIds, folderId);
            }
        } else if (folderDialog.mode === 'rename' && folderDialog.folderId) {
            renameFolder(folderDialog.folderId, trimmed);
        } else if (folderDialog.mode === 'move') {
            const folderId = resolveFolderId(trimmed);
            if (folderId) {
                assignFilesToFolder(folderDialog.fileIds, folderId);
            }
        }

        closeFolderDialog();
    }

    function assignToExistingFolder(folderId: string) {
        if (folderDialog.mode !== 'move') {
            return;
        }
        assignFilesToFolder(folderDialog.fileIds, folderId);
        closeFolderDialog();
    }
</script>

<Dialog.Root
    bind:open
    onOpenChange={(isOpen) => {
        if (!isOpen) {
            closeFolderDialog();
        }
    }}
>
    <Dialog.Trigger class="hidden" />
    <Dialog.Content class="max-w-md border-border/80 bg-background/95 p-0 shadow-2xl backdrop-blur-sm">
        {@const Icon = currentConfig.icon}
        <form
            class="flex flex-col gap-0"
            onsubmit={(event) => {
                event.preventDefault();
                submit();
            }}
        >
            <div class="flex items-start gap-3 border-b border-border/60 px-5 py-4">
                <div class="rounded-md border border-primary/30 bg-primary/10 p-2 text-primary">
                    <Icon size="18" />
                </div>
                <div class="min-w-0">
                    <Dialog.Title class="text-base font-semibold leading-none">
                        {currentConfig.title}
                    </Dialog.Title>
                    <Dialog.Description class="mt-1 text-sm text-muted-foreground">
                        {currentConfig.description}
                    </Dialog.Description>
                </div>
            </div>

            <div class="flex flex-col gap-4 px-5 py-4">
                <div class="flex flex-col gap-2">
                    <Label for="folder-name">Folder name</Label>
                    <Input
                        bind:ref={input}
                        bind:value={name}
                        id="folder-name"
                        class="h-10"
                        placeholder={currentConfig.placeholder}
                    />
                </div>

                {#if folderDialog.mode === 'move' && orderedFolders.length > 0}
                    <div class="flex flex-col gap-2">
                        <span class="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
                            Existing folders
                        </span>
                        <div class="flex flex-wrap gap-2">
                            {#each orderedFolders as [folderId, folder]}
                                <button
                                    type="button"
                                    class="inline-flex items-center gap-2 rounded-md border border-border/80 bg-secondary/60 px-3 py-1.5 text-sm transition-colors hover:bg-secondary"
                                    onclick={() => assignToExistingFolder(folderId)}
                                >
                                    <FolderOpen size="14" />
                                    <span>{folder.name}</span>
                                </button>
                            {/each}
                        </div>
                    </div>
                {/if}
            </div>

            <div class="flex items-center justify-end gap-2 border-t border-border/60 px-5 py-4">
                <Button type="button" variant="outline" onclick={() => closeFolderDialog()}>
                    Cancel
                </Button>
                <Button type="submit">
                    {currentConfig.action}
                </Button>
            </div>
        </form>
    </Dialog.Content>
</Dialog.Root>
