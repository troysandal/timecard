import { toSprint, type Race, type SprintRace, type TimeKeeperRace } from '../models/race'
import { ScoreKeeper } from './scoring/timekeeper.scoring'
import { scoreString } from './SprintUtil'

/** A race's score as shown on its Home card. */
export type ScoreSummary = {
  text: string
  /** The two numbers in a time keeper's `text`, so each can have its own color. */
  timeKeeper?: { points: number; emergencyPoints: number }
  /** Screen-reader wording for `text`. */
  label: string
  empty: boolean
  disqualified: boolean
}

export function scoreSummary(race: Race): ScoreSummary {
  switch (race.raceType) {
    case 'time_keeper':
      return timeKeeperSummary(race)
    case 'sprint':
      return sprintSummary(race)
    default: {
      const unknown: never = race
      throw new Error(`Unknown race type ${JSON.stringify(unknown)}`)
    }
  }
}

function noScore(text: string): ScoreSummary {
  return { text, label: 'No score yet', empty: true, disqualified: false }
}

function timeKeeperSummary(race: TimeKeeperRace): ScoreSummary {
  const { points, emergencyPoints, disqualified, nonDroppedChecks } = ScoreKeeper.scoreEnduro(race.timeCard)
  if (nonDroppedChecks === 0) return noScore('--(---)')
  const spoken = `${plural(points, 'point')}, ${plural(emergencyPoints, 'emergency point')}`
  return {
    text: `${points}(${emergencyPoints})`,
    timeKeeper: { points, emergencyPoints },
    label: disqualified ? `Disqualified, ${spoken}` : `Score ${spoken}`,
    empty: false,
    disqualified,
  }
}

function sprintSummary(race: SprintRace): ScoreSummary {
  const seconds = toSprint(race.timeCard).score
  if (isNaN(seconds)) return noScore('--:--:--')
  const spoken = [
    plural(Math.floor(seconds / 3600), 'hour'),
    plural(Math.floor((seconds % 3600) / 60), 'minute'),
    plural(seconds % 60, 'second'),
  ].join(' ')
  return { text: scoreString(seconds), label: `Total time ${spoken}`, empty: false, disqualified: false }
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}
