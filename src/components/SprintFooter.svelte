<script lang="ts">
  import { SprintViewModel } from "../viewModels/viewModels.svelte"
  function formatTime(value: number): string {
    return isNaN(value) ? '--' : value.toString().padStart(2, '0')
  }
  let { viewModel }: { viewModel: SprintViewModel } = $props()
  let hour = $derived(formatTime(viewModel.score.score.hour))
  let minute = $derived(formatTime(viewModel.score.score.minute))
  let second = $derived(formatTime(viewModel.score.score.second))
  
</script>

<div class="flex items-center justify-end gap-2 md:gap-6 flex-wrap">
  <div class="mx-3 w-0px h-10 bg-border"></div>
  <div class="text-right">
    <p data-cy="score-hour" class="mono text-4xl font-500 text-foreground">{hour}</p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Hour{viewModel.score.score.hour !== 1 ? "s" : ""}</p>
  </div>
  <div class="w-px h-10 bg-border"></div>
  <div class="text-right">
    <p data-cy="score-minute" class="mono text-4xl font-500 text-foreground">{minute}</p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Minute{viewModel.score.score.minute !== 1 ? "s" : ""}</p>
  </div>
  <div class="w-px h-10 bg-border"></div>
  <div class="text-right">
    <p data-cy="score-second" class="mono text-4xl font-500 text-foreground">{second}</p>
    <p class="text-xs text-muted-foreground uppercase tracking-wider mb-0.5">Second{viewModel.score.score.second !== 1 ? "s" : ""}</p>
  </div>
</div>
