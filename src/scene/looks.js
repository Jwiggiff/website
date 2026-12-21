// Visual styles. Same models, same camera; each look swaps the lighting, the
// materials and, for some, how the finished frame is drawn.
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { SCREEN } from "./desk.js";

export const looks = {
  ink: { bg: "#2f2a78", floor: "#3d379a", ink: "#0d0a26", toon: true },
  pixel: { bg: "#0e0d22", floor: "#2a2658", pixel: 3, ink: "#0b0a1c", toon: true },
  poly: { bg: "#101127", floor: "#3a3868", flat: true, coarseness: 2.7 },
  clay: { bg: "#e8dfea", floor: "#e8dfea", pastel: true },
};

const spot = (color, power, at, to, angle, shadow) => {
  const l = new THREE.SpotLight(color, power, 18, angle, 1, 1.7);
  l.position.set(...at);
  l.target.position.set(...to);
  if (shadow) shadows(l);
  return [l, l.target];
};
const sun = (color, power, at, shadow) => {
  const l = new THREE.DirectionalLight(color, power);
  l.position.set(...at);
  if (shadow) {
    shadows(l);
    Object.assign(l.shadow.camera, { left: -3.6, right: 3.6, top: 3.6, bottom: -3.6 });
  }
  return [l];
};
function shadows(l) {
  l.castShadow = true;
  l.shadow.mapSize.set(2048, 2048);
  l.shadow.camera.near = 2;
  l.shadow.camera.far = 14;
  l.shadow.bias = -0.0003;
  l.shadow.normalBias = 0.03;
  l.shadow.radius = 5;
}

function light(scene, look) {
  const bar = spot("#ffdcae", 7, [-0.1, SCREEN.y + SCREEN.h / 2 + 0.06, SCREEN.z + 0.12], [-0.1, 1, 0.15], 1.15);
  if (look.toon) {
    // One clear light direction so the shading falls into clean bands.
    scene.environmentIntensity = 0;
    scene.add(...sun("#fff1df", 2.5, [3.2, 6, 3.4], true), ...sun("#7f8cff", 0.8, [-4, 2.5, -4]), new THREE.HemisphereLight("#c9ccff", "#6a5ab8", 1.25));
  } else if (look.pastel) {
    scene.environmentIntensity = 0.45;
    scene.add(...sun("#fff3e4", 2.3, [3.4, 6.2, 3.6], true), ...sun("#d9ccff", 0.7, [-5, 3, -2]), new THREE.HemisphereLight("#ffffff", "#e6cfe0", 1.5));
  } else {
    RectAreaLightUniformsLib.init();
    scene.environmentIntensity = 0.16;
    const screen = new THREE.RectAreaLight("#8b90ff", 3.6, SCREEN.w, SCREEN.h);
    screen.position.set(0, SCREEN.y, SCREEN.z + 0.02);
    screen.lookAt(0, SCREEN.y - 0.25, 3);
    scene.add(
      ...spot("#ffe9d6", 190, [2.6, 5.8, 3.0], [0.1, 0.9, 0.1], 0.5, true), ...bar, screen,
      ...sun("#8a6bff", 1.9, [-4, 3, -4]), ...sun("#4f8dff", 1.0, [5, 2, -3]), new THREE.HemisphereLight("#8f97d8", "#2a2036", 0.8));
  }
}

function floor(look) {
  // No room, just a pool of light that dissolves into nothing.
  const material = look.pastel
    ? new THREE.ShadowMaterial({ color: "#6b4f86", opacity: 0.3 })
    : new THREE.MeshStandardMaterial({ color: look.floor, roughness: 0.95, transparent: true, envMapIntensity: 0 });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(5, 96), material);
  if (look.toon) mesh.material = new THREE.MeshToonMaterial({ color: look.floor, gradientMap: ramp(), transparent: true });
  mesh.material.onBeforeCompile = (s) => {
    if (look.pastel) return;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vFloor;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFloor = position.xy;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vFloor;")
      .replace("#include <opaque_fragment>", look.ink && !look.pixel
        ? "diffuseColor.a = 1.0 - smoothstep(2.98, 3.0, length(vFloor));\n#include <opaque_fragment>"
        : "diffuseColor.a = pow(1.0 - smoothstep(0.6, 3.6, length(vFloor)), 1.6);\n#include <opaque_fragment>");
  };
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = 0.3;
  mesh.receiveShadow = true;
  mesh.userData.noEdges = true;
  return mesh;
}

