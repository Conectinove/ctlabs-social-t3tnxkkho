import pb from '@/lib/pocketbase/client'
import { User } from '@/types'

/** Lista todos os usuários que marcaram estar ao vivo agora. */
export const getLiveUsers = async () => {
  const result = await pb.collection('users').getList<User>(1, 50, {
    filter: 'is_live = true',
    sort: '-stream_started',
  })
  return result.items
}
