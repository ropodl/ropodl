import type { Context } from 'hono'
import { HTTPException } from 'hono/http-exception'
import type { AppEnv } from '../env'

const maxUploadBytes = 4 * 1024 * 1024
const maxDimension = 1920

async function encodeWebp(c: Context<AppEnv>, image: Uint8Array, quality: number) {
  const input = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(image)
      controller.close()
    }
  })
  const result = await c.env.IMAGES.input(input)
    .transform({ width: maxDimension, height: maxDimension, fit: 'scale-down' })
    .output({ format: 'image/webp', quality, anim: true })
  return new Uint8Array(await new Response(result.image()).arrayBuffer())
}

export async function convertToWebp(c: Context<AppEnv>, image: Uint8Array) {
  let data = await encodeWebp(c, image, 80)
  if (data.byteLength > maxUploadBytes) data = await encodeWebp(c, image, 65)

  if (!isWebp(data)) {
    throw new Error('The image converter did not produce a valid WebP image.')
  }
  if (data.byteLength > maxUploadBytes) {
    throw new HTTPException(413, { message: 'The converted WebP image is over the 4 MB limit.' })
  }

  return data
}

function isWebp(data: Uint8Array) {
  return data.byteLength >= 12
    && data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46
    && data[8] === 0x57 && data[9] === 0x45 && data[10] === 0x42 && data[11] === 0x50
}
