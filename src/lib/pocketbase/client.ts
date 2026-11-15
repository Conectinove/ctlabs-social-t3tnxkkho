import PocketBase from 'pocketbase'

// URL do backend via env (nome correto: VITE_POCKETBASE_URL)
const baseUrl = import.meta.env.VITE_POCKETBASE_URL

const pb = new PocketBase(baseUrl)

// Blindagem: mantém a sessão viva entre reloads
pb.authStore.loadFromCookie(document.cookie)
pb.authStore.onChange(() => {
  document.cookie = pb.authStore.exportToCookie({ httpOnly: false })
})

// Export duplo OBRIGATÓRIO (bug recorrente): default + nomeado
export default pb
export { pb }
