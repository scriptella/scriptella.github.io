import { createTerminalDemo } from './terminal-demo.js'
import { csvImportDemo } from './csv-import-scenario.js'

createTerminalDemo(document.querySelector('.demo-player'), csvImportDemo, {
  title: 'Scriptella · CSV import',
  autoplay: true
})
