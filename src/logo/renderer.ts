import { vertex, fragment } from './shaders'

const settings = {
  zoom: 1.115,
  blur: 2.1,
  aberration: 1.65,
  sepia: 0.26,
  vignette: 0,
  halo: 0,
  grain: 0,
  shiftX: 0.19,
  shiftY: 0.075,
  decayMs: 60,
}
export { settings }

export function renderer(canvas: HTMLCanvasElement, link: HTMLAnchorElement) {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    depth: false,
    preserveDrawingBuffer: true,
  })
  if (!gl) return
  const program = gl.createProgram()!
  const buffer = gl.createBuffer()
  const texture = gl.createTexture()
  function dispose() {
    gl!.useProgram(null)
    gl!.deleteTexture(texture)
    gl!.deleteBuffer(buffer)
    gl!.deleteProgram(program)
  }
  try {
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program) || 'Logo shader')
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    )
    const pos = gl.getAttribLocation(program, 'position')
    gl.enableVertexAttribArray(pos)
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    const uniform = (name: string) => gl.getUniformLocation(program, name)
    const center = uniform('center')
    return {
      dispose,
      resize() {
        const { width, height, top } = link.getBoundingClientRect()
        const ratio = Math.min(devicePixelRatio, 2)
        const source = document.createElement('canvas')
        source.width = canvas.width = Math.round(width * ratio)
        source.height = canvas.height = Math.round(height * ratio)
        const ctx = source.getContext('2d')!
        ctx.scale(source.width / width, source.height / height)
        const style = getComputedStyle(link)
        ctx.font = style.fontWeight + ' ' + style.fontSize + ' Playfair'
        ctx.fontKerning = 'normal'
        ctx.textAlign = 'center'
        const text = link.querySelector('span')!.textContent!
        const baseline =
          link.querySelector('i')!.getBoundingClientRect().top - top
        const m = ctx.measureText(text)
        if (
          Math.max(m.actualBoundingBoxLeft, m.actualBoundingBoxRight) >
            width / 2 ||
          baseline < m.actualBoundingBoxAscent ||
          baseline + m.actualBoundingBoxDescent > height
        )
          throw Error('Logo overflow')
        ctx.fillText(text, width / 2, baseline)
        gl.viewport(0, 0, source.width, source.height)
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          source,
        )
        gl.uniform2f(uniform('size'), width, height)
        gl.uniform3fv(
          uniform('ink'),
          style.color
            .match(/\d+/g)!
            .slice(0, 3)
            .map((n) => Number(n) / 255),
        )
        const strength = Math.min(1, width / 600)
        const s = settings
        gl.uniform4f(
          uniform('optics'),
          s.zoom,
          s.blur * strength,
          s.aberration * strength,
          s.sepia,
        )
        gl.uniform3f(uniform('extras'), s.vignette, s.halo, s.grain)
      },
      draw(x: number, y: number) {
        gl.uniform2f(center, x, y)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR)
          throw Error('Logo render failed')
      },
    }
  } catch (error) {
    dispose()
    throw error
  }
}
