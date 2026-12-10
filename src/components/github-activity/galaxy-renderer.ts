import {
  FLOATS_PER_PARTICLE,
  STREAM_SAMPLES,
  type StreamgraphModel,
} from './galaxy-streamgraph'

export type GalaxyBackend = 'webgpu' | 'webgl2' | '2d'

/** Per-strand isolation weight slots in the uniform block (3 × vec4). */
const SERIES_SLOTS = 12
/** 8 scalar header floats + SERIES_SLOTS weights, padded to 16-byte rows. */
const UNIFORM_FLOATS = 8 + SERIES_SLOTS

export interface GalaxyRendererHandle {
  backend: GalaxyBackend
  setActiveSeries: (seriesIndex: number) => void
  resize: (width: number, height: number, dpr: number) => void
  destroy: () => void
}

// Minimal structural WebGPU types so we don't need @webgpu/types as a dependency.
interface GPUAdapterLike {
  requestDevice: () => Promise<GPUDeviceLike>
}

interface GPUDeviceLike {
  createShaderModule: (desc: { code: string }) => unknown
  createBuffer: (desc: { size: number; usage: number }) => GPUBufferLike
  createRenderPipeline: (desc: unknown) => unknown
  createBindGroup: (desc: unknown) => unknown
  createCommandEncoder: () => GPUCommandEncoderLike
  queue: {
    writeBuffer: (
      buffer: GPUBufferLike,
      offset: number,
      data: ArrayBufferView,
    ) => void
    submit: (commands: unknown[]) => void
  }
  destroy?: () => void
}

interface GPUBufferLike {
  destroy: () => void
}

interface GPUCommandEncoderLike {
  beginRenderPass: (desc: unknown) => GPURenderPassEncoderLike
  finish: () => unknown
}

interface GPURenderPassEncoderLike {
  setPipeline: (pipeline: unknown) => void
  setBindGroup: (index: number, group: unknown) => void
  draw: (vertexCount: number, instanceCount?: number) => void
  end: () => void
}

interface GPUCanvasContextLike {
  configure: (config: {
    device: GPUDeviceLike
    format: string
    alphaMode: 'premultiplied' | 'opaque'
  }) => void
  getCurrentTexture: () => { createView: () => unknown }
}

interface NavigatorWithGpu extends Navigator {
  gpu?: {
    requestAdapter: () => Promise<GPUAdapterLike | null>
    getPreferredCanvasFormat: () => string
  }
}

