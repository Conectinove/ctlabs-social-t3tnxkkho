import { useEffect, useState } from 'react'
import { Group, GroupRole, Post, User } from '@/types'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import PostCard from '@/components/PostCard'
import CreatePostDialog from '@/components/CreatePostDialog'
import pb from '@/lib/pocketbase/client'
import {
  Loader2,
  Plus,
  Filter,
  Users2,
  Crown,
  Shield,
  Star,
  PenTool,
  Mic,
  Megaphone,
} from 'lucide-react'
import { awardGroupPoints } from '@/services/groupGamification'
import { useToast } from '@/hooks/use-toast'

interface GroupPostsFeedProps {
  group: Group
  isMember: boolean
  currentUser?: User | null
  getMemberRole: (group: Group, userId: string) => GroupRole
  onPostCreated?: () => void
}

type RoleFilterOption =
  | 'all'
  | 'owner'
  | 'moderator'
  | 'vip'
  | 'collaborator'
  | 'announcer'
  | 'recruiter'
  | 'member'

const ROLE_FILTER_CONFIG: {
  id: RoleFilterOption
  label: string
  icon: string
  colorClass: string
}[] = [
  {
    id: 'all',
    label: 'Todos',
    icon: '📋',
    colorClass: 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200',
  },
  {
    id: 'owner',
    label: 'Dono',
    icon: '👑',
    colorClass: 'bg-amber-500/15 text-amber-800 border-amber-500/30 dark:text-amber-300',
  },
  {
    id: 'moderator',
    label: 'Moderador',
    icon: '🛡️',
    colorClass: 'bg-blue-500/15 text-blue-800 border-blue-500/30 dark:text-blue-300',
  },
  {
    id: 'vip',
    label: 'VIP',
    icon: '⭐',
    colorClass: 'bg-purple-500/15 text-purple-800 border-purple-500/30 dark:text-purple-300',
  },
  {
    id: 'collaborator',
    label: 'Colaborador',
    icon: '✏️',
    colorClass: 'bg-emerald-500/15 text-emerald-800 border-emerald-500/30 dark:text-emerald-300',
  },
  {
    id: 'announcer',
    label: 'Locutor',
    icon: '🎙️',
    colorClass: 'bg-rose-500/15 text-rose-800 border-rose-500/30 dark:text-rose-300',
  },
  {
    id: 'recruiter',
    label: 'Recrutador',
    icon: '📣',
    colorClass: 'bg-cyan-500/15 text-cyan-800 border-cyan-500/30 dark:text-cyan-300',
  },
  {
    id: 'member',
    label: 'Membro',
    icon: '👤',
    colorClass: 'bg-zinc-500/10 text-zinc-700 dark:text-zinc-300',
  },
]

export default function GroupPostsFeed({
  group,
  isMember,
  currentUser,
  getMemberRole,
  onPostCreated,
}: GroupPostsFeedProps) {
  const { toast } = useToast()
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedRole, setSelectedRole] = useState<RoleFilterOption>('all')
  const [createPostOpen, setCreatePostOpen] = useState(false)

  const loadPosts = async () => {
    setLoading(true)
    try {
      const records = await pb.collection('posts').getFullList<Post>({
        filter: `group='${group.id}'`,
        sort: '-created',
        expand: 'author,community,group',
      })
      setPosts(records)
    } catch (err) {
      console.warn('Erro ao carregar posts do grupo:', err)
      setPosts([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPosts()
  }, [group.id])

  // Contagem por cargo
  const countsByRole: Record<RoleFilterOption, number> = {
    all: posts.length,
    owner: 0,
    moderator: 0,
    vip: 0,
    collaborator: 0,
    announcer: 0,
    recruiter: 0,
    member: 0,
  }

  posts.forEach((p) => {
    const role = getMemberRole(group, p.author)
    if (countsByRole[role] !== undefined) {
      countsByRole[role]++
    }
  })

  // Posts filtrados
  const filteredPosts = posts.filter((p) => {
    if (selectedRole === 'all') return true
    const role = getMemberRole(group, p.author)
    return role === selectedRole
  })

  const handlePostSuccess = async () => {
    setCreatePostOpen(false)
    await loadPosts()
    if (currentUser) {
      // Conceder 15 pontos por publicar no grupo
      awardGroupPoints(group.id, currentUser.id, 15, 'Publicação no feed do grupo')
        .then(() => {
          toast({
            title: 'Publicação realizada!',
            description: '+15 pontos ganhos no grupo por postar.',
          })
          onPostCreated?.()
        })
        .catch(() => {})
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {/* Barra Superior do Feed de Posts do Grupo */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-card border border-border p-3.5 rounded-2xl shadow-xs">
        <div>
          <h3 className="text-sm font-black text-foreground flex items-center gap-2">
            <span>Publicações do Grupo</span>
            <Badge variant="secondary" className="font-bold text-[11px]">
              {posts.length}
            </Badge>
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Conteúdo exclusivo compartilhado pelos membros e moderadores deste canal.
          </p>
        </div>

        {isMember && (
          <Button
            size="sm"
            onClick={() => setCreatePostOpen(true)}
            className="rounded-full bg-[#4d0cff] hover:bg-[#3d00dc] text-white font-bold text-xs shrink-0 self-start sm:self-auto"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Nova Publicação
          </Button>
        )}
      </div>

      {/* Chips de Filtro por Cargo com Contadores */}
      <div className="space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-muted-foreground">
          <Filter className="h-3.5 w-3.5" />
          <span>Filtrar por cargo do autor:</span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {ROLE_FILTER_CONFIG.map((opt) => {
            const count = countsByRole[opt.id]
            const isSelected = selectedRole === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedRole(opt.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition shrink-0 border ${
                  isSelected
                    ? 'border-[#4d0cff] bg-[#4d0cff] text-white shadow-xs'
                    : 'border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <span>{opt.icon}</span>
                <span>{opt.label}</span>
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Lista de Posts */}
      {loading ? (
        <div className="grid h-48 place-items-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#4d0cff]" />
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center bg-card/50">
          <div className="mx-auto max-w-xs space-y-2">
            <Users2 className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="text-xs font-bold text-foreground">
              {selectedRole === 'all'
                ? 'Nenhuma publicação neste grupo ainda'
                : `Nenhuma publicação de autores com cargo "${ROLE_FILTER_CONFIG.find((c) => c.id === selectedRole)?.label}"`}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {isMember
                ? 'Seja o primeiro a postar e ganhe +15 pontos de engajamento no grupo!'
                : 'Participe do grupo para visualizar e criar publicações exclusivas.'}
            </p>
            {isMember && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCreatePostOpen(true)}
                className="rounded-full text-xs font-bold mt-2"
              >
                <Plus className="mr-1 h-3.5 w-3.5" />
                Criar Publicação
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {/* Modal de Criação de Post no Grupo */}
      <CreatePostDialog
        open={createPostOpen}
        onOpenChange={setCreatePostOpen}
        onSuccess={handlePostSuccess}
        groupId={group.id}
      />
    </div>
  )
}