let rampTexture;
function ramp() {
  if (rampTexture) return rampTexture;
  rampTexture = new THREE.DataTexture(new Uint8Array([70, 165, 255]), 3, 1, THREE.RedFormat);
  rampTexture.minFilter = rampTexture.magFilter = THREE.NearestFilter;
  rampTexture.needsUpdate = true;
  return rampTexture;
}

// Rebuild round things with visibly few sides.
function facet(mesh) {
  const g = mesh.geometry, p = g.parameters;
  if (!p || mesh.isInstancedMesh) return;
  const few = (n, k) => Math.max(k, Math.round(n / 4));
  const make = {
    SphereGeometry: () => new THREE.IcosahedronGeometry(p.radius, p.radius > 0.1 || p.radius === 1 ? 2 : 1),
    CylinderGeometry: () => new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, few(p.radialSegments, 7)),
    TorusGeometry: () => new THREE.TorusGeometry(p.radius, p.tube, 5, few(p.tubularSegments, 10)),
    TubeGeometry: () => new THREE.TubeGeometry(p.path, few(p.tubularSegments, 6), p.radius, 5, p.closed),
    LatheGeometry: () => new THREE.LatheGeometry(p.points, 9),
    CapsuleGeometry: () => new THREE.CapsuleGeometry(p.radius, p.height ?? p.length, 2, 8),
  }[g.type];
  // Eyelids are partial spheres; an icosahedron would close over the eye.
  if (make && !(g.type === "SphereGeometry" && p.thetaLength < 3)) mesh.geometry = make();
}

function restyle(scene, look) {
  const done = new Map(), hsl = {};
  scene.traverse((o) => {
    if (!o.isMesh || o.userData.noEdges) return;
    if (look.flat) facet(o);
    const m = o.material;
    if (!m.isMeshStandardMaterial) return;
    if (!done.has(m)) {
      let next = m;
      if (look.toon) {
        next = new THREE.MeshToonMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors, side: m.side, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, gradientMap: ramp(), emissive: m.emissive });
      } else if (look.flat) {
        m.flatShading = true;
        m.roughness = Math.max(m.roughness, 0.7);
      } else if (look.pastel) {
        m.color.getHSL(hsl, THREE.SRGBColorSpace);
        // Lift the darks into soft tones and leave bright things alone.
        if (!m.map) m.color.setHSL(hsl.s < 0.2 ? 0.74 : hsl.h, hsl.s < 0.2 ? 0.16 : hsl.s * 0.85, 0.34 + hsl.l * 0.62, THREE.SRGBColorSpace);
        else if (!m.transparent) m.color.setScalar(1.9);
        m.roughness = 0.85;
        m.metalness = 0;
      }
      done.set(m, next);
    }
    o.material = done.get(m);
    if (look.toon && o.material.transparent) o.userData.noEdges = true;
  });
}