const WGSL_SHADER = /* wgsl */ `
struct Uniforms {
  resolution: vec2<f32>,
  time: f32,
  reveal: f32,
  dpr: f32,
  reducedMotion: f32,
  columns: f32,
  _pad: f32,
  seriesWeights0: vec4<f32>, // strands 0..3
  seriesWeights1: vec4<f32>, // strands 4..7
  seriesWeights2: vec4<f32>, // strands 8..11
};

struct Particle {
  posSizeAlpha: vec4<f32>, // x0, t0, size, alpha
  colorSeries: vec4<f32>,  // r, g, b, kindSeries (-1=star, 0..2=sand, 10..12=spark)
  motionRidge: vec4<f32>,  // phase, flowSpeed, ridge, strand
};

@group(0) @binding(0) var<uniform> u: Uniforms;
@group(0) @binding(1) var<storage, read> particles: array<Particle>;
@group(0) @binding(2) var<storage, read> curves: array<vec2<f32>>;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
  @location(1) color: vec3<f32>,
  @location(2) alpha: f32,
  @location(3) isSpark: f32,
};

fn sampleBand(seriesIdx: u32, xNorm: f32) -> vec2<f32> {
  let cols = u32(u.columns);
  let pos = clamp(xNorm, 0.0, 1.0) * f32(cols - 1u);
  let c0 = u32(floor(pos));
  let c1 = min(cols - 1u, c0 + 1u);
  let frac = pos - f32(c0);
  let base = seriesIdx * cols;
  return mix(curves[base + c0], curves[base + c1], frac);
}

@vertex
fn vs_main(
  @builtin(vertex_index) vIdx: u32,
  @builtin(instance_index) iIdx: u32
) -> VsOut {
  let p = particles[iIdx];
  var quad = array<vec2<f32>, 6>(
    vec2<f32>(-1.0, -1.0),
    vec2<f32>( 1.0, -1.0),
    vec2<f32>(-1.0,  1.0),
    vec2<f32>(-1.0,  1.0),
    vec2<f32>( 1.0, -1.0),
    vec2<f32>( 1.0,  1.0)
  );
  let corner = quad[vIdx];

  let kindSeries = p.colorSeries.w;
  let isStar = kindSeries < -0.5;
  let isSpark = kindSeries >= 9.5;
  let seriesIdx = select(kindSeries, kindSeries - 10.0, isSpark);

  let motionScale = select(1.0, 0.0, u.reducedMotion > 0.5);
  let phase = p.motionRidge.x;
  let flowSpeed = p.motionRidge.y;
  let ridge = p.motionRidge.z;
  let strand = p.motionRidge.w;

  var x = p.posSizeAlpha.x;
  var y = p.posSizeAlpha.y;
  var color = p.colorSeries.xyz;
  var alpha = p.posSizeAlpha.w;
  var sizePx = p.posSizeAlpha.z;

  if (isStar) {
    x = fract(x + u.time * flowSpeed * 0.25 * motionScale);
    let twinkle = 0.65 + 0.35 * sin(u.time * 1.4 + phase) * motionScale;
    alpha = alpha * twinkle;
  } else {
    // Continuous liquid-sand advection along the ribbon curves.
    x = fract(x + u.time * flowSpeed * motionScale);
    let band = sampleBand(u32(max(0.0, seriesIdx)), x);

    // Subtle multi-frequency liquid current swirl inside the ribbon.
    let wave1 = sin(x * 16.0 - u.time * 1.35 + phase) * 0.042;
    let wave2 = cos(x * 32.0 + u.time * 0.85 + strand * 6.2831) * 0.022;
    var t = clamp(p.posSizeAlpha.y + (wave1 + wave2) * motionScale, 0.015, 0.985);

    if (isSpark) {
      // Sparks arc slightly out of the ribbon crest and glint sharply.
      let lift = sin(u.time * 1.5 + phase) * 0.032 * motionScale;
      y = mix(band.x, band.y, t) - abs(lift);
      let glint = pow(0.5 + 0.5 * sin(u.time * (3.2 + flowSpeed * 42.0) + phase), 10.0);
      alpha = alpha * (0.12 + 1.35 * glint);
      sizePx = sizePx * (0.65 + 1.15 * glint);
      color = mix(color, vec3<f32>(1.0, 0.99, 0.95), glint * 0.85);
    } else {
      y = mix(band.x, band.y, t);

      // Travelling waves of light pulsing down each luminous stratum.
      let pulse1 = pow(0.5 + 0.5 * sin(x * 11.0 - u.time * 2.1 + strand * 4.5 + seriesIdx * 1.9), 4.0);
      let pulse2 = pow(0.5 + 0.5 * sin(x * 23.0 - u.time * 3.4 + phase * 0.5), 6.0);
      let lightEnergy = (pulse1 * 0.72 + pulse2 * 0.35) * (0.35 + 0.65 * ridge) * motionScale;

      color = mix(color, vec3<f32>(1.0, 0.97, 0.92), lightEnergy * 0.58);
      alpha = alpha * (0.84 + lightEnergy * 0.95);
      sizePx = sizePx * (0.95 + lightEnergy * 0.35);
    }

    // Soft fade at horizontal edges so wrap-around is seamless.
    let edgeFade = smoothstep(0.0, 0.035, x) * smoothstep(1.0, 0.965, x);
    alpha = alpha * edgeFade;
  }

  // Left-to-right intro reveal wipe.
  let revealEdge = smoothstep(x - 0.08, x + 0.02, u.reveal);

  // Smoothly damped hover/legend series isolation (up to 12 strand slots).
  var seriesBoost = 1.0;
  var sizeBoost = 1.0;
  if (!isStar) {
    let sInt = u32(max(0.0, seriesIdx));
    if (sInt == 0u) {
      seriesBoost = u.seriesWeights0.x;
    } else if (sInt == 1u) {
      seriesBoost = u.seriesWeights0.y;
    } else if (sInt == 2u) {
      seriesBoost = u.seriesWeights0.z;
    } else if (sInt == 3u) {
      seriesBoost = u.seriesWeights0.w;
    } else if (sInt == 4u) {
      seriesBoost = u.seriesWeights1.x;
    } else if (sInt == 5u) {
      seriesBoost = u.seriesWeights1.y;
    } else if (sInt == 6u) {
      seriesBoost = u.seriesWeights1.z;
    } else if (sInt == 7u) {
      seriesBoost = u.seriesWeights1.w;
    } else if (sInt == 8u) {
      seriesBoost = u.seriesWeights2.x;
    } else if (sInt == 9u) {
      seriesBoost = u.seriesWeights2.y;
    } else if (sInt == 10u) {
      seriesBoost = u.seriesWeights2.z;
    } else {
      seriesBoost = u.seriesWeights2.w;
    }
    sizeBoost = mix(0.86, 1.16, clamp((seriesBoost - 0.18) / 1.37, 0.0, 1.0));
  }

  let px = x * u.resolution.x;
  let py = y * u.resolution.y;
  let radiusPx = sizePx * u.dpr * sizeBoost;

  let worldX = px + corner.x * radiusPx;
  let worldY = py + corner.y * radiusPx;
  let ndcX = (worldX / u.resolution.x) * 2.0 - 1.0;
  let ndcY = 1.0 - (worldY / u.resolution.y) * 2.0;

  var out: VsOut;
  out.pos = vec4<f32>(ndcX, ndcY, 0.0, 1.0);
  out.uv = corner;
  out.color = color * select(1.0, 1.15, seriesBoost > 1.2);
  out.alpha = alpha * revealEdge * seriesBoost;
  out.isSpark = select(0.0, 1.0, isSpark);
  return out;
}

@fragment
fn fs_main(in: VsOut) -> @location(0) vec4<f32> {
  let d = length(in.uv);
  if (d > 1.0) {
    discard;
  }
  var glow = exp(-d * d * 4.8);
  if (in.isSpark > 0.5) {
    // Crisp star-spark core + subtle cross glint.
    let core = exp(-d * d * 14.0);
    let crossX = exp(-abs(in.uv.y) * 14.0) * exp(-abs(in.uv.x) * 3.0);
    let crossY = exp(-abs(in.uv.x) * 14.0) * exp(-abs(in.uv.y) * 3.0);
    glow = clamp(core * 1.1 + (crossX + crossY) * 0.45 + glow * 0.25, 0.0, 1.0);
  }
  return vec4<f32>(in.color, in.alpha * glow);
}
`

