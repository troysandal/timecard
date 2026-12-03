<script lang="ts">
  // One bottom bar button for the score card photo: the camera when there is no photo yet, the photo
  // icon (opens the viewer) once one is attached. The viewer offers Retake to replace it and Delete to remove it.
  import { onMount, tick } from 'svelte'
  import type { RaceViewModelBase } from '../viewModels/RaceViewModelBase.svelte'
  import type { Race } from '../models/race'
  import { canScan } from '../lib/scanCard'
  import { onScanViewModel } from '../lib/scanCommon'
  import { confirmDialog } from '../lib/dialogs.svelte'
  import { keepRowFocus } from '../lib/keepRowFocus'
  import PhotoViewerModal from './PhotoViewerModal.svelte'
  import cameraSvg from '../assets/camera.svg?raw'
  import photoSvg from '../assets/photo.svg?raw'

  interface Props {
    viewModel: RaceViewModelBase<Race>
  }

  let { viewModel }: Props = $props()

  let scannerAvailable = $state(false)
  let showPhoto = $state(false)
  let scanButton: HTMLButtonElement | undefined = $state()
  onMount(async () => { scannerAvailable = await canScan() })

  const imagePath = $derived(viewModel.race.imagePath)

  async function onScan() {
    showPhoto = await onScanViewModel(viewModel)
  }

  async function onRetake() {
    showPhoto = false
    // Show the photo again when no new one was taken (camera cancelled, confirm declined, scan failed).
    await onScanViewModel(viewModel)
    showPhoto = true
  }

  // confirmDialog queues, so a second tap while one is pending would stack another confirm.
  let deleting = false
  async function onDelete() {
    if (deleting) return
    deleting = true
    try {
      if (!(await confirmDialog({
        title: 'Delete photo?',
        message: 'Are you sure you want to delete the photo?',
        confirmLabel: 'Delete',
        destructive: true,
      }))) return
      viewModel.clearPhoto()
      showPhoto = false
      await tick()
      // The View button that opened the viewer is gone, so the sheet cannot hand focus back to it.
      if (document.activeElement === document.body) scanButton?.focus()
    } finally {
      deleting = false
    }
  }

  const buttonClass = `flex-1 min-h-touch px-4 rounded-md border border-border text-sm font-medium flex items-center justify-center
             text-muted-foreground hover:text-foreground hover:bg-muted active:scale-95 transition`
</script>

{#if imagePath}
  <!-- pointerdown and mousedown are cancelled so tapping the button doesn't blur the focused row input; the sheet returns focus to it on close. -->
  <button
    data-cy="view-photo"
    aria-label="View photo"
    onpointerdown={keepRowFocus}
    onmousedown={keepRowFocus}
    onclick={() => { showPhoto = true }}
    class={buttonClass}
  >
    {@html photoSvg}
  </button>
{:else if scannerAvailable}
  <!-- Same as above: keep focus in the row so the confirm sheet (OCR mode) returns it there. -->
  <button
    bind:this={scanButton}
    onpointerdown={keepRowFocus}
    onmousedown={keepRowFocus}
    onclick={onScan}
    aria-label="Scan"
    data-cy="scan-button"
    class={buttonClass}
  >
    {@html cameraSvg}
  </button>
{/if}
{#if showPhoto && imagePath}
  <PhotoViewerModal {imagePath} {onDelete} onRetake={scannerAvailable ? onRetake : undefined} onClose={() => { showPhoto = false }} />
{/if}