/** Lights and restyles the scene. Returns a function that draws one frame. */
export function dress(renderer, scene, look) {
  scene.background = new THREE.Color(look.bg);
  restyle(scene, look);
  light(scene, look);
  scene.add(floor(look));
  if (!look.ink) return (camera) => renderer.render(scene, camera);

  /* Comic and pixel looks draw the scene twice, colour and then surface
     direction plus depth, and ink a line wherever either one jumps. */
  const filter = look.pixel ? THREE.NearestFilter : THREE.LinearFilter;
  const color = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: look.pixel ? 0 : 4, minFilter: filter, magFilter: filter });
  const shape = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(4, 4) });
  const normals = new THREE.MeshNormalMaterial();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false,
    defines: look.pixel ? { PIXEL: 1 } : {},
    uniforms: {
      tColor: { value: color.texture }, tNormal: { value: shape.texture }, tDepth: { value: shape.depthTexture },
      texel: { value: new THREE.Vector2() }, width: { value: 1 }, near: { value: 0.1 }, far: { value: 60 }, ink: { value: new THREE.Color(look.ink) }, bg: { value: scene.background },
    },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D tColor, tNormal, tDepth;
      uniform vec2 texel; uniform float width, near, far; uniform vec3 ink, bg;
      float depth(vec2 uv) { float z = texture2D(tDepth, uv).r; return near * far / (far - z * (far - near)); }
      vec3 normal(vec2 uv) { return texture2D(tNormal, uv).xyz * 2.0 - 1.0; }
      float edge(vec2 uv, float w) {
        vec2 dx = vec2(texel.x * w, 0.0), dy = vec2(0.0, texel.y * w);
        float c = depth(uv);
        // Second difference, so a surface tilting away isn't mistaken for a step
        float d = max(abs(depth(uv + dx) + depth(uv - dx) - 2.0 * c), abs(depth(uv + dy) + depth(uv - dy) - 2.0 * c));
        float n = max(distance(normal(uv + dx), normal(uv - dx)), distance(normal(uv + dy), normal(uv - dy)));
        return max(smoothstep(0.012, 0.022, d / c), smoothstep(0.75, 1.15, n) * 0.85);
      }
      float bayer(vec2 p) {
        p = mod(floor(p), 4.0);
        float b = mod(floor(p.x / 2.0) + floor(p.y / 2.0) * 2.0, 4.0);
        return (mod(p.x * 2.0 + p.y * 3.0, 4.0) * 4.0 + b) / 16.0;
      }
      void main() {
        #ifdef PIXEL
          vec2 uv = (floor(vUv / texel) + 0.5) * texel;
          float speckle = distance(texture2D(tColor, uv).rgb, bg) > 0.004 ? bayer(vUv / texel) + 0.001 : 0.5;
          vec3 c = pow(clamp(texture2D(tColor, uv).rgb, 0.0, 1.0), vec3(1.0 / 2.2));
          c = mix(c, c * 0.42, edge(uv, 1.0));
          float levels = 9.0;
          if (speckle != 0.5) c = floor(c * levels + 0.25 + speckle * 0.5) / levels;
          gl_FragColor = vec4(pow(c, vec3(2.2)), 1.0);
        #else
          gl_FragColor = vec4(mix(texture2D(tColor, vUv).rgb, ink, edge(vUv, width)), 1.0);
        #endif
        #include <colorspace_fragment>
      }`,
  }));
  quad.frustumCulled = false;
  const stage = new THREE.Scene().add(quad), still = new THREE.Camera(), size = new THREE.Vector2();
  const skip = [];
  scene.traverse((o) => { if (o.userData.noEdges) skip.push(o); });

  return (camera, ratio) => {
    renderer.getDrawingBufferSize(size);
    if (look.pixel) size.divideScalar(Math.max(1, Math.round(look.pixel * ratio))).ceil();
    if (size.x !== color.width || size.y !== color.height) {
      color.setSize(size.x, size.y);
      shape.setSize(size.x, size.y);
      quad.material.uniforms.texel.value.set(1 / size.x, 1 / size.y);
    }
    // Lines stay the same weight on every screen density
    quad.material.uniforms.width.value = Math.max(0.75, ratio * 0.8);
    renderer.setRenderTarget(color);
    renderer.render(scene, camera);
    skip.forEach((o) => (o.visible = false));
    scene.overrideMaterial = normals;
    const auto = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(shape);
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = auto;
    scene.overrideMaterial = null;
    skip.forEach((o) => (o.visible = true));
    renderer.setRenderTarget(null);
    renderer.render(stage, still);
  };
}