const WEBGL2_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec4 aPosSizeAlpha;
layout(location = 1) in vec4 aColorSeries;
layout(location = 2) in vec4 aMotionRidge;

uniform sampler2D uCurvesTex;
uniform vec2 uResolution;
uniform float uTime;
uniform vec4 uSeriesWeights0;
uniform vec4 uSeriesWeights1;
uniform vec4 uSeriesWeights2;
uniform float uReveal;
uniform float uDpr;
uniform float uReducedMotion;
uniform float uColumns;

out vec3 vColor;
out float vAlpha;
out float vIsSpark;

vec2 sampleBand(int seriesIdx, float xNorm) {
  int cols = int(uColumns);
  float pos = clamp(xNorm, 0.0, 1.0) * float(cols - 1);
  int c0 = int(floor(pos));
  int c1 = min(cols - 1, c0 + 1);
  float frac = pos - float(c0);
  vec2 b0 = texelFetch(uCurvesTex, ivec2(c0, seriesIdx), 0).rg;
  vec2 b1 = texelFetch(uCurvesTex, ivec2(c1, seriesIdx), 0).rg;
  return mix(b0, b1, frac);
}

void main() {
  float kindSeries = aColorSeries.w;
  bool isStar = kindSeries < -0.5;
  bool isSpark = kindSeries >= 9.5;
  float seriesIdx = isSpark ? kindSeries - 10.0 : kindSeries;

  float motionScale = uReducedMotion > 0.5 ? 0.0 : 1.0;
  float phase = aMotionRidge.x;
  float flowSpeed = aMotionRidge.y;
  float ridge = aMotionRidge.z;
  float strand = aMotionRidge.w;

  float x = aPosSizeAlpha.x;
  float y = aPosSizeAlpha.y;
  vec3 color = aColorSeries.xyz;
  float alpha = aPosSizeAlpha.w;
  float sizePx = aPosSizeAlpha.z;

  if (isStar) {
    x = fract(x + uTime * flowSpeed * 0.25 * motionScale);
    float twinkle = 0.65 + 0.35 * sin(uTime * 1.4 + phase) * motionScale;
    alpha *= twinkle;
  } else {
    x = fract(x + uTime * flowSpeed * motionScale);
    vec2 band = sampleBand(int(max(0.0, seriesIdx)), x);

    float wave1 = sin(x * 16.0 - uTime * 1.35 + phase) * 0.042;
    float wave2 = cos(x * 32.0 + uTime * 0.85 + strand * 6.2831) * 0.022;
    float t = clamp(aPosSizeAlpha.y + (wave1 + wave2) * motionScale, 0.015, 0.985);

    if (isSpark) {
      float lift = sin(uTime * 1.5 + phase) * 0.032 * motionScale;
      y = mix(band.x, band.y, t) - abs(lift);
      float glint = pow(0.5 + 0.5 * sin(uTime * (3.2 + flowSpeed * 42.0) + phase), 10.0);
      alpha *= (0.12 + 1.35 * glint);
      sizePx *= (0.65 + 1.15 * glint);
      color = mix(color, vec3(1.0, 0.99, 0.95), glint * 0.85);
    } else {
      y = mix(band.x, band.y, t);

      float pulse1 = pow(0.5 + 0.5 * sin(x * 11.0 - uTime * 2.1 + strand * 4.5 + seriesIdx * 1.9), 4.0);
      float pulse2 = pow(0.5 + 0.5 * sin(x * 23.0 - uTime * 3.4 + phase * 0.5), 6.0);
      float lightEnergy = (pulse1 * 0.72 + pulse2 * 0.35) * (0.35 + 0.65 * ridge) * motionScale;

      color = mix(color, vec3(1.0, 0.97, 0.92), lightEnergy * 0.58);
      alpha *= (0.84 + lightEnergy * 0.95);
      sizePx *= (0.95 + lightEnergy * 0.35);
    }

    float edgeFade = smoothstep(0.0, 0.035, x) * smoothstep(1.0, 0.965, x);
    alpha *= edgeFade;
  }

  float revealEdge = smoothstep(x - 0.08, x + 0.02, uReveal);

  float seriesBoost = 1.0;
  float sizeBoost = 1.0;
  if (!isStar) {
    if (seriesIdx < 0.5) {
      seriesBoost = uSeriesWeights0.x;
    } else if (seriesIdx < 1.5) {
      seriesBoost = uSeriesWeights0.y;
    } else if (seriesIdx < 2.5) {
      seriesBoost = uSeriesWeights0.z;
    } else if (seriesIdx < 3.5) {
      seriesBoost = uSeriesWeights0.w;
    } else if (seriesIdx < 4.5) {
      seriesBoost = uSeriesWeights1.x;
    } else if (seriesIdx < 5.5) {
      seriesBoost = uSeriesWeights1.y;
    } else if (seriesIdx < 6.5) {
      seriesBoost = uSeriesWeights1.z;
    } else if (seriesIdx < 7.5) {
      seriesBoost = uSeriesWeights1.w;
    } else if (seriesIdx < 8.5) {
      seriesBoost = uSeriesWeights2.x;
    } else if (seriesIdx < 9.5) {
      seriesBoost = uSeriesWeights2.y;
    } else if (seriesIdx < 10.5) {
      seriesBoost = uSeriesWeights2.z;
    } else {
      seriesBoost = uSeriesWeights2.w;
    }
    sizeBoost = mix(0.86, 1.16, clamp((seriesBoost - 0.18) / 1.37, 0.0, 1.0));
  }

  gl_Position = vec4(x * 2.0 - 1.0, 1.0 - y * 2.0, 0.0, 1.0);
  gl_PointSize = sizePx * 2.0 * uDpr * sizeBoost;

  vColor = color * (seriesBoost > 1.2 ? 1.15 : 1.0);
  vAlpha = alpha * revealEdge * seriesBoost;
  vIsSpark = isSpark ? 1.0 : 0.0;
}
`

const WEBGL2_FS = `#version 300 es
precision highp float;

