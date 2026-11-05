import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

interface VipBadgeProps {
  className?: string
  size?: 'xs' | 'sm' | 'md'
  showIconOnly?: boolean
}

export default function VipBadge({ className, size = 'sm', showIconOnly = false }: VipBadgeProps) {
  const sizeStyles = {
    xs: 'text-[9px] px-1 py-0.2 gap-0.5',
    sm: 'text-[10px] px-1.5 py-0.2 gap-0.5',
    md: 'text-xs px-2 py-0.5 gap-1',
  }[size]

  const iconSizes = {
    xs: 'h-2 w-2',
    sm: 'h-2.5 w-2.5',
    md: 'h-3.5 w-3.5',
  }[size]

  if (showIconOnly) {
    return (
      <span
        className={cn(
          'inline-flex items-center justify-center rounded-full bg-amber-100 border border-amber-300 p-0.5 text-amber-800 shadow-2xs select-none',
          className,
        )}
        title="Membro VIP Ctlabs ⭐"
      >
        <Star className={cn('fill-amber-500 text-amber-600', iconSizes)} />
      </span>
    )
  }

  return (
    <span
      className={cn(
        'inline-flex items-center font-black rounded-full bg-amber-100 border border-amber-300 text-amber-800 shadow-2xs select-none',
        sizeStyles,
        className,
      )}
      title="Membro VIP Ctlabs ⭐"
    >
      <Star className={cn('fill-amber-500 text-amber-600', iconSizes)} />
      <span>VIP ⭐</span>
    </span>
  )
}
