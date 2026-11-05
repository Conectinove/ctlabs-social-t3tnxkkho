export interface User {
  id: string
  name: string
  username?: string
  email: string
  avatar?: string
  banner?: string
  bio?: string
  is_live?: boolean
  stream_title?: string
  stream_url?: string
  stream_started?: string
  verified?: boolean
  is_premium?: boolean
  email_notifications?: boolean
  show_online_status?: boolean
  private_profile?: boolean
  created?: string
  updated?: string
}

export interface Community {
  id: string
  name: string
  slug: string
  description?: string
  image?: string
  banner?: string
  owner: string
  members_count?: number
  created?: string
  updated?: string
  expand?: {
    owner?: User
  }
}

export interface CommunityMember {
  id: string
  community: string
  user: string
  role?: string
  created?: string
  updated?: string
  expand?: {
    community?: Community
    user?: User
  }
}

export type PostType = 'text' | 'image' | 'video' | 'gif' | 'poll'

export interface Post {
  id: string
  author: string
  community?: string
  content?: string
  image?: string
  video?: string
  gif_url?: string
  poll_question?: string
  poll_options?: string[]
  is_exclusive?: boolean
  is_live_post?: boolean
  stream_title?: string
  stream_url?: string
  stream_platform?: string
  likes_count?: number
  comments_count?: number
  shares_count?: number
  /** dados de enquete enriquecidos no cliente (não persistidos no post) */
  pollResults?: Record<number, number>
  myVote?: number | null
  created?: string
  updated?: string
  expand?: {
    author?: User
    community?: Community
  }
}

export interface PollVote {
  id: string
  post: string
  user: string
  option: number
  created?: string
  updated?: string
}

export interface Subscription {
  id: string
  user: string
  plan: string
  price_cents?: number
  active?: boolean
  created?: string
  updated?: string
}

export interface Like {
  id: string
  post: string
  user: string
  created?: string
}

export interface Comment {
  id: string
  post: string
  author: string
  content: string
  created?: string
  updated?: string
  expand?: {
    author?: User
  }
}

export interface Follow {
  id: string
  follower: string
  following: string
  created?: string
  expand?: {
    following?: User
    follower?: User
  }
}

export interface Message {
  id: string
  sender: string
  recipient: string
  text: string
  read?: boolean
  created?: string
  updated?: string
  expand?: {
    sender?: User
    recipient?: User
  }
}

export interface NotificationItem {
  id: string
  user: string
  actor: string
  type: 'like' | 'comment' | 'follow' | 'exclusive'
  post?: string
  read?: boolean
  created?: string
  updated?: string
  expand?: {
    actor?: User
    post?: Post
  }
}