in vec3 vColor;
in float vAlpha;
in float vIsSpark;
out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float d = length(uv);
  if (d > 1.0) discard;
  float glow = exp(-d * d * 4.8);
  if (vIsSpark > 0.5) {
    float core = exp(-d * d * 14.0);
    float crossX = exp(-abs(uv.y) * 14.0) * exp(-abs(uv.x) * 3.0);
    float crossY = exp(-abs(uv.x) * 14.0) * exp(-abs(uv.y) * 3.0);
    glow = clamp(core * 1.1 + (crossX + crossY) * 0.45 + glow * 0.25, 0.0, 1.0);
  }
  fragColor = vec4(vColor, vAlpha * glow);
}
`

async function initWebGPU(
  canvas: HTMLCanvasElement,
  model: StreamgraphModel,
  reducedMotion: boolean,
): Promise<GalaxyRendererHandle | null> {
  const nav = navigator as NavigatorWithGpu
  if (!nav.gpu) {
    return null
  }
  const adapter = await nav.gpu.requestAdapter()
  if (!adapter) {
    return null
  }
  const device = await adapter.requestDevice()
  const context = canvas.getContext(
    'webgpu',
  ) as unknown as GPUCanvasContextLike | null
  if (!context) {
    return null
  }

  const format = nav.gpu.getPreferredCanvasFormat()
  context.configure({
    device,
    format,
    alphaMode: 'premultiplied',
  })

  // GPUBufferUsage: UNIFORM = 0x40, STORAGE = 0x80, COPY_DST = 0x08
  // Uniforms struct is 20 floats = 80 bytes (16-byte aligned).
  const uniformBuffer = device.createBuffer({
    size: UNIFORM_FLOATS * 4,
    usage: 0x40 | 0x08,
  })
  const particleBuffer = device.createBuffer({
    size: model.particles.byteLength,
    usage: 0x80 | 0x08,
  })
  const curveBuffer = device.createBuffer({
    size: model.ribbonCurves.byteLength,
    usage: 0x80 | 0x08,
  })
  device.queue.writeBuffer(particleBuffer, 0, model.particles)
  device.queue.writeBuffer(curveBuffer, 0, model.ribbonCurves)

  const shaderModule = device.createShaderModule({ code: WGSL_SHADER })
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: {
      module: shaderModule,
      entryPoint: 'vs_main',
    },
    fragment: {
      module: shaderModule,
      entryPoint: 'fs_main',
      targets: [
        {
          format,
          blend: {
            color: {
              srcFactor: 'src-alpha',
              dstFactor: 'one',
              operation: 'add',
            },
            alpha: {
              srcFactor: 'one',
              dstFactor: 'one-minus-src-alpha',
              operation: 'add',
            },
          },
        },
      ],
    },
    primitive: { topology: 'triangle-list' },
  }) as { getBindGroupLayout: (index: number) => unknown }

  const bindGroup = device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: { buffer: uniformBuffer } },
      { binding: 1, resource: { buffer: particleBuffer } },
      { binding: 2, resource: { buffer: curveBuffer } },
    ],
  })

  let activeSeries = -1
  let dpr = Math.min(window.devicePixelRatio || 1, 2)
  let rafId = 0
  let destroyed = false
  const startTime = performance.now()
  let lastTime = startTime
  const weights = new Float32Array(SERIES_SLOTS).fill(1)
  const uniformData = new Float32Array(UNIFORM_FLOATS)

  const renderFrame = (now: number) => {
    if (destroyed) return
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001))
    lastTime = now
    const elapsed = (now - startTime) * 0.001
    const reveal = reducedMotion ? 1.15 : Math.min(1.15, elapsed * 0.95)
    const damp = reducedMotion ? 1 : 1 - Math.exp(-dt * 11)

    for (let s = 0; s < SERIES_SLOTS; s += 1) {
      const target = activeSeries < 0 ? 1.0 : s === activeSeries ? 1.55 : 0.18
      weights[s] = (weights[s] ?? 1) + (target - (weights[s] ?? 1)) * damp
    }

    uniformData[0] = canvas.width
    uniformData[1] = canvas.height
    uniformData[2] = elapsed
    uniformData[3] = reveal
    uniformData[4] = dpr
    uniformData[5] = reducedMotion ? 1 : 0
    uniformData[6] = STREAM_SAMPLES
    uniformData[7] = 0
    for (let s = 0; s < SERIES_SLOTS; s += 1) {
      uniformData[8 + s] = weights[s] ?? 1
    }
    device.queue.writeBuffer(uniformBuffer, 0, uniformData)

    const encoder = device.createCommandEncoder()
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: context.getCurrentTexture().createView(),
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, bindGroup)
    pass.draw(6, model.particleCount)
    pass.end()
    device.queue.submit([encoder.finish()])

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(renderFrame)
    }
  }

  rafId = window.requestAnimationFrame(renderFrame)

  return {
    backend: 'webgpu',
    setActiveSeries: (idx: number) => {
      activeSeries = idx
      if (reducedMotion && !destroyed) {
        renderFrame(performance.now())
      }
    },
    resize: (width: number, height: number, nextDpr: number) => {
      dpr = nextDpr
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      if (reducedMotion && !destroyed) {
        renderFrame(performance.now())
      }
    },
    destroy: () => {
      destroyed = true
      window.cancelAnimationFrame(rafId)
      uniformBuffer.destroy()
      particleBuffer.destroy()
      curveBuffer.destroy()
      device.destroy?.()
    },
  }
}

function initWebGL2(
  canvas: HTMLCanvasElement,
  model: StreamgraphModel,
  reducedMotion: boolean,
): GalaxyRendererHandle | null {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    powerPreference: 'high-performance',
  })
  if (!gl) {
    return null
  }

  const compile = (type: number, source: string): WebGLShader | null => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader)
      return null
    }
    return shader
  }

  const vs = compile(gl.VERTEX_SHADER, WEBGL2_VS)
  const fs = compile(gl.FRAGMENT_SHADER, WEBGL2_FS)
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs)
    if (fs) gl.deleteShader(fs)
    return null
  }

  const program = gl.createProgram()
  if (!program) return null
  gl.attachShader(program, vs)
  gl.attachShader(program, fs)
  gl.linkProgram(program)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }

  // Upload ribbon curves as a (columns x seriesCount) RG32F texture for texelFetch.
  const curvesTex = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, curvesTex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RG32F,
    model.columns,
    model.seriesCount,
    0,
    gl.RG,
    gl.FLOAT,
    model.ribbonCurves,
  )

  const vao = gl.createVertexArray()
  const vbo = gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
  gl.bufferData(gl.ARRAY_BUFFER, model.particles, gl.STATIC_DRAW)

  const stride = FLOATS_PER_PARTICLE * 4
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0, 4, gl.FLOAT, false, stride, 0)
  gl.enableVertexAttribArray(1)
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 16)
  gl.enableVertexAttribArray(2)
  gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 32)
  gl.bindVertexArray(null)

  const uCurvesTex = gl.getUniformLocation(program, 'uCurvesTex')
  const uResolution = gl.getUniformLocation(program, 'uResolution')
  const uTime = gl.getUniformLocation(program, 'uTime')
  const uSeriesWeights0 = gl.getUniformLocation(program, 'uSeriesWeights0')
  const uSeriesWeights1 = gl.getUniformLocation(program, 'uSeriesWeights1')
  const uSeriesWeights2 = gl.getUniformLocation(program, 'uSeriesWeights2')
  const uReveal = gl.getUniformLocation(program, 'uReveal')
  const uDpr = gl.getUniformLocation(program, 'uDpr')
  const uReducedMotion = gl.getUniformLocation(program, 'uReducedMotion')
  const uColumns = gl.getUniformLocation(program, 'uColumns')

  gl.enable(gl.BLEND)
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

  let activeSeries = -1
  let dpr = Math.min(window.devicePixelRatio || 1, 2)
  let rafId = 0
  let destroyed = false
  const startTime = performance.now()
  let lastTime = startTime
  const weights = new Float32Array(SERIES_SLOTS).fill(1)

  const renderFrame = (now: number) => {
    if (destroyed) return
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001))
    lastTime = now
    const elapsed = (now - startTime) * 0.001
    const reveal = reducedMotion ? 1.15 : Math.min(1.15, elapsed * 0.95)
    const damp = reducedMotion ? 1 : 1 - Math.exp(-dt * 11)

    for (let s = 0; s < SERIES_SLOTS; s += 1) {
      const target = activeSeries < 0 ? 1.0 : s === activeSeries ? 1.55 : 0.18
      weights[s] = (weights[s] ?? 1) + (target - (weights[s] ?? 1)) * damp
    }

    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)

    gl.useProgram(program)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, curvesTex)
    gl.uniform1i(uCurvesTex, 0)
    gl.uniform2f(uResolution, canvas.width, canvas.height)
    gl.uniform1f(uTime, elapsed)
    gl.uniform4f(
      uSeriesWeights0,
      weights[0] ?? 1,
      weights[1] ?? 1,
      weights[2] ?? 1,
      weights[3] ?? 1,
    )
    gl.uniform4f(
      uSeriesWeights1,
      weights[4] ?? 1,
      weights[5] ?? 1,
      weights[6] ?? 1,
      weights[7] ?? 1,
    )
    gl.uniform4f(
      uSeriesWeights2,
      weights[8] ?? 1,
      weights[9] ?? 1,
      weights[10] ?? 1,
      weights[11] ?? 1,
    )
    gl.uniform1f(uReveal, reveal)
    gl.uniform1f(uDpr, dpr)
    gl.uniform1f(uReducedMotion, reducedMotion ? 1 : 0)
    gl.uniform1f(uColumns, model.columns)

    gl.bindVertexArray(vao)
    gl.drawArrays(gl.POINTS, 0, model.particleCount)
    gl.bindVertexArray(null)

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(renderFrame)
    }
  }

  rafId = window.requestAnimationFrame(renderFrame)

  return {
    backend: 'webgl2',
    setActiveSeries: (idx: number) => {
      activeSeries = idx
      if (reducedMotion && !destroyed) {
        renderFrame(performance.now())
      }
    },
    resize: (width: number, height: number, nextDpr: number) => {
      dpr = nextDpr
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      if (reducedMotion && !destroyed) {
        renderFrame(performance.now())
      }
    },
    destroy: () => {
      destroyed = true
      window.cancelAnimationFrame(rafId)
      gl.deleteTexture(curvesTex)
      gl.deleteBuffer(vbo)
      gl.deleteVertexArray(vao)
      gl.deleteProgram(program)
    },
  }
}

function initCanvas2D(
  canvas: HTMLCanvasElement,
  model: StreamgraphModel,
): GalaxyRendererHandle {
  const ctx = canvas.getContext('2d')
  let activeSeries = -1
  let dpr = Math.min(window.devicePixelRatio || 1, 2)

  const draw = () => {
    if (!ctx) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.globalCompositeOperation = 'lighter'
    const data = model.particles
    for (let i = 0; i < model.particleCount; i += 2) {
      const base = i * FLOATS_PER_PARTICLE
      const xNorm = data[base] ?? 0
      const tNorm = data[base + 1] ?? 0
      const kindSeries = data[base + 7] ?? -1
      const isStar = kindSeries < -0.5
      const seriesIdx =
        kindSeries >= 9.5 ? Math.round(kindSeries - 10) : Math.round(kindSeries)

      let yNorm = tNorm
      if (!isStar) {
        const col = Math.min(
          model.columns - 1,
          Math.max(0, Math.round(xNorm * (model.columns - 1))),
        )
        const cIdx = (seriesIdx * model.columns + col) * 2
        const y0 = model.ribbonCurves[cIdx] ?? 0.5
        const y1 = model.ribbonCurves[cIdx + 1] ?? 0.6
        yNorm = y0 + (y1 - y0) * tNorm
      }

      const x = xNorm * canvas.width
      const y = yNorm * canvas.height
      const rPx = (data[base + 2] ?? 1) * dpr * 0.7
      let alpha = data[base + 3] ?? 0.3
      const r = Math.round((data[base + 4] ?? 1) * 255)
      const g = Math.round((data[base + 5] ?? 1) * 255)
      const b = Math.round((data[base + 6] ?? 1) * 255)
      if (activeSeries >= 0 && !isStar) {
        alpha *= Math.abs(seriesIdx - activeSeries) < 0.25 ? 1.45 : 0.2
      }
      ctx.fillStyle = `rgba(${r},${g},${b},${Math.min(1, alpha)})`
      ctx.fillRect(x - rPx, y - rPx, rPx * 2, rPx * 2)
    }
  }

  draw()

  return {
    backend: '2d',
    setActiveSeries: (idx: number) => {
      activeSeries = idx
      draw()
    },
    resize: (width: number, height: number, nextDpr: number) => {
      dpr = nextDpr
      canvas.width = Math.max(1, Math.round(width * dpr))
      canvas.height = Math.max(1, Math.round(height * dpr))
      draw()
    },
    destroy: () => {
      ctx?.clearRect(0, 0, canvas.width, canvas.height)
    },
  }
}

export async function mountGalaxyRenderer(
  canvas: HTMLCanvasElement,
  model: StreamgraphModel,
  reducedMotion: boolean,
): Promise<GalaxyRendererHandle> {
  try {
    const gpu = await initWebGPU(canvas, model, reducedMotion)
    if (gpu) {
      return gpu
    }
  } catch {
    // Fall through to WebGL2.
  }

  const gl2 = initWebGL2(canvas, model, reducedMotion)
  if (gl2) {
    return gl2
  }

  return initCanvas2D(canvas, model)
}
