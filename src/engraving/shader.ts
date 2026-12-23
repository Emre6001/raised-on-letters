import { BufferImageSource, Mesh, MeshGeometry, Shader, Texture } from 'pixi.js';
import { SLOPE } from './engrave';
import { PAPER, rgb } from './inks';

const vertex = /* glsl */ `
in vec2 aPosition;
in vec2 aUV;
out vec2 vUV;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  mat3 toScreen = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((toScreen * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vUV = aUV;
}`;

// The same formula as engravePixels in engrave.ts. Red holds the height, green the shape.
const fragment = /* glsl */ `
in vec2 vUV;
out vec4 finalColor;
uniform sampler2D uMap;
uniform vec2 uSize;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform float uPitch;
uniform float uZoom;

float cover(float u, float k) {
  float d = abs(fract(u / uPitch) - 0.5) * 2.0;
  return clamp((k - d) * uPitch * 0.5 * uZoom + 0.5, 0.0, 1.0);
}
float height(vec2 p) { return texture(uMap, p / uSize).r * 255.0; }
float shape(vec2 p) {
  vec2 uv = p / uSize;
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  return texture(uMap, uv).g * inside.x * inside.y;
}

void main() {
  vec2 p = vUV * uSize;
  float body = smoothstep(0.3, 0.5, shape(p));
  if (body <= 0.0) discard;
  float across = height(p + vec2(5.0, 0.0)) - height(p - vec2(5.0, 0.0));
  float down = height(p + vec2(0.0, 5.0)) - height(p - vec2(0.0, 5.0));
  float light = 0.64 + (-0.5 * across + 0.85 * down) / 75.0;
  float dark = clamp(1.0 - light, 0.14, 0.95);
  float r = uPitch / 3.0;
  float near = min(
    min(shape(p + vec2(r, 0.0)), shape(p - vec2(r, 0.0))),
    min(shape(p + vec2(0.0, r)), shape(p - vec2(0.0, r))));
  float edge = 1.0 - smoothstep(0.35, 0.45, near);
  float lift = height(p) / 255.0 * 40.0;
  float lines = cover(p.y - lift + p.x * ${SLOPE.toFixed(3)}, dark);
  float cross_ = dark > 0.55 ? cover((p.x + p.y) * 0.7, (dark - 0.55) * 1.6) : 0.0;
  float k = max(edge, max(lines, cross_));
  finalColor = vec4(mix(uPaper, uInk, k) * body, body);
}`;

const unit = (hex: string) => Float32Array.from(rgb(hex), (c) => c / 255);

export type EngravedMesh = {
  view: Mesh<MeshGeometry, Shader>;
  /** `zoom`: screen pixels per shape pixel. Keeps lines sharp and evenly thick at any size. */
  update(o: { ink?: string; pitch?: number; zoom?: number }): void;
  destroy(): void;
};

export function createEngravedMesh(
  mask: Uint8Array,
  height: Uint8Array,
  w: number,
  h: number,
  ink: string,
): EngravedMesh {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = height[i] ?? 0;
    data[i * 4 + 1] = mask[i] ?? 0;
    data[i * 4 + 3] = 255;
  }
  const source = new BufferImageSource({
    resource: data,
    width: w,
    height: h,
    alphaMode: 'no-premultiply-alpha',
    scaleMode: 'linear',
  });
  const shader = Shader.from({
    gl: { vertex, fragment },
    resources: {
      uMap: source,
      engraving: {
        uSize: { value: [w, h], type: 'vec2<f32>' },
        uInk: { value: unit(ink), type: 'vec3<f32>' },
        uPaper: { value: unit(PAPER), type: 'vec3<f32>' },
        uPitch: { value: 6, type: 'f32' },
        uZoom: { value: 1, type: 'f32' },
      },
    },
  });
  const geometry = new MeshGeometry({
    positions: new Float32Array([0, 0, w, 0, w, h, 0, h]),
    uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  });
  const view = new Mesh({ geometry, shader, texture: Texture.WHITE });
  return {
    view,
    update(o) {
      const { uniforms } = shader.resources.engraving;
      if (o.ink) uniforms.uInk = unit(o.ink);
      if (o.pitch) uniforms.uPitch = o.pitch;
      if (o.zoom) uniforms.uZoom = o.zoom;
    },
    destroy() {
      view.destroy();
      shader.destroy();
      geometry.destroy();
      source.destroy();
    },
  };
}
