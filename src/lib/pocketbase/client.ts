import PocketBase from 'pocketbase'

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL)
pb.autoCancellation(false)

export default pb

// Export nomeado: 6+ serviços da app importam { pb } — mantenha os DOIS exports.
export { pb }
