import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'

const source = readFileSync(new URL('../src/components/Popup.tsx', import.meta.url), 'utf8')
const code = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023 } }).outputText

function setup(placement, left, top) {
  const window = Object.assign(new EventTarget(), { visualViewport: Object.assign(new EventTarget(), { offsetLeft: 20, offsetTop: 10, width: 400, height: 300 }) })
  const document = new EventTarget()
  const context = { window, document, exports: {}, require: () => ({}) }
  vm.runInNewContext(code, context)
  const trigger = Object.assign(new EventTarget(), {
    matches: () => false,
    getBoundingClientRect: () => ({ left, top, bottom: top + 20, right: left + 20, width: 20 })
  })
  const popup = {
    parentElement: trigger, hidden: true, style: {}, dataset: { placement },
    getBoundingClientRect: () => ({ width: 200, height: 60 })
  }
  const cleanup = context.bindPopup(popup)
  return { popup, trigger, window, document, cleanup }
}

test('hover flips above the bottom edge and clamps to the zoomed viewport', () => {
  const { popup, trigger, window } = setup('below', 330, 260)
  trigger.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType: 'mouse' }))
  assert.equal(popup.hidden, false)
  assert.equal(popup.style.left, '212px')
  assert.equal(popup.style.top, '192px')
  window.visualViewport.width = 350
  window.visualViewport.dispatchEvent(new Event('resize'))
  assert.equal(popup.style.left, '162px')
  trigger.dispatchEvent(new Event('mouseleave'))
  assert.equal(popup.hidden, true)
})

test('focus flips below the top edge, Escape dismisses and cleanup detaches listeners', () => {
  const { popup, trigger, document, cleanup } = setup('above', 30, 20)
  trigger.dispatchEvent(new Event('focusin'))
  assert.equal(popup.style.top, '48px')
  assert.equal(popup.style.left, '28px')
  document.dispatchEvent(Object.assign(new Event('keydown'), { key: 'Escape' }))
  assert.equal(popup.hidden, true)
  cleanup()
  trigger.dispatchEvent(new Event('focusin'))
  assert.equal(popup.hidden, true)
})

test('a touch tap does not open on hover, but focus still does', () => {
  const { popup, trigger } = setup('below', 100, 100)
  trigger.dispatchEvent(Object.assign(new Event('pointerenter'), { pointerType: 'touch' }))
  assert.equal(popup.hidden, true)
  trigger.dispatchEvent(new Event('focusin'))
  assert.equal(popup.hidden, false)
})

test('the Config page help renders through Popup, not a clipped ::after', () => {
  const page = readFileSync(new URL('../src/pages/ConfigPage.tsx', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/pages/ConfigPage.css', import.meta.url), 'utf8')
  assert.match(page, /<Popup className="config-help-popup">\{item\.description\}<\/Popup>/)
  assert.doesNotMatch(page, /data-tooltip/)
  assert.doesNotMatch(css, /config-help::after/)
})

test('scrolling the trigger out of view closes the popup', () => {
  const { popup, trigger, window } = setup('below', 100, 100)
  trigger.dispatchEvent(new Event('focusin'))
  assert.equal(popup.hidden, false)
  trigger.getBoundingClientRect = () => ({ left: 100, top: -40, bottom: -20, right: 120, width: 20 })
  window.dispatchEvent(new Event('scroll'))
  assert.equal(popup.hidden, true)
})
