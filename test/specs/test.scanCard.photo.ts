import { beforeEach, describe, expect, it, vi } from 'vitest'

// Scanner flag off: scanCard takes a plain camera photo instead of running OCR.
vi.mock('../../src/lib/env', () => ({ config: { enableScanner: false } }))
vi.mock('@capacitor/camera', async (orig) => ({
  ...(await orig<typeof import('@capacitor/camera')>()),
  Camera: {
    checkPermissions: vi.fn(),
    requestPermissions: vi.fn(),
    takePhoto: vi.fn(),
  },
}))
vi.mock('@capacitor/filesystem', async (orig) => ({
  ...(await orig<typeof import('@capacitor/filesystem')>()),
  Filesystem: { mkdir: vi.fn(), copy: vi.fn() },
}))

import { Camera, CameraErrorCode } from '@capacitor/camera'
import { Filesystem } from '@capacitor/filesystem'
import { scanCard } from '../../src/lib/scanCard'

const camera = vi.mocked(Camera)
const fs = vi.mocked(Filesystem)

describe('scanCard (photo only, scanner disabled)', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    camera.checkPermissions.mockResolvedValue({ camera: 'granted' } as any)
    camera.takePhoto.mockResolvedValue({ uri: 'file:///tmp/x.jpeg', metadata: { format: 'jpeg' } } as any)
    fs.mkdir.mockResolvedValue(undefined as any)
    fs.copy.mockResolvedValue({ uri: 'file:///data/r1/scans/x.jpeg' } as any)
  })

  it('saves the photo under the race folder and returns its relative path', async () => {
    const outcome = await scanCard('r1')
    expect(outcome.status).toBe('photo')
    const path = (outcome as { imagePath: string }).imagePath
    expect(path).toMatch(/^r1\/scans\/scoreCard-\d+\.jpeg$/)
    expect(fs.copy).toHaveBeenCalledWith(expect.objectContaining({ from: 'file:///tmp/x.jpeg', to: path }))
  })

  it('asks for permission when it is still undecided', async () => {
    camera.checkPermissions.mockResolvedValue({ camera: 'prompt' } as any)
    camera.requestPermissions.mockResolvedValue({ camera: 'granted' } as any)
    expect((await scanCard('r1')).status).toBe('photo')
    expect(camera.requestPermissions).toHaveBeenCalled()
  })

  it.each(['denied', 'prompt'])('is unavailable when permission ends up %s', async (state) => {
    camera.checkPermissions.mockResolvedValue({ camera: state } as any)
    camera.requestPermissions.mockResolvedValue({ camera: state } as any)
    expect((await scanCard('r1')).status).toBe('unavailable')
    expect(camera.takePhoto).not.toHaveBeenCalled()
  })

  it.each([
    [{ code: CameraErrorCode.TakePhotoCancelled }],
    [{ code: CameraErrorCode.EditPhotoCancelled }],
    [{ message: 'User cancelled photos app' }],
  ])('treats a user cancel as cancelled (%j)', async (error) => {
    camera.takePhoto.mockRejectedValue(error)
    expect((await scanCard('r1')).status).toBe('cancelled')
    expect(fs.copy).not.toHaveBeenCalled()
  })

  it('reports no camera hardware as unavailable', async () => {
    camera.takePhoto.mockRejectedValue({ code: CameraErrorCode.NoCameraAvailable })
    expect((await scanCard('r1')).status).toBe('unavailable')
  })

  it('reports other camera failures as errors, not cancels', async () => {
    camera.takePhoto.mockRejectedValue({ code: CameraErrorCode.TakePhotoFailed, message: 'boom' })
    expect(await scanCard('r1')).toEqual({ status: 'error', message: 'boom' })
  })

  it('reports a missing photo uri as an error', async () => {
    camera.takePhoto.mockResolvedValue({} as any)
    expect((await scanCard('r1')).status).toBe('error')
  })

  it('reports storage failures as errors, not cancels', async () => {
    fs.copy.mockRejectedValue(new Error('disk full'))
    expect(await scanCard('r1')).toEqual({ status: 'error', message: 'disk full' })
  })

  it('tolerates a folder that already exists', async () => {
    fs.mkdir.mockRejectedValue(new Error('Directory already exists'))
    expect((await scanCard('r1')).status).toBe('photo')
  })
})
