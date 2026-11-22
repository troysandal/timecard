// scanCard.ts
import { TimeCardScanner, type ScanResult } from 'timecard-scanner';
import { CheckpointTypes, type Checkpoint } from "../models/timekeeper"
import type { SprintTestData, SprintTestTimeData } from "../models/race"
import { PHOTO_DIRECTORY, scanFolder, toImagePath } from "./photos"
import { Camera, CameraErrorCode } from '@capacitor/camera'
import { Filesystem } from '@capacitor/filesystem';
import { config } from "./env"
import { Capacitor } from '@capacitor/core';

/******************** Photo Capture (No OCR) *********************/

async function ensurePermissions() {
  let cam = await Camera.checkPermissions()
  if (cam.camera === 'prompt' || cam.camera === 'prompt-with-rationale') {
    cam = await Camera.requestPermissions({ permissions: ['camera'] })
  }
  // A prompt the user dismissed without answering leaves the state at 'prompt', so require a positive grant.
  if (cam.camera !== 'granted' && cam.camera !== 'limited') throw new Error('Enable camera access in Settings')
}

/** True when `takePhoto` rejected because the user backed out (not because something broke). */
function isCameraCancel(e: any): boolean {
  return e?.code === CameraErrorCode.TakePhotoCancelled ||
    e?.code === CameraErrorCode.EditPhotoCancelled ||
    /cancel/i.test(e?.message ?? '') // older iOS rejects with only "User cancelled photos app"
}

/** True when the camera can't be used at all (access withdrawn, or no camera hardware). */
function isCameraUnavailable(e: any): boolean {
  return e?.code === CameraErrorCode.CameraPermissionDenied || e?.code === CameraErrorCode.NoCameraAvailable
}

async function ensureFolder(path: string) {
  try {
    await Filesystem.mkdir({ path, directory: PHOTO_DIRECTORY, recursive: true })
  } catch (e: any) {
    if (!/exist/i.test(e?.message ?? '')) throw e
  }
}

/**
 * Takes a photo with only @capacitor/camera and saves it under `folder` in PHOTO_DIRECTORY. A placeholder for
 * TimeCardScanner.captureCard (no OCR) until we figure out if and how we can get table scanning working.
 *
 * Throws `{ code: 'UNAVAILABLE' }` when the camera can't be used (access denied or no camera) and
 * `{ code: 'CANCELLED' }` when the user backs out of the camera. Any other camera or storage failure propagates as
 * an ordinary error.
 *
 * @param folder Sub folder of PHOTO_DIRECTORY where the photo goes.
 * @returns The saved photo's path, relative to PHOTO_DIRECTORY.
 */
async function takeAndSavePhoto(folder: string): Promise<string> {
  try {
    await ensurePermissions()
  } catch {
    throw { code: 'UNAVAILABLE' };
  }

  let photo
  try {
    photo = await Camera.takePhoto({
      quality: 90,
      editable: 'in-app',
      correctOrientation: true,
      includeMetadata: true,
    })
  } catch (e) {
    if (isCameraCancel(e)) throw { code: 'CANCELLED' }
    if (isCameraUnavailable(e)) throw { code: 'UNAVAILABLE' }
    throw e
  }
  if (!photo.uri) throw new Error('Camera returned no photo')

  const imagePath = `${folder}/scoreCard-${Date.now()}.${photo.metadata?.format ?? "jpeg"}`;
  await ensureFolder(folder)
  await Filesystem.copy({ from: photo.uri, to: imagePath, toDirectory: PHOTO_DIRECTORY })
  return imagePath
}

/******************** Card Scan / OCR Core  *********************/

export type ScanOutcome =
  | { status: 'ok'; result: ScanResult; imagePath: string }
  | { status: 'photo'; imagePath: string } // photo only (scanner disabled): nothing to read
  | { status: 'cancelled' }
  | { status: 'no-table'; imagePath?: string } // photo taken, nothing readable
  | { status: 'unavailable' }
  | { status: 'busy' } // the plugin was already capturing
  | { status: 'error'; message: string };

export async function canScan(): Promise<boolean> {
  if (config.enableScanner) {
    return (await TimeCardScanner.isAvailable()).available;
  } else {
    return Promise.resolve(Capacitor.isNativePlatform());
  }
}

