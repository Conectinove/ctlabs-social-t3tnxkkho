// Centralizado para facilitar troca futura — NÃO é cobrança real nesta versão.
export const PREMIUM_PLAN = {
  name: 'Ctlabs Premium',
  priceCents: 1990,
  currency: 'R$',
  label: 'R$ 19,90/mês',
  description:
    'Apoie seus criadores favoritos e desbloqueie posts exclusivos. Valor ilustrativo — sem cobrança real nesta versão.',
} as const

/** Preço padrão de acesso vitalício a um criador (simulado: R$ 149,00 pagamento único) */
export const CREATOR_LIFETIME_PRICE_CENTS = 14900
export const DEFAULT_LIFETIME_PRICE_CENTS = CREATOR_LIFETIME_PRICE_CENTS

/** Valor fixo simulado de remuneração por post patrocinado (R$ 150,00 por post padrão) */
export const SPONSORED_POST_FIXED_CENTS = 15000
export const SPONSORED_POST_FEE_CENTS = SPONSORED_POST_FIXED_CENTS

export const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)

/** Valores padrão de gorjeta rápida (R$ 5, R$ 10, R$ 25) */
export const DEFAULT_TIP_PRESETS_CENTS = [500, 1000, 2500]

const TIP_PRESETS_STORAGE_KEY = 'ctlabs_custom_tip_presets'

/** Lê os valores de gorjeta configurados pelo usuário (ou o padrão) */
export function getCustomTipPresetsCents(): number[] {
  try {
    const raw = localStorage.getItem(TIP_PRESETS_STORAGE_KEY)
    if (!raw) return DEFAULT_TIP_PRESETS_CENTS
    const parsed = JSON.parse(raw)
    if (
      Array.isArray(parsed) &&
      parsed.length === 3 &&
      parsed.every((n) => typeof n === 'number' && n > 0)
    ) {
      return parsed
    }
  } catch {
    // fallback
  }
  return DEFAULT_TIP_PRESETS_CENTS
}

/** Salva 3 valores de gorjeta personalizados em centavos */
export function saveCustomTipPresetsCents(presets: number[]): void {
  try {
    if (presets.length === 3 && presets.every((n) => typeof n === 'number' && n > 0)) {
      localStorage.setItem(TIP_PRESETS_STORAGE_KEY, JSON.stringify(presets))
    }
  } catch {
    // ignore
  }
}
