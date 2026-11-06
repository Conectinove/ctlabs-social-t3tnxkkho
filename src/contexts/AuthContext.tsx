import React, { createContext, useContext, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { User } from '@/types'

interface AuthContextType {
  user: User | null
  token: string | null
  isLoading: boolean
  login: (email: string, pass: string) => Promise<void>
  register: (
    email: string,
    pass: string,
    name: string,
    username: string,
    refCode?: string,
  ) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  token: null,
  isLoading: true,
  login: async () => {},
  register: async () => {},
  logout: () => {},
  refreshUser: async () => {},
})

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const syncAuth = () => {
    if (pb.authStore.isValid && pb.authStore.record) {
      setUser(pb.authStore.record as unknown as User)
      setToken(pb.authStore.token)
    } else {
      setUser(null)
      setToken(null)
    }
  }

  useEffect(() => {
    syncAuth()
    setIsLoading(false)

    const unsubscribe = pb.authStore.onChange(() => {
      syncAuth()
    })

    return () => {
      unsubscribe()
    }
  }, [])

  const login = async (email: string, pass: string) => {
    await pb.collection('users').authWithPassword(email, pass)
    syncAuth()
  }

  const register = async (
    email: string,
    pass: string,
    name: string,
    username: string,
    refCode?: string,
  ) => {
    const created = await pb.collection('users').create<User>({
      email,
      password: pass,
      passwordConfirm: pass,
      name,
      username: username.toLowerCase().replace(/[^a-z0-9_]/g, ''),
    })
    await login(email, pass)

    // Se houver indicação de afiliado, registrar
    if (created?.id) {
      try {
        const { recordAffiliateReferral } = await import('@/services/affiliates')
        await recordAffiliateReferral(created.id, refCode)
      } catch (err) {
        console.warn('Não foi possível gravar indicação de afiliado:', err)
      }
    }
  }

  const logout = () => {
    pb.authStore.clear()
    syncAuth()
  }

  const refreshUser = async () => {
    if (pb.authStore.isValid && pb.authStore.record?.id) {
      try {
        const updated = await pb.collection('users').getOne(pb.authStore.record.id)
        pb.authStore.save(pb.authStore.token, updated)
        setUser(updated as unknown as User)
      } catch (e) {
        console.error('Falha ao atualizar usuário:', e)
      }
    }
  }

  return (
    <AuthContext.Provider value={{ user, token, isLoading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
