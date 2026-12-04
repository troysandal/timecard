/// <reference types="cypress" />

import {
  seedRace,
  visitHome,
  rows,
  rowNames,
  addRace,
  openRace,
  expectClean,
  expectDirty,
  saveAndExpectClean,
  expectConfirm,
  answerConfirm,
  expectNoConfirm,
  UNSAVED_MSG,
} from './app_util'

const TK = seedRace('tk1', 'Time Keeper Race', 'time_keeper', '2026-03-01T10:00:00Z')
const SP = seedRace('sp1', 'Sprint Race', 'sprint', '2026-02-01T10:00:00Z')

const rename = (name: string) => cy.getBySel('race-name-input').clear().type(name)
const nameInput = () => cy.getBySel('race-name-input')

// The plugin's web fallback is a real dialog with a native date input, so tests drive it directly.
const pickerDialog = () => cy.get('[role=dialog] input[type=date]')
const pickDate = (date: string) => {
  cy.getBySel('race-date-button').click()
  pickerDialog().should('be.visible').invoke('val', date).trigger('input').trigger('change')
  cy.contains('[role=dialog] button', 'OK').click()
  cy.get('[role=dialog]').should('not.exist')
}
const localToday = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

// Each race kind gets the same suite, plus a few kind specific edits.
const kinds = [
  { label: 'Time Keeper', race: TK, id: 'tk1', name: 'Time Keeper Race', type: 'time_keeper' as const },
  { label: 'Sprint', race: SP, id: 'sp1', name: 'Sprint Race', type: 'sprint' as const },
]

