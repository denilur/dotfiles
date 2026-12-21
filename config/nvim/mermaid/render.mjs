import { readFileSync } from 'node:fs'
import { renderMermaidASCII } from 'beautiful-mermaid'

const sources = JSON.parse(readFileSync(0, 'utf8'))
console.log(JSON.stringify(sources.map(source => {
  try {
    return renderMermaidASCII(source)
  } catch {
    return null
  }
})))
