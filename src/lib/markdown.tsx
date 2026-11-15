import type { ReactNode } from 'react'
import { createElement, Fragment } from 'react'

export interface FormatSelection {
  value: string
  selectionStart: number
  selectionEnd: number
}

/** Envolve o trecho selecionado (ou insere o placeholder) com marcação markdown simples. */
export function surroundSelection(
  value: string,
  start: number,
  end: number,
  prefix: string,
  suffix: string,
  placeholder = 'texto',
): FormatSelection {
  const selected = value.slice(start, end) || placeholder
  const next = value.slice(0, start) + prefix + selected + suffix + value.slice(end)
  const selStart = start + prefix.length
  return { value: next, selectionStart: selStart, selectionEnd: selStart + selected.length }
}

/** Insere um texto na posição do cursor, substituindo a seleção atual. */
export function insertAtCursor(
  value: string,
  start: number,
  end: number,
  insert: string,
): FormatSelection {
  const next = value.slice(0, start) + insert + value.slice(end)
  const pos = start + insert.length
  return { value: next, selectionStart: pos, selectionEnd: pos }
}

/** Cria um link markdown a partir da seleção (pergunta a URL ao autor). */
export function linkSelection(value: string, start: number, end: number): FormatSelection | null {
  const selected = value.slice(start, end).trim()
  const url = window.prompt(
    'URL do link (https://…)',
    /^https?:\/\//i.test(selected) ? selected : 'https://',
  )
  if (!url) return null
  const cleanUrl = url.trim()
  if (!cleanUrl || cleanUrl === 'https://') return null
  const safeUrl = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`
  const label = /^https?:\/\//i.test(selected) ? safeUrl : selected || safeUrl
  const token = `[${label}](${safeUrl})`
  return insertAtCursor(value, start, end, token)
}

const INLINE_PATTERN =
  /(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|@[A-Za-z0-9_.-]+)/g

function renderInline(
  text: string,
  onMention?: (handle: string) => void,
  keyPrefix = '',
): ReactNode[] {
  const nodes: ReactNode[] = []
  let last = 0
  let match: RegExpExecArray | null
  const regex = new RegExp(INLINE_PATTERN)
  let i = 0
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const token = match[0]
    const key = `${keyPrefix}t${i++}`
    if (token.startsWith('**') || token.startsWith('__')) {
      nodes.push(createElement('strong', { key, className: 'font-bold' }, token.slice(2, -2)))
    } else if (token.startsWith('*') || token.startsWith('_')) {
      nodes.push(createElement('em', { key }, token.slice(1, -1)))
    } else if (token.startsWith('`')) {
      nodes.push(
        createElement(
          'code',
          { key, className: 'rounded bg-zinc-100 px-1 py-0.5 text-[13px] text-zinc-800' },
          token.slice(1, -1),
        ),
      )
    } else if (token.startsWith('[')) {
      const linkMatch = /^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(token)
      if (linkMatch) {
        nodes.push(
          createElement(
            'a',
            {
              key,
              href: linkMatch[2],
              target: '_blank',
              rel: 'noopener noreferrer',
              onClick: (e) => e.stopPropagation(),
              className: 'font-bold text-[#4d0cff] hover:underline',
            },
            linkMatch[1],
          ),
        )
      } else {
        nodes.push(token)
      }
    } else if (token.startsWith('@')) {
      const handle = token.slice(1)
      nodes.push(
        createElement(
          'span',
          {
            key,
            role: onMention ? 'button' : undefined,
            onClick: onMention
              ? (e) => {
                  e.stopPropagation()
                  onMention(handle)
                }
              : undefined,
            className: onMention
              ? 'cursor-pointer font-bold text-[#4d0cff] hover:underline'
              : 'font-bold text-[#4d0cff]',
          },
          token,
        ),
      )
    }
    last = match.index + token.length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

/**
 * Renderiza texto com markdown simples do portal: **negrito**, *itálico*,
 * `código`, [link](url) e @menções — preservando quebras de linha.
 */
export function renderMarkdownContent(
  text?: string | null,
  onMention?: (handle: string) => void,
): ReactNode {
  if (!text) return null
  const lines = text.split('\n')
  return createElement(
    Fragment,
    null,
    lines.map((line, idx) =>
      createElement(
        Fragment,
        { key: idx },
        renderInline(line, onMention, `l${idx}-`),
        idx < lines.length - 1 ? createElement('br', { key: `br${idx}` }) : null,
      ),
    ),
  )
}
