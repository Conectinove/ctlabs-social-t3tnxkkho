/**
 * Valores padrão globais para configurações e preferências do usuário.
 * Garante experiência contínua sem quebrar a interface quando preferências
 * ainda não foram salvas ou estão incompletas.
 */

export interface UserPreferencesFallback {
  theme: 'light' | 'dark'
  emailNotifications: boolean
  pushNotifications: boolean
  soundEffects: boolean
  autoPlayMedia: boolean
  contentFilterStrict: boolean
  feedLanguage: string
  compactView: boolean
}

export const DEFAULT_USER_PREFERENCES: UserPreferencesFallback = {
  theme: 'light',
  emailNotifications: true,
  pushNotifications: true,
  soundEffects: false,
  autoPlayMedia: true,
  contentFilterStrict: false,
  feedLanguage: 'pt-BR',
  compactView: false,
}

const PREFERENCES_STORAGE_KEY = 'ctlabs_user_preferences'

/**
 * Carrega as preferências do usuário mesclando dados salvos com fallbacks seguros.
 */
export function getSafeUserPreferences(): UserPreferencesFallback {
  if (typeof window === 'undefined') return DEFAULT_USER_PREFERENCES

  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY)
    if (!raw) return DEFAULT_USER_PREFERENCES
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return DEFAULT_USER_PREFERENCES

    return {
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      emailNotifications:
        typeof parsed.emailNotifications === 'boolean'
          ? parsed.emailNotifications
          : DEFAULT_USER_PREFERENCES.emailNotifications,
      pushNotifications:
        typeof parsed.pushNotifications === 'boolean'
          ? parsed.pushNotifications
          : DEFAULT_USER_PREFERENCES.pushNotifications,
      soundEffects:
        typeof parsed.soundEffects === 'boolean'
          ? parsed.soundEffects
          : DEFAULT_USER_PREFERENCES.soundEffects,
      autoPlayMedia:
        typeof parsed.autoPlayMedia === 'boolean'
          ? parsed.autoPlayMedia
          : DEFAULT_USER_PREFERENCES.autoPlayMedia,
      contentFilterStrict:
        typeof parsed.contentFilterStrict === 'boolean'
          ? parsed.contentFilterStrict
          : DEFAULT_USER_PREFERENCES.contentFilterStrict,
      feedLanguage:
        typeof parsed.feedLanguage === 'string'
          ? parsed.feedLanguage
          : DEFAULT_USER_PREFERENCES.feedLanguage,
      compactView:
        typeof parsed.compactView === 'boolean'
          ? parsed.compactView
          : DEFAULT_USER_PREFERENCES.compactView,
    }
  } catch {
    return DEFAULT_USER_PREFERENCES
  }
}

/**
 * Salva preferências do usuário no armazenamento local com integridade.
 */
export function saveSafeUserPreferences(
  patch: Partial<UserPreferencesFallback>,
): UserPreferencesFallback {
  const current = getSafeUserPreferences()
  const updated = { ...current, ...patch }
  try {
    localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // fallback silencioso se storage indisponível
  }
  return updated
}
