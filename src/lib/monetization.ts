// Centralizado para facilitar troca futura — NÃO é cobrança real nesta versão.
export const PREMIUM_PLAN = {
  name: 'Ctlabs Premium',
  priceCents: 1990,
  currency: 'R$',
  label: 'R$ 19,90/mês',
  description:
    'Apoie seus criadores favoritos e desbloqueie posts exclusivos. Valor ilustrativo — sem cobrança real nesta versão.',
} as const

export const formatBRL = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)
