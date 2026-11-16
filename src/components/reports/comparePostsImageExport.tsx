// Captura DOM→PNG do comparativo de posts (Exportar como imagem), via
// html-to-image. Monta a ComparePostsExportView fora da tela, espera um frame
// (fonts/layout), captura com fundo branco opaco e dispara o download.
import { createRoot, type Root } from 'react-dom/client'
import { toPng } from 'html-to-image'
import type { CreatorPostPerformanceItem } from '@/services/salesReports'
import type { CompareRow } from './comparePostsMetrics'
import { ComparePostsExportView } from './ComparePostsExportView'

const OFFSCREEN_STYLE = 'position:fixed;left:-10000px;top:0;z-index:-1;'

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
}

function slugify(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 40) || 'post'
  )
}

function triggerDownload(dataUrl: string, fileName: string): void {
  const link = document.createElement('a')
  link.download = fileName
  link.href = dataUrl
  document.body.appendChild(link)
  link.click()
  link.remove()
}

/**
 * Renderiza a visão de exportação fora da tela e devolve o data URL PNG.
 * O chamador decide como avisar sucesso/erro (toast honesto no diálogo).
 */
export async function captureComparePostsPng(args: {
  postA: CreatorPostPerformanceItem
  postB: CreatorPostPerformanceItem
  rows: CompareRow[]
  periodLabel: string
  generatedAt: string
}): Promise<string> {
  const host = document.createElement('div')
  host.setAttribute('style', OFFSCREEN_STYLE)
  document.body.appendChild(host)

  let root: Root | null = null
  try {
    root = createRoot(host)
    root.render(
      <ComparePostsExportView
        postA={args.postA}
        postB={args.postB}
        rows={args.rows}
        periodLabel={args.periodLabel}
        generatedAt={args.generatedAt}
      />,
    )
    // Dois frames: React ainda não pintou nada no primeiro commit síncrono do
    // createRoot — sem isso a captura sai em branco.
    await nextFrame()

    const node = host.firstElementChild
    if (!(node instanceof HTMLElement)) {
      throw new Error('view não montou')
    }
    const dataUrl = await toPng(node, {
      backgroundColor: '#ffffff',
      pixelRatio: 2,
      // Evita travar em recursos externos: o conteúdo desta visão é 100% local.
      skipFonts: false,
      cacheBust: true,
    })
    return dataUrl
  } finally {
    // Limpeza garantida mesmo quando a captura falha — sem nó órfão no body.
    if (root) root.unmount()
    host.remove()
  }
}

export function comparePostsFileName(
  postA: CreatorPostPerformanceItem,
  postB: CreatorPostPerformanceItem,
): string {
  const a = slugify(postA.title || postA.content || 'post-a')
  const b = slugify(postB.title || postB.content || 'post-b')
  return `comparativo-${a}-vs-${b}.png`
}

export { triggerDownload }
