import PocketBase from 'pocketbase'

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL)
pb.autoCancellation(false)

export default pb

// Export nomeado — 6+ serviços importam { pb } diretamente. NÃO remover
// (rodadas anteriores quebraram o build ao perder esta linha).
export { pb }
