import PocketBase from 'pocketbase'

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL)
pb.autoCancellation(false)

export default pb

// Export nomeado: 6+ serviços importam { pb } — nunca remover (padrão do projeto).
export { pb }
