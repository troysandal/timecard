/// <reference types="cypress" />

import { visitHome, addRace, answerConfirm, expectClean, saveAndExpectClean, rows } from './app_util'

describe('Sprint Enduro', () => {
  function verifyNumberOfChecks(expected: number) {
    cy.get('tbody tr').should('have.length', expected)
  }

  describe('Standard Format', () => {
    function createTest(enter: string, exit: string) {
      cy.getBySel('add-test').first().click()
      cy.get('tbody tr:last-child').within(() => {
        let fragments = enter.split(':')
        cy.get('input.enterTime').eq(0).clear().type(fragments[0])
        cy.get('input.enterTime').eq(1).clear().type(fragments[1])
        cy.get('input.enterTime').eq(2).clear().type(fragments[2])
        fragments = exit.split(':')
        cy.get('input.exitTime').eq(0).clear().type(fragments[0])
        cy.get('input.exitTime').eq(1).clear().type(fragments[1])
        cy.get('input.exitTime').eq(2).clear().type(fragments[2])
      })
    }

    function deleteTest(index: number) {
      cy.get('tbody tr').eq(index).find('input.enterTime').eq(0).focus()
      cy.getBySel('delete-test').click()
      answerConfirm(true)
    }

    function checkScore(expected: string) {
      const sels = ['hour', 'minute', 'second']
      expected.split(':').forEach((v, ix) => {
        cy.getBySel(`score-${sels[ix]}`).should('have.text', v)
      })
    }

    beforeEach(() => {
      visitHome()
      addRace('sprint')
      expectClean() // a brand new race starts clean
    })

    it('can be empty', () => {  
      deleteTest(0)
      verifyNumberOfChecks(0)
      saveAndExpectClean()
    })

    it('supports 24 hour time', () => {  
      deleteTest(0)

      createTest('09:18:00', '09:47:19')
      createTest('09:56:20', '10:03:32')
      createTest('10:32:40', '11:20:01')
      createTest('12:28:20', '12:53:09')
      createTest('12:59:40', '13:06:10')
      createTest('13:22:00', '14:09:04')
      createTest('14:21:40', '14:24:28')

      checkScore('02:45:03')
      saveAndExpectClean()
    })

    it('supports am/pm', () => {
      deleteTest(0)

      createTest('09:18:00', '09:47:19')
      createTest('09:56:20', '10:03:32')
      createTest('10:32:40', '11:20:01')
      createTest('12:28:20', '12:53:09')
      createTest('12:59:40', '1:06:10')
      createTest('1:22:00', '2:09:04')
      createTest('2:21:40', '2:24:28')

      checkScore('02:45:03')
      saveAndExpectClean()
    })

    it('advances on 00', () => {
      cy.get('tbody tr:last-child').within(() => {
        cy.get('input.enterTime').eq(0).clear().type('00')
        cy.get('input.enterTime').eq(1).should('have.focus')
      })
      saveAndExpectClean()
    })

    it('can delete single sprint', () => {
      deleteTest(0)

      createTest('01:00:00', '01:20:00')
      createTest('02:00:00', '02:15:00')
      createTest('03:00:00', '03:30:00')

      checkScore('01:05:00')
      deleteTest(1)
      checkScore('00:50:00')
      saveAndExpectClean()
    })
  })
  
  describe('Delete button', () => {
    beforeEach(() => {
      visitHome()
      addRace('sprint')
    })

    it('is disabled until a row input has focus, and highlights that row', () => {
      cy.getBySel('delete-test').should('be.disabled')
      cy.get('tbody tr').first().find('input.exitTime').eq(1).focus()
      cy.getBySel('delete-test').should('be.enabled')
      cy.get('tbody tr').first().should('have.attr', 'data-selected')
      cy.get('tbody tr').first().find('input.enterTime').eq(0).focus()
      cy.getBySel('delete-test').should('be.enabled')
      cy.get('tbody tr').first().find('input.enterTime').eq(0).blur()
      cy.getBySel('delete-test').should('be.disabled')
    })

    it('stays enabled when focus moves to it from a row (keyboard path)', () => {
      cy.get('tbody tr').first().find('input.exitTime').eq(2).focus()
      cy.getBySel('delete-test').should('be.enabled').focus()
      cy.getBySel('delete-test').should('be.enabled').and('have.focus')
      cy.get('tbody tr').first().should('have.attr', 'data-selected')
    })

    it('keeps the row when cancelled', () => {
      cy.get('tbody tr').first().find('input.enterTime').eq(0).focus()
      cy.getBySel('delete-test').click()
      answerConfirm(false)
      verifyNumberOfChecks(1)
    })
  })

  describe('Pressing Enter key in checkpoint', () => {
    function fillTime(selector: string, time: string) {
      const fragments = time.split(':')
      cy.get(selector).eq(0).clear().type(fragments[0])
      cy.get(selector).eq(1).clear().type(fragments[1])
      cy.get(selector).eq(2).clear().type(fragments[2])
    }

    beforeEach(() => {
      visitHome()
      addRace('sprint')
      expectClean() // a brand new race starts clean
    })

    it('does nothing when the row is blank', () => {
      cy.get('tbody tr:last-child').within(() => {
        cy.get('input.enterTime').eq(0).type('{enter}')
      })
      verifyNumberOfChecks(1)
      expectClean()
    })

    it('does nothing when only the enter time is filled', () => {
      cy.get('tbody tr:last-child').within(() => {
        fillTime('input.enterTime', '09:18:00')
        cy.get('input.enterTime').eq(2).type('{enter}')
      })
      verifyNumberOfChecks(1)
      saveAndExpectClean()
    })

    it('adds a test once the row is a complete, valid test, and focuses the new row', () => {
      cy.get('tbody tr:last-child').within(() => {
        fillTime('input.enterTime', '09:18:00')
        fillTime('input.exitTime', '09:47:19')
        cy.get('input.exitTime').eq(2).type('{enter}')
      })
      verifyNumberOfChecks(2)
      cy.get('tbody tr:last-child input.enterTime').eq(0).should('have.focus')
      saveAndExpectClean()
    })

    it('does nothing in an earlier row, even if valid', () => {
      cy.get('tbody tr:last-child').within(() => {
        fillTime('input.enterTime', '09:18:00')
        fillTime('input.exitTime', '09:47:19')
        cy.get('input.exitTime').eq(2).type('{enter}')
      })
      verifyNumberOfChecks(2)

      cy.get('tbody tr:first-child').within(() => {
        cy.get('input.exitTime').eq(2).type('{enter}')
      })
      verifyNumberOfChecks(2)
      saveAndExpectClean()
    })

    it('adds a test pressed in an enter-time field', () => {
      cy.get('tbody tr:last-child').within(() => {
        fillTime('input.enterTime', '09:18:00')
        fillTime('input.exitTime', '09:47:19')
        cy.get('input.enterTime').eq(0).type('{enter}')
      })
      verifyNumberOfChecks(2)
      saveAndExpectClean()
    })
  })
  describe('Focus on add test', () => {
    function noRowInputFocused() {
      cy.get('tbody input:focus').should('not.exist')
    }

    beforeEach(() => {
      visitHome()
      addRace('sprint')
      expectClean()
    })

    it('does not focus a row on a new sprint; Add Test focuses the new row only', () => {
      noRowInputFocused()
      cy.get('tbody tr').first().find('input.enterTime').eq(0).focus()
      cy.get('tbody tr').first().find('input.enterTime').eq(0).should('have.focus')

      cy.getBySel('add-test').first().click()
      verifyNumberOfChecks(2)
      cy.get('tbody tr').last().find('input.enterTime').eq(0).should('have.focus')
      cy.get('tbody tr').first().find('input.enterTime').eq(0).should('not.have.focus')
    })

    it('does not move focus when reopening a saved, filled-in sprint', () => {
      cy.get('tbody tr:last-child').within(() => {
        ;['enterTime', 'exitTime'].forEach((cls, i) => {
          const t = i === 0 ? ['09', '18', '00'] : ['09', '47', '19']
          t.forEach((v, ix) => cy.get(`input.${cls}`).eq(ix).clear().type(v))
        })
      })
      saveAndExpectClean()
      cy.go('back')
      rows().first().find('[data-cy="race-edit"]').click()
      verifyNumberOfChecks(1)
      noRowInputFocused()
    })
  })
})