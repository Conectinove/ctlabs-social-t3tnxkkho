// Blindagem recorrente: os 6+ serviços do portal importam { pb } nomeado,
// enquanto a maioria dos componentes usa o default. Manter os DOIS exports.
import PocketBase from 'pocketbase'

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL || 'http://127.0.0.1:8090')

export default pb
export { pb }
