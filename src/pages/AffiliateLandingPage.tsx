import { useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Sparkles, ArrowRight, Gift } from 'lucide-react'
import { savePendingAffiliateCode } from '@/services/affiliates'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { useAuth } from '@/contexts/AuthContext'

export function AffiliateLandingPage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const { openAuth } = useAuthDialog()
  const { user } = useAuth()

  useEffect(() => {
    if (code) {
      savePendingAffiliateCode(code)
    }
  }, [code])

  const handleStart = () => {
    if (user) {
      navigate('/')
    } else {
      openAuth('register', code)
    }
  }

  return (
    <div className="mx-auto min-h-screen w-full max-w-[760px] border-x border-zinc-200/80 bg-white flex items-center justify-center p-4">
      <Card className="w-full max-w-lg border-2 border-violet-100 bg-gradient-to-b from-white to-violet-50/40 shadow-xl">
        <CardContent className="space-y-6 p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#4d0cff] text-white shadow-lg shadow-violet-500/20">
            <Gift className="h-8 w-8 animate-bounce" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-[#4d0cff]">
              <Sparkles className="h-3.5 w-3.5" />
              Convite Especial Ctlabs
            </div>
            <h1 className="text-2xl font-black tracking-tight text-zinc-900 sm:text-3xl">
              Você foi convidado para o Ctlabs Social!
            </h1>
            <p className="text-sm text-zinc-600">
              Faça parte da rede social de criadores, streaming ao vivo e comunidades exclusivas.
            </p>
          </div>

          <div className="rounded-xl border border-dashed border-violet-200 bg-violet-50/70 p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Código de Indicação Ativo
            </p>
            <p className="mt-1 font-mono text-xl font-black text-[#4d0cff]">
              {code ? code.toUpperCase() : 'CONVITE'}
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">
              Ao criar sua conta, seu cadastro será associado diretamente ao criador que te indicou.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <Button
              onClick={handleStart}
              className="h-12 w-full rounded-full bg-[#4d0cff] text-base font-bold shadow-md shadow-violet-500/25 hover:bg-[#3d00dc]"
            >
              {user ? 'Acessar o Feed' : 'Criar Conta com este Convite'}
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              onClick={() => navigate('/')}
              className="w-full text-xs text-zinc-500 hover:text-zinc-800"
            >
              Acessar sem cadastro
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default AffiliateLandingPage
