/**
 * Mede a posição (px) do cursor de texto em um textarea usando um "espelho"
 * offscreen com os mesmos estilos tipográficos. Usado para ancorar o popover
 * de menções @ junto ao "@parcial" que está sendo digitado.
 */
export function getCaretOffset(
  textarea: HTMLTextAreaElement,
  caretIndex: number,
): { top: number; left: number } {
  const style = window.getComputedStyle(textarea)
  const mirror = document.createElement('div')
  const props = [
    'boxSizing',
    'width',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'borderTopWidth',
    'borderRightWidth',
    'borderBottomWidth',
    'borderLeftWidth',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'letterSpacing',
    'lineHeight',
    'textTransform',
    'wordSpacing',
    'textIndent',
  ] as const
  for (const prop of props) {
    mirror.style[prop] = style[prop]
  }
  mirror.style.position = 'absolute'
  mirror.style.visibility = 'hidden'
  mirror.style.whiteSpace = 'pre-wrap'
  mirror.style.wordWrap = 'break-word'
  mirror.style.height = 'auto'

  mirror.appendChild(document.createTextNode(textarea.value.substring(0, caretIndex)))
  const marker = document.createElement('span')
  marker.textContent = '\u200b'
  mirror.appendChild(marker)
  document.body.appendChild(mirror)
  const top = marker.offsetTop
  const left = marker.offsetLeft
  document.body.removeChild(mirror)

  return { top, left }
}
