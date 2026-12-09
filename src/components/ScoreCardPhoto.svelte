<script lang="ts">
  // The score card photo's viewer and scan flow, with no button of its own: the number keypad's bar
  // (and any menu) calls showOrTake(). It lives in EditPage, not in the bar, because opening the viewer
  // takes focus and closes the keypad: the viewer and a scan in progress must outlive the bar.
  // The viewer offers Retake to replace the photo and Delete to remove it.
  import { onMount } from 'svelte'
  import type { RaceViewModelBase } from '../viewModels/RaceViewModelBase.svelte'
  import type { Race } from '../models/race'
  import { canScan as deviceCanScan } from '../lib/scanCard'
  import { onScanViewModel } from '../lib/scanCommon'
  import { confirmDialog } from '../lib/dialogs.svelte'
  import PhotoViewerModal from './PhotoViewerModal.svelte'

  interface Props {
    viewModel: RaceViewModelBase<Race>
  }

  let { viewModel }: Props = $props()

  let scannerAvailable = $state(false)
  let showPhoto = $state(false)
  onMount(async () => { scannerAvailable = await deviceCanScan() })

  const imagePath = $derived(viewModel.race.imagePath)

  async function onScan() {
    showPhoto = await onScanViewModel(viewModel)
  }

  /** Open the viewer when the card has a photo, otherwise scan one (when this device can). */
  export function showOrTake(): void {
    if (imagePath) showPhoto = true
    else if (scannerAvailable) void onScan()
  }

  /** This device can scan a card. */
  export function canScan(): boolean {
    return scannerAvailable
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
    } finally {
      deleting = false
    }
  }
</script>

{#if showPhoto && imagePath}
  <PhotoViewerModal {imagePath} {onDelete} onRetake={scannerAvailable ? onRetake : undefined} onClose={() => { showPhoto = false }} />
{/if}
