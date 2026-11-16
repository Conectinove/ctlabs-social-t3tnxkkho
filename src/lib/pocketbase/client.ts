import PocketBase from 'pocketbase'

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL)
pb.autoCancellation(false)

export default pb

// Export nomeado — 6+ serviços importam { pb }; removê-lo quebra o build
// (MISSING_EXPORT). Blindagem recorrente do projeto.
export { pb }
