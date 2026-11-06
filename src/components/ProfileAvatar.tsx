import { User } from '@/types'
import { avatarUrl } from '@/lib/media'
import { cn } from '@/lib/utils'

interface ProfileAvatarProps {
  user?: User | null
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
  live?: boolean
  className?: string
}

const sizes = {
  xs: 'h-7 w-7',
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-16 w-16',
  xl: 'h-24 w-24',
}

export function ProfileAvatar({ user, size = 'md', live, className }: ProfileAvatarProps) {
  const isLive = live ?? Boolean(user?.is_live)
  return (
    <div
      className={cn(
        'relative shrink-0 rounded-full',
        isLive && 'ring-2 ring-[#ff2449] ring-offset-2',
        sizes[size],
        className,
      )}
    >
      <img
        src={avatarUrl(user)}
        alt={user?.name || user?.username || 'Perfil'}
        className="h-full w-full rounded-full object-cover bg-violet-100"
      />
      {isLive && (
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-sm bg-[#ff2449] px-1 py-0.5 text-[7px] font-black leading-none text-white">
          LIVE
        </span>
      )}
    </div>
  )
}

export default ProfileAvatar