export async function scanCard(id:string): Promise<ScanOutcome> {
  try {
    if (!config.enableScanner) {
      return { status: 'photo', imagePath: await takeAndSavePhoto(scanFolder(id)) };
    }
    const result = await TimeCardScanner.captureCard({ directory: PHOTO_DIRECTORY, folder: scanFolder(id) });
    return { status: 'ok', result, imagePath: toImagePath(id, result.image.path) };
  } catch (e: any) {
    switch (e.code) {
      case 'CANCELLED':
        return { status: 'cancelled' }; // user backed out; not an error
      case 'UNAVAILABLE':
        return { status: 'unavailable' };
      case 'BUSY':
        return { status: 'busy' };
      case 'NO_TABLE':
        // The photo was saved; e.data.image.path / webPath point at it.
        const path: string | undefined = e.data?.image?.path;
        return { status: 'no-table', imagePath: path ? toImagePath(id, path) : undefined };
      default:
        return { status: 'error', message: e.message ?? String(e) };
    }
  }
}

/******************** Time Keeper Scanning  *********************/

const SECRET_SECONDS = 30

// Cells from the scanner only contain [0-9:], so no character normalization.
// Always returns a check; unreadable rows become a dropped Secret with NaN minute.
export function parseRow(c1: string, c2: string): Checkpoint {
  const fallback: Checkpoint = { type: CheckpointTypes.Secret, minute: NaN, seconds: SECRET_SECONDS, drop: true }
  const joined = c2 ? `${c1}:${c2}` : c1
  const text = joined.replace(/:+/g, ':').replace(/^:|:$/g, '')

  const emergency = (minute: number, seconds: number): Checkpoint =>
    seconds > 59 ? fallback : { type: CheckpointTypes.Emergency, minute, seconds, drop: false }

  let m = /^(\d+):(\d{1,2})$/.exec(text)
  if (m) return emergency(parseInt(m[1]!), parseInt(m[2]!))

  m = /^(\d{2,})(\d{2})$/.exec(text) // mmss with no separator, 4+ digits (3 digits is a Secret)
  if (m) return emergency(parseInt(m[1]!), parseInt(m[2]!))

  if (/^\d{1,3}$/.test(text)) { // minutes can exceed 99
    return { type: CheckpointTypes.Secret, minute: parseInt(text), seconds: SECRET_SECONDS, drop: false }
  }
  return fallback
}

export type ScanRow = { c1: string; c2: string; c3: string }

const isEmptyRow = (r: ScanRow) => !r.c1 && !r.c2 && !r.c3

// Trailing blank rows are dropped; blank rows in the middle are kept to preserve positions.
function trimTrailingEmptyRows(rows: ScanRow[]): ScanRow[] {
  let end = rows.length
  while (end > 0 && isEmptyRow(rows[end - 1]!)) end--
  return rows.slice(0, end)
}

export function scanToCheckpoints(rows: ScanRow[]): Checkpoint[] {
  return trimTrailingEmptyRows(rows).map(r => parseRow(r.c1 ?? '', r.c2 ?? ''))
}

/*********************** Sprint Scanning  ************************/

const unreadableTime = (): SprintTestTimeData => ({ hour: NaN, minute: NaN, second: NaN })

const HMM_OR_HHMM_OPTIONAL_SS = /^(?<hour>\d{1,2})(?<minute>\d{2})(?<second>\d{2})?$/

const isTimeOfDay = ({ hour, minute, second }: SprintTestTimeData) =>
  hour <= 23 && minute <= 59 && second <= 59

// ['9:26', '29'] -> '92629', ['158', '26'] -> '15826', ['9:5:7'] -> '90507', ['2:2830'] -> '22830'
function joinIntoDigits(parts: string[]): string | undefined {
  const [leading = '', ...pairs] = parts.join(':').split(':').filter(Boolean);
  const fusedMinuteSecond = pairs.length === 1 && pairs[0]?.length === 4;
  if (!fusedMinuteSecond && pairs.some(pair => pair.length > 2)) return undefined;
  return leading + pairs.map(pair => pair.padStart(2, '0')).join('');
}

export function parseSprintTime(...parts: string[]): SprintTestTimeData {
  const groups = HMM_OR_HHMM_OPTIONAL_SS.exec(joinIntoDigits(parts) ?? '')?.groups
  if (!groups) return unreadableTime()

  const time = {
    hour: Number(groups.hour),
    minute: Number(groups.minute),
    second: Number(groups.second ?? 0),
  }
  return isTimeOfDay(time) ? time : unreadableTime()
}

export function scanToSprintTests(rows: ScanRow[]): SprintTestData[] {
  const trimmed = trimTrailingEmptyRows(rows)
    .map((row) => `${row.c1 ?? ''}:${row.c2 ?? ''}:${row.c3 ?? ''}`);
  
  // @todo - for odd rows, add second empty sprint time as NaNs
  if ((trimmed.length % 2) !== 0) {
    return []
  }
  
  const result: SprintTestData[] = []
  
  for (let ix = 0 ; ix < trimmed.length ; ix = ix + 2) {
    result.push({
      enter: parseSprintTime(trimmed[ix]!),
      exit: parseSprintTime(trimmed[ix + 1]!),
    })
  }
  return result
}