<script lang="ts">
    import { onMount } from 'svelte'
    import TimeKeeperRow from "../components/TimeKeeperRow.svelte";
    import { TimeKeeperViewModel } from "../viewModels/viewModels.svelte"
    import { canScan } from '../lib/scanCard';
    import type { Checkpoint } from '../models/timekeeper'
    import PhotoViewerModal from './PhotoViewerModal.svelte';
    import { confirmDialog } from '../lib/dialogs.svelte'
    import { onScanViewModel } from "../lib/scanCommon"
    import { keepRowFocus } from '../lib/keepRowFocus'
    import cameraSvg from '../assets/camera.svg?raw'

    interface Props { 
        viewModel: TimeKeeperViewModel; 
    }

    let {viewModel = $bindable()}: Props = $props()

    const checkpoints = $derived(viewModel.race.timeCard.checkpoints)
    let scannerAvailable = $state(false);
    let showPhoto = $state(false);
    onMount(async () => { scannerAvailable = await canScan(); });

    async function onReset() {
      if (await confirmDialog({
        title: 'Reset score card?',
        message: 'Are you sure you want to reset the score card?',
        confirmLabel: 'Reset',
        destructive: true,
      })) {
        viewModel.resetCard()
      }
    }

    async function onScan() {
      showPhoto = await onScanViewModel(viewModel)
    }

    // The checkpoint just added by the user; only its row grabs focus on mount.
    let addedCheck: Checkpoint | undefined = $state()
    function addCheck() { addedCheck = viewModel.addCheck() }
    function onRowEnter(i: number) { addedCheck = viewModel.rowEntered(i) ?? addedCheck }

    let scoreCard = $derived(viewModel.score.scoreCard)
</script>

<div class="flex flex-col h-full">
  <div class="overflow-x-auto flex-1 overflow-y-auto overscroll-contain scroll-pt-8 md:scroll-pt-14">
    <table class="w-full">
        <colgroup>
        <col class="w-11 md:w-16"> <!-- Flag/Image -->
        <col class="w-6 md:w-12"> <!-- Chk. # -->
        <col class="w-11 md:w-20"> <!-- Minute Input -->
        <col class="w-11 md:w-20"> <!-- Second Input -->
        <col class="w-10 md:w-20"> <!-- Points Input -->
        <col class="w-10 md:w-24"> <!-- Emergency Points -->
        <col class="w-11 md:w-16"> <!-- Drop Checkbox -->
        </colgroup>

        <thead class="sticky top-0 z-10 bg-card shadow-[inset_0_-1px_0_var(--color-border)]">
            <tr class="text-sm">
                <th class="p-1 text-center align-bottom">Type</th>
                <th class="p-1 text-center align-bottom"><span class="md:hidden">#</span><span class="hidden md:inline">Chk. #</span></th>
                <th class="p-1 text-center align-bottom"><span class="md:hidden">Min</span><span class="hidden md:inline">Minute</span></th>
                <th class="p-1 text-center align-bottom"><span class="md:hidden">Sec</span><span class="hidden md:inline">Second</span></th>
                <th class="p-1 text-center align-bottom"><span class="md:hidden">Pts</span><span class="hidden md:inline">Points</span></th>
                <th class="p-1 text-center align-bottom"><span class="md:hidden whitespace-nowrap">E-Pts</span><span class="hidden md:inline">Emergency<br />Points</span></th>
                <th class="p-1 text-center align-bottom">Drop</th>
            </tr>
        </thead>
        <tbody>
            {#each checkpoints as check, index (check)}
                <TimeKeeperRow bind:check={checkpoints[index]!} score={scoreCard.checkScores[index]} {index} autoFocus={check === addedCheck} onEnter={onRowEnter} />
            {/each}
        </tbody>
    </table>  
  </div>
  <div class="border-t border-border px-3 py-3 flex gap-2">
    <button
      data-cy="add-check"
      onclick={addCheck}
      class="flex-1 min-h-touch px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium
             hover:opacity-90 active:scale-95 transition"
    >
      Add Check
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
