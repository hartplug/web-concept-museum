import * as THREE from 'three';
import { studioEnv, type SceneSetup } from '../../lib/scene';
import { cone, ellipsoid, sdfGeometry, smax, smin, type Sdf } from '../../lib/sdf';
import { lerp, seg, smooth } from '../../lib/math';

/** A calm, faceless-but-human bust. Symmetric, so x is folded. */
export const bust: Sdf = (sx, y, z) => {
  const x = Math.abs(sx);
  let d = ellipsoid(x, y, z, [0, 1.34, -0.03], [0.43, 0.5, 0.5]);
  d = smin(d, ellipsoid(x, y, z, [0, 0.98, 0.12], [0.3, 0.34, 0.33]), 0.2);
  d = smin(d, ellipsoid(x, y, z, [0.2, 1.1, 0.27], [0.13, 0.1, 0.13]), 0.1);              // cheekbone
  d = smin(d, ellipsoid(x, y, z, [0.13, 1.345, 0.4], [0.16, 0.045, 0.08]), 0.07);           // brow
  d = smax(d, -ellipsoid(x, y, z, [0.165, 1.255, 0.53], [0.1, 0.062, 0.11]), 0.08);        // socket
  d = smin(d, ellipsoid(x, y, z, [0.16, 1.25, 0.385], [0.075, 0.05, 0.05]), 0.03);         // lid
  d = smin(d, cone(x, y, z, [0, 1.32, 0.43], [0, 1.09, 0.53], 0.034, 0.05), 0.05);         // nose
  d = smin(d, ellipsoid(x, y, z, [0.045, 1.075, 0.47], [0.04, 0.03, 0.05]), 0.03);
  d = smin(d, ellipsoid(x, y, z, [0, 0.965, 0.425], [0.1, 0.02, 0.045]), 0.025);           // lips
  d = smin(d, ellipsoid(x, y, z, [0, 0.925, 0.42], [0.085, 0.024, 0.045]), 0.02);
  d = smin(d, ellipsoid(x, y, z, [0, 0.79, 0.36], [0.12, 0.09, 0.09]), 0.1);               // chin
  d = smin(d, ellipsoid(x, y, z, [0.42, 1.2, -0.06], [0.035, 0.12, 0.08]), 0.03);          // ear
  let n = cone(x, y, z, [0, 0.85, -0.12], [0, 0.18, -0.14], 0.215, 0.255);
  n = smin(n, cone(x, y, z, [0.2, 0.86, -0.12], [0.045, 0.2, 0.13], 0.05, 0.055), 0.07);    // sternomastoid
  n = smin(n, cone(x, y, z, [0.1, 0.52, -0.2], [0.72, 0.1, -0.16], 0.14, 0.15), 0.18);      // trapezius
  n = smin(n, ellipsoid(x, y, z, [0.93, -0.12, -0.12], [0.27, 0.3, 0.27]), 0.16);
  n = smin(n, ellipsoid(x, y, z, [0, -0.45, -0.1], [0.86, 0.62, 0.36]), 0.18);
  n = smin(n, ellipsoid(x, y, z, [0.36, -0.36, 0.16], [0.36, 0.26, 0.16]), 0.12);           // chest
  n = smin(n, cone(x, y, z, [0.07, 0.12, 0.17], [0.74, 0.13, 0.03], 0.035, 0.04), 0.06);    // collarbone
  n = smin(n, cone(x, y, z, [0.98, -0.2, -0.12], [1.08, -1.1, -0.1], 0.21, 0.17), 0.12);
  return smin(d, n, 0.1);
};

export const chapter = { p: 0 };

