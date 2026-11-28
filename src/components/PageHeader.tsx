import { ReactNode } from 'react'
import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

export { PageHeader }

export default function PageHeader({
  title,
  subtitle,
  description,
  action,
  back,
}: {
  title: string
  subtitle?: string
  description?: string
  action?: ReactNode
  back?: boolean
}) {
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-20 flex min-h-[68px] items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-3">
        {back && (
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4d0cff]"
            aria-label="Voltar para a página anterior"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-xl font-black">{title}</h1>
          {(subtitle || description) && (
            <p className="truncate text-xs text-zinc-500">{subtitle || description}</p>
          )}
        </div>
      </div>
      {action}
    </header>
  )
}
