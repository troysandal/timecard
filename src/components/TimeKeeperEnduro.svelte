<script lang="ts">
    import PhotoButton from './PhotoButton.svelte'
    import TimeKeeperRow from "../components/TimeKeeperRow.svelte";
    import { TimeKeeperViewModel } from "../viewModels/viewModels.svelte"
    import type { Checkpoint } from '../models/timekeeper'
    import { confirmDialog } from '../lib/dialogs.svelte'
    import plusSvg from '../assets/plus.svg?raw'
    import trashSvg from '../assets/trash.svg?raw'

    interface Props { 
        viewModel: TimeKeeperViewModel; 
    }

    let {viewModel = $bindable()}: Props = $props()

    const checkpoints = $derived(viewModel.race.timeCard.checkpoints)

    async function onReset() {
      if (await confirmDialog({
        title: 'Reset score card?',
        message: 'Are you sure you want to reset the score card?',
        confirmLabel: 'Reset',
        destructive: true,
      })) {
        rawSelected = undefined
        viewModel.resetCard()
      }
    }

    // The row that has focus; Delete in the bottom bar acts on it.
    let rawSelected: number | undefined = $state()
    const selectedIndex = $derived(rawSelected !== undefined && rawSelected < checkpoints.length ? rawSelected : undefined)
    function onSelect(index: number, selected: boolean) {
      if (selected) rawSelected = index
      else if (rawSelected === index) rawSelected = undefined
    }

    async function onDeleteCheck() {
      const index = selectedIndex
      if (index === undefined) return
      const check = checkpoints[index]!
      const previous = document.activeElement as HTMLElement | null
      if (await confirmDialog({
        title: 'Delete check?',
        message: `You sure you want to delete check ${index + 1}?`,
        confirmLabel: 'Delete',
        destructive: true,
      })) {
        rawSelected = undefined
        viewModel.deleteCheck(check)
      } else {
        // A native dialog takes focus away; put it back where it was (the focused input, or the first input of the row).
        if (previous?.closest('tbody')) previous.focus()
        else document.querySelectorAll<HTMLInputElement>('tbody tr')[index]?.querySelector('input')?.focus()
      }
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
                <th class="font-normal p-1 text-center align-bottom">Type</th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden">#</span><span class="hidden md:inline">Chk. #</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden">Min</span><span class="hidden md:inline">Minute</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden">Sec</span><span class="hidden md:inline">Second</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden">Pts</span><span class="hidden md:inline">Points</span></th>
                <th class="font-normal p-1 text-center align-bottom"><span class="md:hidden whitespace-nowrap">E-Pts</span><span class="hidden md:inline">Emergency<br />Points</span></th>
                <th class="font-normal p-1 text-center align-bottom">Drop</th>
            </tr>
        </thead>
        <tbody>
            {#each checkpoints as check, index (check)}
                <TimeKeeperRow bind:check={checkpoints[index]!} score={scoreCard.checkScores[index]} {index} autoFocus={check === addedCheck} onEnter={onRowEnter} selected={index === selectedIndex} onSelect={(s) => onSelect(index, s)} />
            {/each}
        </tbody>
    </table>  
  </div>
  <div class="border-t border-border px-3 py-3 flex gap-2">
    <button
      data-cy="add-check"
      onclick={addCheck}
      aria-label="Add check"
      class="flex-1 min-h-touch px-4 rounded-md bg-primary text-primary-foreground text-sm font-medium flex items-center justify-center
             hover:opacity-90 active:scale-95 transition"
    >
      {@html plusSvg}
    </button>
    <!-- pointerdown and mousedown are cancelled so tapping Delete doesn't blur the focused input (keeps the selection and the keyboard). -->
    <button
      data-cy="delete-check"
      data-keeps-selection
      aria-label="Delete check"
      disabled={selectedIndex === undefined}
      onpointerdown={(e) => e.preventDefault()}
      onmousedown={(e) => e.preventDefault()}
      onblur={(e) => { if (!(e.relatedTarget as HTMLElement | null)?.closest('tbody')) rawSelected = undefined }}
      onclick={onDeleteCheck}
      class="btn-trash text-sm font-medium disabled:text-muted-foreground disabled:opacity-50 transition"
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
    <PhotoButton {viewModel} />
  </div>
</div>
