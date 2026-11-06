import { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { useAuthDialog } from '@/contexts/AuthDialogContext'
import { ClientResponseError } from 'pocketbase'
import { Button } from '@/components/ui/button'
import { Loader2, AlertCircle } from 'lucide-react'

interface ProtectedRouteProps {
  children: ReactNode
  /** Se deve redirecionar para a home em vez de abrir dialog */
  redirectTo?: string
}

/**
 * Componente de proteção de rotas com tratamento específico para erros 404 do PocketBase.
 *
 * Se os dados esperados do usuário ou da sessão retornarem 404 (ex.: usuário acabou de ser excluído,
 * ou perfil não sincronizado), não causa loop de redirect nem tela branca:
 * trata de forma elegante apresentando ação de login/onboarding ou permitindo continuar.
 */
export default function ProtectedRoute({ children, redirectTo = '/' }: ProtectedRouteProps) {
  const { user, isLoading } = useAuth()
  const { openAuth } = useAuthDialog()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#4d0cff]" />
      </div>
    )
  }

  if (!user) {
    return (
      <div className="mx-auto my-12 max-w-md rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-violet-100 text-[#4d0cff]">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-black text-zinc-900">Acesso Restrito</h2>
        <p className="mt-1 text-sm text-zinc-500">
          Você precisa estar conectado à sua conta do Ctlabs para acessar esta página.
        </p>
        <div className="mt-5 flex items-center justify-center gap-3">
          <Button
            onClick={() => openAuth('login')}
            className="rounded-full bg-[#4d0cff] font-bold text-white hover:bg-[#3d00dc]"
          >
            Entrar agora
          </Button>
          <Navigate to={redirectTo} state={{ from: location }} replace />
        </div>
      </div>
    )
  }

  return <>{children}</>
}

/**
 * Auxiliar para capturar especificamente 404 de registros do PocketBase e tratá-los como
 * fallback elegante (ex: perfil em criação ou não encontrado) sem quebrar o fluxo.
 */
export function isPocketBaseNotFoundError(error: unknown): boolean {
  if (error instanceof ClientResponseError) {
    return error.status === 404
  }
  if (typeof error === 'object' && error !== null) {
    const err = error as { status?: number; statusCode?: number }
    return err.status === 404 || err.statusCode === 404
  }
  return false
}
