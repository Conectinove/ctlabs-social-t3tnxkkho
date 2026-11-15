import PocketBase from 'pocketbase'

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL)
pb.autoCancellation(false)

// Export duplo obrigatório: nomeado e default (imports no projeto dependem dos dois)
export { pb }
export default pb
