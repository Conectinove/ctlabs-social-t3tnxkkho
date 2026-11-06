import { createContext, useContext, useMemo, useState } from 'react'
import { Loader2, LockKeyhole, Mail, UserRound, Sparkles } from 'lucide-react'
import { getPendingAffiliateCode, savePendingAffiliateCode } from '@/services/affiliates'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'

interface AuthDialogContextValue {
  openAuth: (mode?: 'login' | 'register', initialRefCode?: string) => void
}

const AuthDialogContext = createContext<AuthDialogContextValue>({ openAuth: () => {} })

export function AuthDialogProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [loading, setLoading] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [username, setUsername] = useState('')
  const [refCode, setRefCode] = useState(() => getPendingAffiliateCode() || '')
  const { login, register } = useAuth()
  const { toast } = useToast()

  const value = useMemo(
    () => ({
      openAuth: (nextMode: 'login' | 'register' = 'login', initialRefCode?: string) => {
        if (initialRefCode) {
          setRefCode(initialRefCode.toUpperCase())
          savePendingAffiliateCode(initialRefCode)
        } else {
          const stored = getPendingAffiliateCode()
          if (stored) setRefCode(stored)
        }
        setMode(nextMode)
        setOpen(true)
      },
    }),
    [],
  )

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setLoading(true)
    try {
      if (mode === 'login') {
        await login(email, password)
      } else {
        await register(email, password, name.trim(), username.trim(), refCode.trim())
      }
      setOpen(false)
      toast({
        title: mode === 'login' ? 'Bem-vindo de volta!' : 'Sua conta foi criada!',
        description: 'Você já pode participar do Ctlabs.',
      })
      setPassword('')
    } catch (error) {
      const description =
        error instanceof Error ? error.message : 'Confira os dados e tente novamente.'
      toast({ title: 'Não foi possível continuar', description, variant: 'destructive' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthDialogContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="overflow-hidden border-0 p-0 sm:max-w-[430px]">
          <div className="bg-[#4d0cff] px-7 pb-7 pt-8 text-white">
            <div className="mb-6 inline-flex items-end font-black tracking-[-0.08em]">
              <span className="text-3xl">CTLABS</span>
              <span className="ml-2 rounded bg-white/20 px-1.5 py-0.5 text-[9px] tracking-normal">
                BETA
              </span>
            </div>
            <DialogHeader className="text-left">
              <DialogTitle className="text-2xl font-black text-white">
                {mode === 'login' ? 'Entre no seu espaço' : 'Faça parte da comunidade'}
              </DialogTitle>
              <DialogDescription className="text-violet-100">
                {mode === 'login'
                  ? 'Acompanhe seus criadores e comunidades favoritas.'
                  : 'Crie, compartilhe e descubra novas transmissões.'}
              </DialogDescription>
            </DialogHeader>
          </div>
          <form onSubmit={submit} className="space-y-4 px-7 pb-7 pt-6">
            {mode === 'register' && (
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="auth-name">Nome</Label>
                  <div className="relative">
                    <UserRound className="absolute left-3 top-3 h-4 w-4 text-zinc-400" />
                    <Input
                      id="auth-name"
                      className="pl-9"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Seu nome"
                      required
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="auth-username">Usuário</Label>
                  <Input
                    id="auth-username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="@usuario"
                    required
                  />
                </div>
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="auth-email">E-mail</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-zinc-400" />
                <Input
                  id="auth-email"
                  type="email"
                  className="pl-9"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@email.com"
                  required
                />
              </div>
            </div>
            {mode === 'register' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="auth-ref-code" className="text-xs text-zinc-600">
                    Código de Afiliado / Indicação (opcional)
                  </Label>
                  {refCode && (
                    <span className="flex items-center gap-1 text-[11px] font-bold text-violet-600">
                      <Sparkles className="h-3 w-3" />
                      Ativo
                    </span>
                  )}
                </div>
                <Input
                  id="auth-ref-code"
                  value={refCode}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase()
                    setRefCode(val)
                    savePendingAffiliateCode(val)
                  }}
                  placeholder="EX: CTLCRIADOR123"
                  className="font-mono uppercase text-xs tracking-wider"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="auth-password">Senha</Label>
              <div className="relative">
                <LockKeyhole className="absolute left-3 top-3 h-4 w-4 text-zinc-400" />
                <Input
                  id="auth-password"
                  type="password"
                  minLength={8}
                  className="pl-9"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo de 8 caracteres"
                  required
                />
              </div>
            </div>
            <Button
              className="h-11 w-full rounded-full bg-[#4d0cff] font-bold hover:bg-[#3d00dc]"
              disabled={loading}
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === 'login' ? 'Entrar' : 'Criar minha conta'}
            </Button>
            <p className="text-center text-sm text-zinc-500">
              {mode === 'login' ? 'Ainda não tem uma conta?' : 'Já faz parte do Ctlabs?'}{' '}
              <button
                type="button"
                onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
                className="font-bold text-[#4d0cff] hover:underline"
              >
                {mode === 'login' ? 'Criar conta' : 'Entrar'}
              </button>
            </p>
          </form>
        </DialogContent>
      </Dialog>
    </AuthDialogContext.Provider>
  )
}

export const useAuthDialog = () => useContext(AuthDialogContext)
