import { readFile, writeFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import 'dotenv/config'
import { GoogleGenAI } from '@google/genai'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const DOCS_DIR = join(__dirname, 'docs')
const OUTPUT_FILE = join(__dirname, '..', 'backend', 'src', 'data', 'embedded_chunks.json')

const GEMINI_API_KEY = process.env.GEMINI_API_KEY

function generateMockVector(seedText) {
  // Simple deterministic pseudo-random vector generator based on text hashing
  let hash = 0
  for (let i = 0; i < seedText.length; i++) {
    hash = seedText.charCodeAt(i) + ((hash << 5) - hash)
  }
  
  const vector = []
  let currentSeed = hash
  for (let i = 0; i < 768; i++) {
    currentSeed = (currentSeed * 9301 + 49297) % 233280
    vector.push(currentSeed / 233280 - 0.5)
  }
  
  // Normalize vector to unit length
  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0))
  return vector.map((v) => v / (magnitude || 1))
}

async function run() {
  console.log('Building fallback database...')
  
  let files
  try {
    files = await readdir(DOCS_DIR)
  } catch (err) {
    console.error('Error reading docs directory:', err.message)
    process.exit(1)
  }

  const chunks = []
  let chunkId = 1

  for (const file of files) {
    if (!file.endsWith('.md')) continue
    
    console.log(`Processing file: ${file}`)
    const content = await readFile(join(DOCS_DIR, file), 'utf-8')
    
    // Simple chunking by sections or paragraphs
    const paragraphs = content.split('\n\n')
    let currentHeader = ''
    
    for (const para of paragraphs) {
      const trimmed = para.trim()
      if (!trimmed) continue
      
      if (trimmed.startsWith('#')) {
        currentHeader = trimmed.replace(/^#+\s+/, '')
        continue
      }
      
      const chunkText = currentHeader ? `[Topic: ${currentHeader}] ${trimmed}` : trimmed
      
      chunks.push({
        id: `chunk-${chunkId++}`,
        source: file,
        text: chunkText,
      })
    }
  }

  console.log(`Total chunks created: ${chunks.length}`)

  let ai = null
  if (GEMINI_API_KEY && GEMINI_API_KEY !== 'your_gemini_api_key_here') {
    console.log('Gemini API key detected, generating real embeddings...')
    ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY })
  } else {
    console.log('No Gemini API key. Generating deterministic pseudo-embeddings for testing...')
  }

  const embeddedChunks = []
  
  for (const chunk of chunks) {
    let vector
    if (ai) {
      try {
        const response = await ai.models.embedContent({
          model: 'text-embedding-004',
          contents: chunk.text,
        })
        // The @google/genai v2 SDK always uses embeddings[0].values
        vector = response.embeddings?.[0]?.values ?? null
        if (!vector) throw new Error('No vector values in response')
      } catch (err) {
        console.error(`Gemini embedding failed for chunk ${chunk.id}:`, err.message)
        vector = generateMockVector(chunk.text)
      }
    } else {
      vector = generateMockVector(chunk.text)
    }

    embeddedChunks.push({
      ...chunk,
      vector,
    })
  }

  await writeFile(OUTPUT_FILE, JSON.stringify(embeddedChunks, null, 2), 'utf-8')
  console.log(`Saved ${embeddedChunks.length} embedded chunks to ${OUTPUT_FILE}`)
}

run().catch(console.error)
