import { useEffect, useRef, useState } from 'react'
import { Camera, Loader2, LockKeyhole, LogOut, Radio, Save, Settings } from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import SubscriptionSection from '@/components/SubscriptionSection'
import BlockedUsersSection from '@/components/BlockedUsersSection'
import PageHeader from '@/components/PageHeader'
import EmptyState from '@/components/EmptyState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useToast } from '@/hooks/use-toast'
import { STREAM_PLATFORMS } from '@/lib/streaming'
import { updateProfile } from '@/services/users'
import { avatarUrl, bannerUrl } from '@/lib/media'

export default function SettingsPage() {
  const { user, refreshUser, logout } = useAuth()
  const { openAuth } = useAuthDialog()
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [bio, setBio] = useState('')
  const [avatar, setAvatar] = useState<File | null>(null)
  const [banner, setBanner] = useState<File | null>(null)
  const [oldPassword, setOldPassword] = useState('')
  const [password, setPassword] = useState('')
  const [emailNotifications, setEmailNotifications] = useState(true)
  const [online, setOnline] = useState(true)
  const [privateProfile, setPrivateProfile] = useState(false)
  const [streamPlatform, setStreamPlatform] = useState('')
  const [streamUrl, setStreamUrl] = useState('')
  const [streamTitle, setStreamTitle] = useState('')
  const [isLive, setIsLive] = useState(false)
  const [loading, setLoading] = useState(false)
  const avatarRef = useRef<HTMLInputElement>(null)
  const bannerRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (user) {
      setName(user.name || '')
      setUsername(user.username || '')
      setBio(user.bio || '')
      setEmailNotifications(user.email_notifications ?? true)
      setOnline(user.show_online_status ?? true)
      setPrivateProfile(user.private_profile ?? false)
      setStreamPlatform(user.stream_platform || '')
      setStreamUrl(user.stream_url || '')
      setStreamTitle(user.stream_title || '')
      setIsLive(user.is_live ?? false)
    }
  }, [user])
  if (!user)
    return (
      <div className="mx-auto min-h-screen w-full max-w-[760px] border-x">
        <PageHeader title="Configurações" />
        <EmptyState
          icon={Settings}
          title="Configure sua experiência"
          description="Entre para editar seu perfil, senha e preferências."
          action={
            <Button onClick={() => openAuth('login')} className="rounded-full bg-[#4d0cff]">
              Entrar
            </Button>
          }
        />
      </div>
    )

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    try {
      await updateProfile({
        name,
        username,
        bio,
        avatar,
        banner,
        oldPassword,
        password,
        email_notifications: emailNotifications,
        show_online_status: online,
        private_profile: privateProfile,
        stream_platform: isLive ? streamPlatform : streamPlatform || user.stream_platform || '',
        stream_url: streamUrl,
        stream_title: streamTitle,
        is_live: isLive,
        stream_started:
          isLive && !user.is_live ? new Date().toISOString() : isLive ? user.stream_started : '',
      })
      await refreshUser()
      setOldPassword('')
      setPassword('')
      setAvatar(null)
      setBanner(null)
      toast({ title: 'Configurações salvas!' })
    } catch (error) {
      toast({
        title: 'Não foi possível salvar',
        description: error instanceof Error ? error.message : '',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }
  return (
    <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200">
      <PageHeader title="Configurações" subtitle="Perfil, segurança e preferências" />
      <form onSubmit={save} className="pb-16">
        <section className="border-b">
          <div className="relative h-40 bg-zinc-100">
            <img
              src={banner ? URL.createObjectURL(banner) : bannerUrl(user)}
              alt="Banner"
              className="h-full w-full object-cover"
            />
            <input
              ref={bannerRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setBanner(e.target.files?.[0] || null)}
            />
            <button
              type="button"
              onClick={() => bannerRef.current?.click()}
              className="absolute right-4 top-4 flex items-center gap-2 rounded-full bg-black/65 px-3 py-2 text-xs font-bold text-white"
            >
              <Camera className="h-4 w-4" />
              Alterar banner
            </button>
            <div className="absolute -bottom-12 left-6 h-24 w-24 rounded-full border-4 border-white bg-white">
              <img
                src={avatar ? URL.createObjectURL(avatar) : avatarUrl(user)}
                alt="Foto"
                className="h-full w-full rounded-full object-cover"
              />
              <input
                ref={avatarRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setAvatar(e.target.files?.[0] || null)}
              />
              <button
                type="button"
                onClick={() => avatarRef.current?.click()}
                className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full bg-[#4d0cff] text-white"
              >
                <Camera className="h-4 w-4" />
              </button>
            </div>
          </div>
          <div className="px-6 pb-6 pt-16">
            <h2 className="text-base font-black">Informações do perfil</h2>
            <p className="text-xs text-zinc-500">Estas informações aparecem publicamente.</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Nome de usuário</Label>
                <Input value={username} onChange={(e) => setUsername(e.target.value)} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Bio</Label>
                <Textarea value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>E-mail</Label>
                <Input value={user.email} disabled />
              </div>
            </div>
          </div>
        </section>
        <section className="border-b p-6">
          <h2 className="flex items-center gap-2 text-base font-black">
            <LockKeyhole className="h-4 w-4" />
            Alterar senha
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Senha atual</Label>
              <Input
                type="password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Nova senha</Label>
              <Input
                type="password"
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>
        </section>
        <section className="border-b p-6">
          <h2 className="flex items-center gap-2 text-base font-black">
            <Radio className="h-4 w-4 text-[#ff2449]" />
            Transmissão ao vivo
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            Configure o canal onde você transmite. Quando marcar “estou ao vivo”, você aparece na
            lateral “Ao Vivo Agora”.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Plataforma</Label>
              <Select value={streamPlatform} onValueChange={setStreamPlatform}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolher plataforma" />
                </SelectTrigger>
                <SelectContent>
                  {STREAM_PLATFORMS.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Canal / URL da live</Label>
              <Input
                value={streamUrl}
                onChange={(e) => setStreamUrl(e.target.value)}
                placeholder="ex.: twitch.tv/seucanal"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Título da live</Label>
              <Input
                value={streamTitle}
                onChange={(e) => setStreamTitle(e.target.value)}
                placeholder="ex.: Gameplay + conversa"
                maxLength={120}
              />
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-zinc-200 p-4">
            <div>
              <p className="text-sm font-bold">Estou ao vivo agora</p>
              <p className="text-xs text-zinc-500">
                Aparece na lateral “Ao Vivo Agora” até você desmarcar.
              </p>
            </div>
            <Switch checked={isLive} onCheckedChange={setIsLive} />
          </div>
        </section>
        <SubscriptionSection />
        <BlockedUsersSection />
        <section className="border-b p-6">
          <h2 className="text-base font-black">Preferências</h2>
          <div className="mt-3 divide-y">
            {[
              [
                emailNotifications,
                setEmailNotifications,
                'Notificações por e-mail',
                'Receber novidades e atividades importantes',
              ],
              [
                online,
                setOnline,
                'Mostrar status online',
                'Permitir que outros vejam quando você está ativo',
              ],
              [
                privateProfile,
                setPrivateProfile,
                'Perfil privado',
                'Aprovar novos seguidores manualmente',
              ],
            ].map(([value, setter, title, description]) => (
              <div key={title as string} className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-bold">{title as string}</p>
                  <p className="text-xs text-zinc-500">{description as string}</p>
                </div>
                <Switch
                  checked={value as boolean}
                  onCheckedChange={setter as (value: boolean) => void}
                />
              </div>
            ))}
          </div>
        </section>
        <div className="flex flex-wrap items-center justify-between gap-3 p-6">
          <Button
            type="button"
            variant="outline"
            onClick={logout}
            className="rounded-full text-red-500"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Sair da conta
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="rounded-full bg-[#4d0cff] px-6 font-bold"
          >
            {loading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Save className="mr-2 h-4 w-4" />
            )}
            Salvar alterações
          </Button>
        </div>
      </form>
    </div>
  )
}
