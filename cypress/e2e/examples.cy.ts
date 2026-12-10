import { rowNames, rows } from './app_util'

describe('Example races', () => {
  it('are added on first launch, once', () => {
    cy.visit('about:blank')
    cy.visit('/#', {
      onBeforeLoad(win) {
        win.localStorage.clear()
      },
    })
    const expectExamples = () => {
      rows().should('have.length', 3)
      for (const name of ['Example Sprint', 'Example AMA', 'Example BrandX']) {
        rowNames().should('contain.text', name)
      }
    }
    expectExamples()

    cy.reload()
    expectExamples()
  })
})
