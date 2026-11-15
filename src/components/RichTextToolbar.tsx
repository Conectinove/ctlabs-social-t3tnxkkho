import { useState } from 'react'
import { Bold, Italic, Link2, Smile, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

const EMOJIS = [
  '😀',
  '😂',
  '🥰',
  '😎',
  '🤔',
  '😢',
  '😡',
  '🎉',
  '🔥',
  '💜',
  '👍',
  '👏',
  '🙌',
  '💪',
  '🚀',
  '✅',
  '❌',
  '⭐',
  '💡',
  '📣',
  '🙏',
  '😍',
  '🤩',
  '😴',
  '🤝',
  '📈',
  '💰',
  '🎁',
  '☕',
  '🍕',
  '✨',
  '🎯',
  '❤️',
  '😭',
  '😅',
  '😉',
  '🥳',
  '🤗',
  '😳',
  '🫶',
]

interface RichTextToolbarProps {
  /** Ref do <textarea> alvo — as marcações são inseridas na posição do cursor. */
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  value: string
  onChange: (value: string) => void
  /** Comprimento máximo do campo (respeita o maxLength do textarea). */
  maxLength?: number
  className?: string
}

/**
 * Barra de formatação simples (negrito, itálico, link, emoji) sobre o
 * textarea existente — insere markdown (`**negrito**`, `*itálico*`,
 * `[texto](url)`) sem trocar o banco.
 */
export function RichTextToolbar({
  textareaRef,
  value,
  onChange,
  maxLength,
  className,
}: RichTextToolbarProps) {
  const [emojiOpen, setEmojiOpen] = useState(false)

  const insert = (before: string, after: string, placeholder: string, selectPlaceholder = true) => {
    const textarea = textareaRef.current
    if (!textarea) return
    const start = textarea.selectionStart ?? value.length
    const end = textarea.selectionEnd ?? value.length
    const selected = value.slice(start, end) || placeholder
    const next = value.slice(0, start) + before + selected + after + value.slice(end)
    if (maxLength && next.length > maxLength) return
    onChange(next)
    requestAnimationFrame(() => {
      textarea.focus()
      if (selectPlaceholder && !value.slice(start, end)) {
        textarea.setSelectionRange(start + before.length, start + before.length + selected.length)
      } else {
        const caret = start + before.length + selected.length + after.length
        textarea.setSelectionRange(caret, caret)
      }
    })
  }

  /** Envolve a seleção se completa; senão insere a marca de abertura. */
  const wrapOrInsert = (marker: string, placeholder: string) => {
    const textarea = textareaRef.current
    if (!textarea) return
    const start = textarea.selectionStart ?? value.length
    const end = textarea.selectionEnd ?? value.length
    // já marcado antes da seleção? → desmarcar
    if (
      start >= marker.length * 2 &&
      value.slice(start - marker.length, start) === marker &&
      value.slice(end, end + marker.length) === marker
    ) {
      const next =
        value.slice(0, start - marker.length) +
        value.slice(start, end) +
        value.slice(end + marker.length)
      onChange(next)
      requestAnimationFrame(() => {
        textarea.focus()
        textarea.setSelectionRange(start - marker.length, end - marker.length)
      })
      return
    }
    insert(marker, marker, placeholder)
  }

  const insertLink = () => {
    const textarea = textareaRef.current
    if (!textarea) return
    const start = textarea.selectionStart ?? value.length
    const end = textarea.selectionEnd ?? value.length
    const selected = value.slice(start, end)
    if (selected && /^https?:\/\/\S+$/i.test(selected.trim())) {
      // URL selecionada → vira [texto](url)
      insert('[', `](${selected.trim()})`, '')
      return
    }
    insert('[', '](https://)', selected || 'texto do link')
  }

  return (
    <div
      className={cn(
        'flex items-center gap-0.5 rounded-xl border border-zinc-200 bg-zinc-50/80 p-1',
        className,
      )}
      role="toolbar"
      aria-label="Formatação do texto"
    >
      <button
        type="button"
        title="Negrito (**texto**)"
        aria-label="Negrito"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => wrapOrInsert('**', 'texto em negrito')}
        className="grid h-8 w-8 place-items-center rounded-lg text-zinc-600 transition hover:bg-white hover:text-[#4d0cff]"
      >
        <Bold className="h-4 w-4" />
      </button>
      <button
        type="button"
        title="Itálico (*texto*)"
        aria-label="Itálico"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => wrapOrInsert('*', 'texto em itálico')}
        className="grid h-8 w-8 place-items-center rounded-lg italic text-zinc-600 transition hover:bg-white hover:text-[#4d0cff]"
      >
        <Italic className="h-4 w-4" />
      </button>
      <button
        type="button"
        title="Link ([texto](url))"
        aria-label="Inserir link"
        onMouseDown={(e) => e.preventDefault()}
        onClick={insertLink}
        className="grid h-8 w-8 place-items-center rounded-lg text-zinc-600 transition hover:bg-white hover:text-[#4d0cff]"
      >
        <Link2 className="h-4 w-4" />
      </button>
      <Popover open={emojiOpen} onOpenChange={setEmojiOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            title="Emoji"
            aria-label="Inserir emoji"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setEmojiOpen(true)}
            className="grid h-8 w-8 place-items-center rounded-lg text-zinc-600 transition hover:bg-white hover:text-[#4d0cff]"
          >
            <Smile className="h-4 w-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-2" align="start" sideOffset={4}>
          <div className="grid grid-cols-8 gap-0.5">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  insert(emoji, '', '', false)
                  setEmojiOpen(false)
                }}
                className="grid h-7 w-7 place-items-center rounded text-lg transition hover:bg-violet-100"
              >
                {emoji}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      {/\*\*|(^|\s)\*[^*]|]\(https?:\/\//.test(value) && (
        <button
          type="button"
          title="Limpar formatação markdown"
          aria-label="Limpar formatação"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onChange(stripMarkdown(value))}
          className="ml-auto grid h-8 w-8 place-items-center rounded-lg text-zinc-400 transition hover:bg-white hover:text-red-500"
        >
          <Undo2 className="h-4 w-4" />
        </button>
      )}
    </div>
  )
}

/** Remove marcações markdown simples do texto. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|\s)\*([^*\n]+)\*/g, '$1$2')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
}

export { EMOJIS }