describe('Edit Page', () => {
  // Cypress hangs starting the next test if one ends on a dirty Edit page
  // whose back navigation was declined (popstate re-pushed the Edit entry).
  // Always leave the Edit page, discarding anything unsaved, when a test ends.
  afterEach(() => {
    cy.location('hash').then((hash) => {
      if (!hash.startsWith('#/edit/')) return
      cy.get('body').then(($body) => {
        // A dirty page asks before it lets go.
        const dirty = $body.find('[data-cy=save-button].bg-primary').length > 0
        cy.go('back')
        if (dirty) answerConfirm(true)
        cy.location('hash').should('eq', '#/')
      })
    })
  })

  kinds.forEach(({ label, race, id, name, type }) => {
    const hash = `#/edit/${id}`

    describe(`${label}: scan button`, () => {
      // With VITE_ENABLE_CARD_SCANNER off, scanning is a native-only camera photo (canScan checks
      // Capacitor.isNativePlatform), so the browser and PWA must not offer a button that can't work.
      // With it on, canScan asks the plugin instead, so this assertion doesn't apply.
      it('is not offered in the browser', function () {
        if (Cypress.expose('ENABLE_CARD_SCANNER')) this.skip()
        openRace([race])
        // Reset renders right beside Scan; once it is there, canScan() (resolved in onMount) has had its turn.
        cy.contains('button', 'Reset').should('be.visible')
        cy.wait(100)
        cy.getBySel('scan-button').should('not.exist')
      })
    })

    describe(`${label}: dirty indicator`, () => {
      it('is clean when a seeded race is opened', () => {
        openRace([race])
        expectClean()
      })

      it('is clean when a new race is created', () => {
        visitHome()
        addRace(type)
        expectClean()
      })

      it('goes dirty on rename, and clean again when the name is restored', () => {
        openRace([race])
        rename('Something Else')
        expectDirty()
        rename(name)
        expectClean()
      })
    })

    describe(`${label}: race date`, () => {
      // The plugin's web dialog calls input.showPicker(), which needs a real user gesture;
      // Cypress's synthetic click doesn't count. The dialog itself works, so ignore only that error.
      beforeEach(() => {
        cy.on('uncaught:exception', (err) => !err.message.includes('showPicker'))
      })

      it('defaults a new race to today', () => {
        visitHome()
        addRace(type)
        cy.getBySel('race-date-button').should('have.text', localToday())
      })

      it('lines up with the Name input, dated or not', () => {
        const edges = () =>
          cy.getBySel('race-name-input').then(($n) =>
            cy.getBySel('race-date-button').then(($d) => {
              const n = $n[0]!.getBoundingClientRect()
              const d = $d[0]!.getBoundingClientRect()
              expect(Math.abs(n.top - d.top), 'top').to.be.lessThan(0.5)
              expect(Math.abs(n.bottom - d.bottom), 'bottom').to.be.lessThan(0.5)
            })
          )
        openRace([race])
        edges()
        pickDate('2026-05-02')
        edges()
      })

      it('shows "Set date" for a race with no date', () => {
        openRace([race])
        cy.getBySel('race-date-button').should('contain.text', 'Set date')
      })

      it('goes dirty when picked, saves, and persists across reload', () => {
        openRace([race])
        pickDate('2026-05-02')
        cy.getBySel('race-date-button').should('have.text', '2026-05-02')
        saveAndExpectClean()
        cy.reload()
        cy.getBySel('race-date-button').should('have.text', '2026-05-02')
        expectClean()
      })

      it('keeps the date and stays clean when the picker is cancelled', () => {
        openRace([seedRace(id, name, type, '2026-03-01T10:00:00Z', '2026-05-02')])
        cy.getBySel('race-date-button').click()
        cy.contains('[role=dialog] button', 'Cancel').click()
        cy.getBySel('race-date-button').should('have.text', '2026-05-02')
        expectClean()
      })
    })

    describe(`${label}: Save button`, () => {
      it('saves, goes clean, and persists across reload', () => {
        openRace([race])
        rename('Saved Name')
        saveAndExpectClean()

        cy.reload()
        cy.location('hash').should('eq', hash)
        nameInput().should('have.value', 'Saved Name')
        expectClean()
      })

      it('goes dirty again when edited after a save', () => {
        openRace([race])
        rename('First')
        saveAndExpectClean()
        rename('Second')
        expectDirty()
        saveAndExpectClean()
      })

      it('is harmless when clicked while clean', () => {
        openRace([race])
        cy.getBySel('save-button').click()
        expectClean()
        cy.reload()
        nameInput().should('have.value', name)
        expectClean()
      })

      it('lets you leave with Back without a confirm after saving', () => {
        openRace([race])
        rename('Saved Name')
        saveAndExpectClean()
        cy.getBySel('back-button').click()
        cy.location('hash').should('eq', '#/')
        expectNoConfirm()
        rowNames().eq(0).should('contain.text', 'Saved Name')
      })
    })

    describe(`${label}: Back button`, () => {
      it('goes Home without a confirm when clean', () => {
        openRace([race])
        cy.getBySel('back-button').click()
        cy.location('hash').should('eq', '#/')
        rows().should('have.length', 1)
        expectNoConfirm()
      })

      it('stays on Edit when the discard confirm is declined', () => {
        openRace([race])
        rename('Unsaved')
        cy.getBySel('back-button').click()

        expectConfirm(UNSAVED_MSG)
        answerConfirm(false)
        cy.location('hash').should('eq', hash)
        nameInput().should('have.value', 'Unsaved')
        expectDirty()
      })

      it('can still leave after declining once', () => {
        openRace([race])
        rename('Unsaved')
        cy.getBySel('back-button').click()
        answerConfirm(false)
        cy.location('hash').should('eq', hash)

        cy.getBySel('back-button').click()
        expectConfirm(UNSAVED_MSG)
        answerConfirm(true)
        cy.location('hash').should('eq', '#/')
        rowNames().eq(0).should('contain.text', name)
      })

      it('discards the edits when the confirm is accepted', () => {
        openRace([race])
        rename('Unsaved')
        cy.getBySel('back-button').click()
        answerConfirm(true)
        cy.location('hash').should('eq', '#/')
        rowNames().eq(0).should('contain.text', name)

        rows().eq(0).find('[data-cy="race-edit"]').click()
        nameInput().should('have.value', name)
        expectClean()
      })
    })

    describe(`${label}: browser back and forward`, () => {
      it('goes Home without a confirm when clean', () => {
        openRace([race])
        cy.go('back')
        cy.location('hash').should('eq', '#/')
        rows().should('have.length', 1)
        expectNoConfirm()
      })

      it('stays on Edit when dirty and the confirm is declined', () => {
        openRace([race])
        rename('Unsaved')
        cy.go('back')

        expectConfirm(UNSAVED_MSG)
        answerConfirm(false)
        cy.location('hash').should('eq', hash)
        nameInput().should('have.value', 'Unsaved')
        expectDirty()
      })

      it('goes Home and discards when dirty and the confirm is accepted', () => {
        openRace([race])
        rename('Unsaved')
        cy.go('back')

        expectConfirm(UNSAVED_MSG)
        answerConfirm(true)
        cy.location('hash').should('eq', '#/')
        rowNames().eq(0).should('contain.text', name)
        cy.reload()
        rowNames().eq(0).should('contain.text', name)
      })

      it('asks again on every back attempt after a decline', () => {
        openRace([race])
        rename('Unsaved')
        cy.go('back')
        expectConfirm(UNSAVED_MSG)
        answerConfirm(false)
        cy.location('hash').should('eq', hash)
        cy.go('back')
        expectConfirm(UNSAVED_MSG)
        answerConfirm(false)
        cy.location('hash').should('eq', hash)

        cy.go('back')
        expectConfirm(UNSAVED_MSG)
        answerConfirm(true)
        cy.location('hash').should('eq', '#/')
      })

      it('handles navigation one step at a time: a forward while the discard dialog is open waits for the answer', () => {
        // The dialog is asynchronous, so a second popstate can arrive while it is open. If it were
        // handled at once, answering Discard afterwards would blank the Edit page that the URL
        // (now back on #/edit/...) says is showing.
        openRace([race])
        rename('Unsaved')
        cy.go('back')
        expectConfirm(UNSAVED_MSG)
        cy.go('forward')
        answerConfirm(true)

        cy.location('hash').should('eq', hash)
        nameInput().should('have.value', name)
        expectClean()
        expectNoConfirm()
      })

      it('does not ask after a save', () => {
        openRace([race])
        rename('Saved Name')
        saveAndExpectClean()
        cy.go('back')
        cy.location('hash').should('eq', '#/')
        expectNoConfirm()
      })

      it('reopens the saved race on forward, clean', () => {
        openRace([race])
        rename('Saved Name')
        saveAndExpectClean()
        cy.go('back')
        cy.location('hash').should('eq', '#/')

        cy.go('forward')
        cy.location('hash').should('eq', hash)
        nameInput().should('have.value', 'Saved Name')
        expectClean()
      })

      it('reopens the original values on forward after a discard, clean', () => {
        openRace([race])
        rename('Unsaved')
        cy.go('back')
        answerConfirm(true)
        cy.location('hash').should('eq', '#/')

        cy.go('forward')
        cy.location('hash').should('eq', hash)
        nameInput().should('have.value', name)
        expectClean()
      })

      it('guards a deep linked Edit page too', () => {
        visitHome([race], hash)
        rename('Unsaved')
        cy.go('back')
        answerConfirm(false)
        cy.location('hash').should('eq', hash)
        nameInput().should('have.value', 'Unsaved')

        cy.go('back')
        answerConfirm(true)
        cy.location('hash').should('eq', '#/')
        rows().should('have.length', 1)
      })
    })
  })

  describe('Time Keeper: what makes it dirty', () => {
    beforeEach(() => openRace([TK]))

    it('rider minute', () => {
      cy.getBySel('rider-minute').first().clear().type('17')
      expectDirty()
    })

    it('format', () => {
      cy.getBySel('format-select').select('BrandX')
      expectDirty()
      cy.getBySel('format-select').select('AMA')
      expectClean()
    })

    it('adding a check', () => {
      cy.getBySel('add-check').first().click()
      expectDirty()
    })
  })

  describe('Sprint: what makes it dirty', () => {
    beforeEach(() => openRace([SP]))

    it('adding a test', () => {
      cy.getBySel('add-test').first().click()
      expectDirty()
    })

    it('entering a time', () => {
      cy.getBySel('add-test').first().click()
      saveAndExpectClean()
      cy.get('tbody tr:last-child input.enterTime').eq(0).clear().type('09')
      expectDirty()
    })
  })

  // Tapping View must not pull focus out of a row input, so closing the photo puts it back there.
  // Row inputs only: the race details keep the default behaviour.
  const withPhoto = (r: object) => ({ ...r, imagePath: 'x/scoreCard-1.jpeg' })
  const photoKinds = [
    { label: 'Time Keeper', race: withPhoto(TK), add: 'add-check' },
    { label: 'Sprint', race: withPhoto(SP), add: 'add-test' },
  ]

  photoKinds.forEach(({ label, race, add }) => {
    describe(`${label}: photo button`, () => {
      it('is a single icon button that opens the viewer when a photo is attached', () => {
        openRace([race])
        cy.getBySel('view-photo').find('svg').should('exist')
        cy.contains('button', 'View').should('not.exist')
        cy.getBySel('view-photo').click()
        cy.getBySel('photo-viewer').should('exist')
        // The browser has no camera, so there is nothing to retake with. Give canScan() (resolved in onMount) its
        // turn first, as the scan button test does, so a late Retake would be caught.
        if (!Cypress.expose('ENABLE_CARD_SCANNER')) {
          cy.wait(100)
          cy.getBySel('retake-photo').should('not.exist')
        }
      })
    })

    describe(`${label}: photo viewer close and delete`, () => {
      beforeEach(() => {
        openRace([race])
        cy.getBySel('view-photo').click()
      })

      it('closes with a round icon button', () => {
        cy.getBySel('close-photo').should('have.attr', 'aria-label', 'Close').find('svg').should('exist')
      })

      it('keeps the photo when the delete confirm is cancelled', () => {
        cy.getBySel('delete-photo').click()
        answerConfirm(false)
        cy.getBySel('photo-viewer').should('exist')
        cy.getBySel('view-photo').should('exist')
        expectClean()
      })

      it('removes the photo when the delete confirm is accepted', () => {
        cy.getBySel('delete-photo').click()
        answerConfirm(true)
        cy.getBySel('photo-viewer').should('not.exist')
        cy.getBySel('view-photo').should('not.exist')
        expectDirty()
        saveAndExpectClean()
        cy.getBySel('view-photo').should('not.exist')
      })
    })

    describe(`${label}: photo viewer zoom`, () => {
      // Two fingers, each a pointer id. Moves are relative to the wrapper's centre.
      const touch = (id: number, x: number, y: number) => ({
        pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y, force: true,
      })
      const scale = () => cy.getBySel('photo-zoom').invoke('attr', 'data-scale').then(Number)

      beforeEach(() => {
        // Freeze Date only, so the 300ms double-tap window can't be missed on a slow runner.
        cy.clock(Date.now(), ['Date'])
        cy.intercept('GET', '**/scoreCard-1.jpeg*', { fixture: 'scorecard.png' })
        openRace([race])
        cy.getBySel('view-photo').click()
        cy.getBySel('photo-zoom').find('img').should('be.visible')
      })

      it('opens at the fitted size', () => {
        scale().should('eq', 1)
      })

      it('zooms in with a pinch and never out past the fitted size', () => {
        cy.getBySel('photo-zoom').then(($el) => {
          const r = $el[0]!.getBoundingClientRect()
          const cx = r.left + r.width / 2
          const cy0 = r.top + r.height / 2
          const z = cy.getBySel('photo-zoom')
          z.trigger('pointerdown', touch(1, cx - 20, cy0))
          z.trigger('pointerdown', touch(2, cx + 20, cy0))
          z.trigger('pointermove', touch(1, cx - 60, cy0))
          z.trigger('pointermove', touch(2, cx + 60, cy0))
          z.trigger('pointerup', touch(1, cx - 60, cy0))
          z.trigger('pointerup', touch(2, cx + 60, cy0))
          scale().should('be.within', 2.9, 3.1)
          cy.getBySel('photo-zoom').find('img').should('have.css', 'transform').and('match', /^matrix\((2\.9\d*|3(\.\d*)?), 0, 0, /)

          // Pinch back in further than the start: stops at 1.
          z.trigger('pointerdown', touch(1, cx - 100, cy0))
          z.trigger('pointerdown', touch(2, cx + 100, cy0))
          z.trigger('pointermove', touch(1, cx - 2, cy0))
          z.trigger('pointermove', touch(2, cx + 2, cy0))
          z.trigger('pointerup', touch(1, cx - 2, cy0))
          z.trigger('pointerup', touch(2, cx + 2, cy0))
          scale().should('eq', 1)
        })
      })

      it('toggles with a double tap', () => {
        const tap = () => {
          cy.getBySel('photo-zoom').trigger('pointerdown', touch(1, 100, 300))
          cy.getBySel('photo-zoom').trigger('pointerup', touch(1, 100, 300))
        }
        tap()
        tap()
        scale().should('eq', 2.5)
        tap()
        tap()
        scale().should('eq', 1)
      })

      it('only pans once zoomed', () => {
        const transform = () => cy.getBySel('photo-zoom').find('img').invoke('css', 'transform')
        cy.getBySel('photo-zoom').trigger('pointerdown', touch(1, 100, 300))
        cy.getBySel('photo-zoom').trigger('pointermove', touch(1, 160, 340))
        cy.getBySel('photo-zoom').trigger('pointerup', touch(1, 160, 340))
        transform().should('match', /^(none|matrix\(1, 0, 0, 1, 0, 0\))$/)
      })

      it('is still closable after zooming', () => {
        cy.getBySel('photo-zoom').trigger('pointerdown', touch(1, 100, 300))
        cy.getBySel('photo-zoom').trigger('pointerup', touch(1, 100, 300))
        cy.getBySel('photo-zoom').trigger('pointerdown', touch(1, 100, 300))
        cy.getBySel('photo-zoom').trigger('pointerup', touch(1, 100, 300))
        cy.getBySel('close-photo').click()
        cy.getBySel('photo-viewer').should('not.exist')
      })
    })

    describe(`${label}: photo viewer focus`, () => {
      beforeEach(() => {
        openRace([race])
        cy.getBySel(add).first().click()
        // Adding a row focuses it; remember which input that is.
        cy.focused().should('match', 'tbody input').then(($el) => cy.wrap($el).as('input'))
      })

      it('returns focus to the row input after Close', () => {
        cy.getBySel('view-photo').click()
        cy.getBySel('photo-viewer').should('exist')
        cy.getBySel('close-photo').click()
        cy.getBySel('photo-viewer').should('not.exist')
        cy.focused().then(($f) => cy.get('@input').then(($el) => expect($f[0]).to.equal($el[0])))
      })

      it('returns focus to the row input after Escape', () => {
        cy.getBySel('view-photo').click()
        cy.get('body').type('{esc}')
        cy.getBySel('photo-viewer').should('not.exist')
        cy.focused().then(($f) => cy.get('@input').then(($el) => expect($f[0]).to.equal($el[0])))
      })

      it('does not take over focus when it was in the race details', () => {
        nameInput().focus()
        cy.getBySel('view-photo').click()
        cy.getBySel('close-photo').click()
        cy.focused().should('not.match', 'tbody input')
      })
    })
  })

  describe('multiple races', () => {
    it('does not carry dirty state from a discarded race into the next one', () => {
      openRace([TK, SP], 0)
      rename('Unsaved')
      expectDirty()
      cy.getBySel('back-button').click()
      answerConfirm(true)
      cy.location('hash').should('eq', '#/')

      rows().eq(1).find('[data-cy="race-edit"]').click()
      cy.location('hash').should('eq', '#/edit/sp1')
      nameInput().should('have.value', 'Sprint Race')
      expectClean()

      // and leaving the clean race must not prompt
      cy.getBySel('back-button').click()
      cy.location('hash').should('eq', '#/')
      expectNoConfirm()
    })
  })
})
