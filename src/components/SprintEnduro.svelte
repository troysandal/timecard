<script lang="ts">
    import { onMount } from 'svelte'
    import SprintTestRow from "./SprintTestRow.svelte"
    import type { SprintViewModel } from "../viewModels/viewModels.svelte"
    import type { SprintTestData } from "../models/race";
    import { canScan } from '../lib/scanCard';
    import PhotoViewerModal from './PhotoViewerModal.svelte';
    import { confirmDialog } from '../lib/dialogs.svelte'
    import { onScanViewModel } from "../lib/scanCommon"
    import { keepRowFocus } from '../lib/keepRowFocus'
    import cameraSvg from '../assets/camera.svg?raw'
    import trashSvg from '../assets/trash.svg?raw'

    interface Props { 
        viewModel: SprintViewModel; 
    }

    let {viewModel = $bindable()}: Props = $props()

    const tests = $derived(viewModel.race.timeCard.tests)
    let scannerAvailable = $state(false);
    let showPhoto = $state(false);
    onMount(async () => { scannerAvailable = await canScan(); });

    // The test just added by the user; only its row grabs focus on mount.
    let addedTest: SprintTestData | undefined = $state()
    function addTest() { addedTest = viewModel.addTestData() }
    function onRowEnter(i: number) { addedTest = viewModel.rowEntered(i) ?? addedTest }

    // The row that has focus; Delete in the bottom bar acts on it.
    let rawSelected: number | undefined = $state()
    const selectedIndex = $derived(rawSelected !== undefined && rawSelected < tests.length ? rawSelected : undefined)
    function onSelect(index: number, selected: boolean) {
        if (selected) rawSelected = index
        else if (rawSelected === index) rawSelected = undefined
    }

    async function onReset() {
        if (await confirmDialog({
            title: 'Reset sprint?',
            message: 'Are you sure you want to reset the Sprint Enduro?',
            confirmLabel: 'Reset',
            destructive: true,
        })) {
            rawSelected = undefined
            viewModel.resetCard()
        }
    }
    
    async function onScan() {
      showPhoto = await onScanViewModel(viewModel)
    }

    async function onDeleteTest() {
      const index = selectedIndex
      if (index === undefined) return
      const test = tests[index]!
      const previous = document.activeElement as HTMLElement | null
      if (await confirmDialog({
        title: 'Delete test?',
        message: `You sure you want to delete test ${index + 1}?`,
        confirmLabel: 'Delete',
        destructive: true,
      })) {
          rawSelected = undefined
          viewModel.deleteTest(test)
      } else {
          // A native dialog takes focus away; put it back where it was (the focused input, or the first input of the row).
          if (previous?.closest('tbody')) previous.focus()
          else document.querySelectorAll<HTMLInputElement>('tbody tr')[index]?.querySelector('input')?.focus()
      }
    }
</script>

<div class="flex flex-col h-full">
  <div class="overflow-x-auto flex-1 overflow-y-auto overscroll-contain">
    <table class="w-full text-sm">
        <thead>
            <tr>
                <th class="w-[min(6rem,calc(100vw-15.5rem))] min-w-[min(6rem,calc(100vw-15.5rem))]"></th>
                <th></th>
                <th></th>
            </tr>
        </thead>
        <tbody>
            {#each tests as test, index (test)}
                <SprintTestRow {index} bind:test={tests[index]!} selected={index === selectedIndex} onSelect={(s) => onSelect(index, s)} autoFocus={test === addedTest} onEnter={() => onRowEnter(index)} />
            {/each}
        </tbody>
    </table>
  </div>
  <div class="border-t border-border px-3 py-3 flex gap-2">
    <button
      data-cy="add-test"
      onclick={addTest}
      class="flex-1 min-h-touch px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium
             hover:opacity-90 active:scale-95 transition"
    >
      Add Test
    </button>
    <!-- pointerdown and mousedown are cancelled so tapping Delete doesn't blur the focused input (keeps the selection and the keyboard). -->
    <button
      data-cy="delete-test"
      data-keeps-selection
      aria-label="Delete test"
      disabled={selectedIndex === undefined}
      onpointerdown={(e) => e.preventDefault()}
      onmousedown={(e) => e.preventDefault()}
      onblur={(e) => { if (!(e.relatedTarget as HTMLElement | null)?.closest('tbody')) rawSelected = undefined }}
      onclick={onDeleteTest}
      class="min-h-touch min-w-touch px-4 rounded-md border border-border text-sm font-medium flex items-center justify-center
             text-destructive disabled:text-muted-foreground disabled:opacity-50 transition"
    >
      {@html trashSvg}
    </button>
    <button
      onclick={onReset}
      class="flex-1 min-h-touch px-4 rounded-md border border-border text-sm font-medium
             text-muted-foreground hover:text-foreground hover:bg-muted active:scale-95 transition"
    >
      Reset
    </button>
    {#if scannerAvailable}
    <button
      onclick={onScan}
      aria-label="Scan"
      data-cy="scan-button"
      class="flex-1 min-h-touch px-4 rounded-md border border-border text-sm font-medium flex items-center justify-center
             text-muted-foreground hover:text-foreground hover:bg-muted active:scale-95 transition"
    >
      {@html cameraSvg}
    </button>
    {/if}
    {#if viewModel.race.imagePath}
    <!-- pointerdown and mousedown are cancelled so tapping View doesn't blur the focused row input; the sheet returns focus to it on close. -->
    <button
      data-cy="view-photo"
      onpointerdown={keepRowFocus}
      onmousedown={keepRowFocus}
      onclick={() => { showPhoto = true }}
      class="flex-1 min-h-touch px-4 rounded-md border border-border text-sm font-medium
             text-muted-foreground hover:text-foreground hover:bg-muted active:scale-95 transition"
    >
      View
    </button>
    {/if}
  </div>
</div>
{#if showPhoto && viewModel.race.imagePath}
  <PhotoViewerModal imagePath={viewModel.race.imagePath} onClose={() => { showPhoto = false }} />
{/if}