export const setupFigure: SceneSetup = ({ renderer, pointer, compact }) => {
  renderer.setClearColor('#000000'); renderer.toneMappingExposure = 1.0;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  const env = studioEnv(renderer, [
    { pos: [-10, 3, 5], size: [2, 14], color: '#ffffff', power: 7 }, { pos: [10, 4, 3], size: [1.4, 14], color: '#b79bff', power: 9 }, { pos: [0, 12, 3], size: [7, 3], color: '#e9e2ff', power: 5 },
    { pos: [5, 0, 12], size: [0.7, 10], color: '#ffffff', power: 3 }, { pos: [-4, -9, 6], size: [10, 1.6], color: '#7c3aed', power: 7 }, { pos: [-3, 2, -12], size: [2, 9], color: '#a78bfa', power: 5 },
  ], '#030207');
  const u = { uT: { value: 0 }, uCharge: { value: 0.6 } };
  const chrome = new THREE.MeshPhysicalMaterial({ color: '#d9dbe2', metalness: 1, roughness: 0.09, envMap: env, clearcoat: 0.6, clearcoatRoughness: 0.05 });
  chrome.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vObj; uniform float uT, uCharge;
      float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float vein(vec3 p, float w){ float n = n3(p) * .65 + n3(p * 2.1 + 4.) * .35; return smoothstep(w, 0., abs(n - .5)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      vec3 q = vObj + .06 * vec3(n3(vObj * 7.), n3(vObj * 7. + 9.), n3(vObj * 7. + 3.));
      float mask = smoothstep(.40, .66, n3(vObj * 1.7 + 11.)) + smoothstep(.75, .1, vObj.y) * .75;
      float main = vein(q * 2.5, .011), fine = vein(q * 5.6 + 5., .010) * .4, halo = vein(q * 2.5, .07) * .13;
      float pulse = .35 + 1.5 * pow(.5 + .5 * sin(vObj.y * 6. - uT * 2.6 + n3(vObj * 3.) * 5.), 4.);
      totalEmissiveRadiance += (mix(vec3(.36,.12,1.), vec3(.86,.7,1.), main) * (main * 5. + fine * 3.) + vec3(.34,.1,.95) * halo * 3.4) * mask * pulse * uCharge;`);
  };
  const figure = new THREE.Mesh(sdfGeometry(bust, [-1.4, -1.0, -0.72], [1.4, 1.95, 0.72], compact ? 110 : 168), chrome);
  scene.add(figure);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(22, 14), new THREE.ShaderMaterial({ uniforms: u, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 v; uniform float uCharge; void main(){ float d=length((v-vec2(.5,.54))*vec2(1.6,1.)); vec3 c=vec3(.030,.010,.082)*pow(smoothstep(.52,.0,d),1.8)*(.5+uCharge*.6); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); back.position.z = -4; scene.add(back);
  const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = Math.sin(i * 12.9) * 4.5; p[i * 3 + 1] = Math.sin(i * 78.2) * 3; p[i * 3 + 2] = Math.sin(i * 37.7) * 2.6; }
  const sparks = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uT; varying float a; void main(){ vec3 q=position; q.y=mod(q.y+uT*.09+3.,6.)-3.; q.x+=sin(uT*.2+q.z*4.)*.15; vec4 m=modelViewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; gl_PointSize=min(7.,18./-m.z); a=.5+.5*sin(uT*1.3+position.x*20.); }', fragmentShader: 'varying float a; void main(){ gl_FragColor=vec4(.68,.5,1.,smoothstep(.5,0.,length(gl_PointCoord-.5))*a*.6); }' })); scene.add(sparks);
  let portrait = false;
  return {
    resize(w, h) { cam.aspect = w / h; portrait = w / h < 0.8; cam.updateProjectionMatrix(); },
    frame(t) {
      const c = chapter.p, push = smooth(seg(c, 0, 0.34)) * 0.45 + smooth(seg(c, 0.34, 0.62)) * 0.25 + smooth(seg(c, 0.62, 0.8)) * 0.3;
      u.uT.value = t; u.uCharge.value = 0.75 + smooth(seg(c, 0.28, 0.36)) * 0.8 + smooth(seg(c, 0.62, 0.7)) * 0.6;
      figure.rotation.y = -0.42 + pointer.x * 0.16 + Math.sin(t * 0.3) * 0.05 + smooth(seg(c, 0.3, 0.45)) * 0.42 + smooth(seg(c, 0.62, 0.78)) * 0.5;
      figure.rotation.x = pointer.y * -0.05 + 0.02; figure.position.x = portrait ? 0.25 : lerp(0.28, 0, smooth(seg(c, 0.28, 0.4)));
      cam.position.set(0, lerp(0.5, 0.78, push), lerp(portrait ? 6.6 : 5.1, 3.5, push)); cam.lookAt(0, lerp(0.52, 0.8, push), 0);
      renderer.toneMappingExposure = lerp(1, 0.62, smooth(seg(c, 0.62, 0.74)));
      renderer.render(scene, cam);
    },
  };
};
