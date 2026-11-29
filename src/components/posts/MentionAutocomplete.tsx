import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import ProfileAvatar from '@/components/ProfileAvatar'
import { getMentionSuggestions } from '@/services/mentionSuggestions'
import { cn } from '@/lib/utils'
import type { User } from '@/types'

/**
 * Popover de sugestões de menção @. Componente controlado: recebe o termo
 * parcial em edição e a âncora, busca as sugestões (avatar + nome + @handle)
 * e delega a inserção ao pai via `onSelect`. O PAI mantém o foco no textarea
 * e consulta `handleArrowKey` a cada ↑/↓/Enter/Escape no campo (o popover não
 * rouba o foco — navegar por ↑/↓ nunca move o cursor do textarea).
 */
export interface MentionAutocompleteHandle {
  /** Trata ↑/↓/Enter/Escape vindos do textarea. Retorna true se consumiu. */
  handleArrowKey: (e: React.KeyboardEvent) => boolean
  /** Índice destacado atual (o pai decide se Enter insere ou quebra linha). */
  getHighlighted: () => number
  /** Total de sugestões carregadas (o pai decide se Enter insere). */
  getSuggestionsCount: () => number
}

export interface MentionAutocompleteProps {
  /** Termo digitado após o "@" (sem o @). null quando nada está em edição. */
  query: string | null
  /** Posição em px (top/left) para ancorar o popover próximo ao cursor. */
  anchor: { top: number; left: number }
  currentUserId?: string
  /** Substitui o "@parcial" pelo usuário escolhido. */
  onSelect: (user: User) => void
  /** Pai deve limpar o estado de edição de menção. */
  onClose: () => void
}

const MentionAutocomplete = forwardRef<MentionAutocompleteHandle, MentionAutocompleteProps>(
  function MentionAutocomplete({ query, anchor, currentUserId, onSelect, onClose }, ref) {
    const [suggestions, setSuggestions] = useState<User[]>([])
    const [loading, setLoading] = useState(false)
    const [highlighted, setHighlighted] = useState(0)
    const requestIdRef = useRef(0)
    const suggestionsRef = useRef<User[]>([])
    const highlightedRef = useRef(0)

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
            if (requestIdRef.current === requestId) setSuggestions([])
          })
          .finally(() => {
            if (requestIdRef.current === requestId) setLoading(false)
          })
      }, 180)
      return () => clearTimeout(timer)
    }, [query, currentUserId])

    const moveHighlighted = useCallback((delta: number) => {
      setHighlighted((h) => {
        const count = suggestionsRef.current.length
        if (!count) return 0
        const next = (h + delta + count) % count
        highlightedRef.current = next
        return next
      })
    }, [])

    useImperativeHandle(
      ref,
      () => ({
        handleArrowKey: (e: React.KeyboardEvent) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            moveHighlighted(1)
            return true
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            moveHighlighted(-1)
            return true
          }
          if (e.key === 'Enter') {
            const user = suggestionsRef.current[highlightedRef.current]
            if (user) {
              e.preventDefault()
              onSelect(user)
              return true
            }
            return false
          }
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
            return true
          }
          return false
        },
        getHighlighted: () => highlightedRef.current,
        getSuggestionsCount: () => suggestionsRef.current.length,
      }),
      [moveHighlighted, onSelect, onClose],
    )

    if (query === null) return null

    return (
      <div
        role="listbox"
        aria-label="Sugestões de menção"
        className="absolute z-50 min-w-[220px] max-w-[280px] overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-lg"
        style={{ top: anchor.top, left: anchor.left }}
      >
        {loading && suggestions.length === 0 && (
          <div className="flex items-center justify-center gap-2 px-3 py-3 text-xs text-zinc-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Buscando pessoas...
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
            onMouseEnter={() => {
              setHighlighted(index)
              highlightedRef.current = index
            }}
            className={cn(
              'flex min-h-[40px] w-full items-center gap-2.5 px-3 py-2 text-left transition-colors',
              index === highlighted ? 'bg-violet-50' : 'bg-white hover:bg-violet-50',
            )}
          >
            <ProfileAvatar user={user} size="xs" />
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
  },
)

export default MentionAutocomplete
