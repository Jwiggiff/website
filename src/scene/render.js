// Light, backdrop and the final image. Everything is matte; the baked-looking
// softness comes from a tinted ambient occlusion pass over the finished frame.
import * as THREE from "three";

const WORLD = {
  // Backdrop colours at the corners of the screen. There is no floor or horizon.
  topLeft: "#0d1533", topRight: "#091028", bottomLeft: "#070c20", bottomRight: "#050817",
  pool: "#2c4390", // faint light on the ground, so shadows have something to fall on
  shadow: "#050817",
  occlusion: "#1b2250",
};

const quad = (material) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  return mesh;
};
const vertexShader = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }";
const color = (c) => ({ value: new THREE.Color(c) });

function backdrop() {
  const mesh = quad(new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, vertexShader,
    uniforms: { tl: color(WORLD.topLeft), tr: color(WORLD.topRight), bl: color(WORLD.bottomLeft), br: color(WORLD.bottomRight) },
    fragmentShader: `varying vec2 vUv; uniform vec3 tl, tr, bl, br;
      void main() { gl_FragColor = vec4(mix(mix(bl, br, vUv.x), mix(tl, tr, vUv.x), vUv.y), 1.0); }`,
  }));
  mesh.renderOrder = -10;
  return mesh;
}

function light(scene) {
  const sun = new THREE.DirectionalLight("#fff0dc", 2.3);
  sun.position.set(3.4, 6.4, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3.8, right: 3.8, top: 3.8, bottom: -3.8, near: 1, far: 14 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 7;
  // A cool light from behind picks dark shapes out of the dark
  const rim = new THREE.DirectionalLight("#6f92ff", 1.5);
  rim.position.set(-4, 3.2, -4.5);
  // The monitor's glow, so the face isn't left in the dark
  const glow = new THREE.PointLight("#ffd2b0", 1.5, 2.2, 1.2);
  glow.position.set(0.25, 1.75, -0.35);
  scene.add(sun, rim, glow, new THREE.HemisphereLight("#e6ebff", "#5f74bd", 1.6));
}

export function dress(renderer, scene) {
  light(scene);
  const sky = backdrop();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.ShadowMaterial({ color: WORLD.shadow, opacity: 0.6 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    uniforms: { tint: color(WORLD.pool) },
    fragmentShader: `varying vec2 vUv; uniform vec3 tint;
      void main() { float d = clamp(1.0 - length(vUv - 0.5) * 2.0, 0.0, 1.0); gl_FragColor = vec4(tint, d * d * (3.0 - 2.0 * d) * 0.34); }`,
  }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, -0.004, 0.3);
  pool.renderOrder = -5;
  scene.add(sky, pool, floor);

  const frame = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const shape = new THREE.WebGLRenderTarget(4, 4, { ...near, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  const occlusion = new THREE.WebGLRenderTarget(4, 4, { ...near, depthBuffer: false });
  const normals = new THREE.MeshNormalMaterial();

  const common = {
    tNormal: { value: shape.texture }, tDepth: { value: shape.depthTexture },
    texel: { value: new THREE.Vector2() }, inverse: { value: new THREE.Matrix4() },
  };
  const helpers = `varying vec2 vUv;
    uniform sampler2D tNormal, tDepth; uniform vec2 texel; uniform mat4 inverse;
    vec3 place(vec2 uv) {
      vec4 p = inverse * vec4(vec3(uv, texture2D(tDepth, uv).r) * 2.0 - 1.0, 1.0);
      return p.xyz / p.w;
    }`;
  const gather = quad(new THREE.ShaderMaterial({
    depthTest: false, vertexShader,
    uniforms: { ...common, scale: { value: new THREE.Vector2() } },
    fragmentShader: `${helpers}
      uniform vec2 scale; // projection scale: view units to screen fraction
      const float RADIUS = 0.34;
      void main() {
        gl_FragColor = vec4(1.0);
        if (texture2D(tDepth, vUv).r > 0.9999) return; // nothing there
        vec3 p = place(vUv), n = normalize(texture2D(tNormal, vUv).xyz * 2.0 - 1.0);
        vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
        float turn = fract((cell.x + cell.y * 4.0) * 0.618) * 6.2832, sum = 0.0;
        for (int i = 0; i < 16; i++) {
          float t = (float(i) + 0.5) / 16.0, a = turn + float(i) * 2.39996;
          vec3 v = place(vUv + vec2(cos(a), sin(a)) * t * RADIUS * scale / -p.z) - p;
          float d = dot(v, v);
          sum += max(0.0, dot(n, v) - 0.008) / (d + 0.004) * max(0.0, 1.0 - d / (RADIUS * RADIUS)) * RADIUS * t;
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - sum / 16.0 * 3.2, 0.0, 1.0)), 1.0);
      }`,
  }));
  const finish = quad(new THREE.ShaderMaterial({
    depthTest: false, vertexShader,
    uniforms: { ...common, tFrame: { value: frame.texture }, tOcclusion: { value: occlusion.texture }, tint: color(WORLD.occlusion) },
    fragmentShader: `${helpers}
      uniform sampler2D tFrame, tOcclusion; uniform vec3 tint;
      void main() {
        // Average the 4x4 noise pattern away without smearing over edges
        float z = place(vUv).z, sum = 0.0, weight = 0.0001;
        for (int x = 0; x < 4; x++) for (int y = 0; y < 4; y++) {
          vec2 uv = vUv + (vec2(float(x), float(y)) - 1.5) * texel;
          float w = max(0.001, 1.0 - abs(place(uv).z - z) * 9.0);
          sum += texture2D(tOcclusion, uv).r * w;
          weight += w;
        }
        vec3 c = texture2D(tFrame, vUv).rgb;
        gl_FragColor = vec4(c * mix(tint, vec3(1.0), sum / weight), 1.0);
        #include <colorspace_fragment>
        // Dither, or the dark gradients show bands
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
      }`,
  }));
  const gathering = new THREE.Scene().add(gather), finishing = new THREE.Scene().add(finish);
  const still = new THREE.Camera(), size = new THREE.Vector2();
  // Screens and other flat, self-lit or see-through things don't take part
  const skip = [sky];
  scene.traverse((o) => { if (o.isMesh && o !== floor && o.material.transparent) skip.push(o); });

  return (camera) => {
    renderer.getDrawingBufferSize(size);
    if (frame.width !== size.x || frame.height !== size.y) {
      frame.setSize(size.x, size.y);
      size.multiplyScalar(0.5).ceil();
      shape.setSize(size.x, size.y);
      occlusion.setSize(size.x, size.y);
      common.texel.value.set(1 / size.x, 1 / size.y);
    }
    common.inverse.value.copy(camera.projectionMatrixInverse);
    const e = camera.projectionMatrix.elements;
    gather.material.uniforms.scale.value.set(e[0] / 2, e[5] / 2);

    renderer.setRenderTarget(frame);
    renderer.render(scene, camera);
    const away = skip.filter((o) => o.visible);
    away.forEach((o) => (o.visible = false));
    scene.overrideMaterial = normals;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(shape);
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = true;
    scene.overrideMaterial = null;
    away.forEach((o) => (o.visible = true));
    renderer.setRenderTarget(occlusion);
    renderer.render(gathering, still);
    renderer.setRenderTarget(null);
    renderer.render(finishing, still);
  };
}
