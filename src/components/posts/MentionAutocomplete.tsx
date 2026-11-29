import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import ProfileAvatar from '@/components/ProfileAvatar'
import { getMentionSuggestions } from '@/services/mentionSuggestions'
import { cn } from '@/lib/utils'

/**
 * Popover de sugestões de menção @. Componente puro de apresentação + dados:
 * recebe o termo parcial em edição e o textarea (para posicionar/teclado),
 * busca as sugestões e delega a inserção ao pai via `onSelect`.
 */
interface MentionAutocompleteProps {
  /** Termo digitado após o "@" (sem o @). null quando nada está em edição. */
  query: string | null
  /** Posição em px (top/left) para ancorar o popover próximo ao cursor. */
  anchor: { top: number; left: number }
  currentUserId?: string
  /** Substitui o "@parcial" pelo usuário escolhido. */
  onSelect: (user: { username?: string; name: string }) => void
  /** Pai deve limpar o estado de edição de menção. */
  onClose: () => void
}

export function MentionAutocomplete({
  query,
  anchor,
  currentUserId,
  onSelect,
  onClose,
}: MentionAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<
    { id: string; name: string; username?: string; avatar?: string }[]
  >([])
  const [loading, setLoading] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)
  const requestIdRef = useRef(0)

  useEffect(() => {
    if (query === null) return
    const requestId = ++requestIdRef.current
    setLoading(true)
    const timer = setTimeout(() => {
      getMentionSuggestions(currentUserId || '', query, 5)
        .then((users) => {
          if (requestIdRef.current !== requestId) return
          setSuggestions(users.slice(0, 5))
          setHighlighted(0)
        })
        .catch(() => {
          if (requestIdRef.current !== requestId) return
          setSuggestions([])
        })
        .finally(() => {
          if (requestIdRef.current === requestId) setLoading(false)
        })
    }, 180)
    return () => clearTimeout(timer)
  }, [query, currentUserId])

  // Alvos de toque ≥40px: linha com min-h-[40px].
  if (query === null) return null

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlighted((h) => (suggestions.length ? (h + 1) % suggestions.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlighted((h) =>
        suggestions.length ? (h - 1 + suggestions.length) % suggestions.length : 0,
      )
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const user = suggestions[highlighted]
      if (user) onSelect(user)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  return (
    <div
      ref={listRef}
      role="listbox"
      aria-label="Sugestões de menção"
      onKeyDown={handleKeyDown}
      className="absolute z-50 min-w-[220px] max-w-[280px] overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg"
      style={{ top: anchor.top, left: anchor.left }}
    >
      {loading && suggestions.length === 0 && (
        <div className="flex items-center justify-center gap-2 px-3 py-3 text-xs text-zinc-400">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Buscando amigos...
        </div>
      )}
      {!loading && suggestions.length === 0 && (
        <div className="px-3 py-3 text-xs text-zinc-400">Nenhuma sugestão encontrada</div>
      )}
      {suggestions.map((user, index) => (
        <button
          key={user.id}
          type="button"
          role="option"
          aria-selected={index === highlighted}
          onMouseDown={(e) => {
            // mousedown para inserir antes de perder o foco do textarea
            e.preventDefault()
            onSelect(user)
          }}
          onMouseEnter={() => setHighlighted(index)}
          className={cn(
            'flex min-h-[40px] w-full items-center gap-2.5 px-3 py-2 text-left transition-colors',
            index === highlighted ? 'bg-violet-50' : 'bg-white hover:bg-violet-50',
          )}
        >
          <ProfileAvatar user={{ id: user.id, name: user.name, avatar: user.avatar }} size="xs" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-bold text-zinc-900">{user.name}</span>
            {user.username && (
              <span className="block truncate text-[10px] text-zinc-500">@{user.username}</span>
            )}
          </span>
        </button>
      ))}
    </div>
  )
}

export default MentionAutocomplete
