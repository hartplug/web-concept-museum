import{r as n,j as e}from"./env-B80DOvt3.js";/* empty css              */import{$ as v,a3 as m,V as x,a4 as b,N as u}from"./scene-xVfsI2sW.js";import{d as y,f as g}from"./scroll-HqxuvKYs.js";const j=({renderer:r,pointer:s})=>{r.toneMapping=m;const o={t:{value:0},a:{value:1.7},spot:{value:new x(.62,.45,1)}},a=b(`
    varying vec2 vUv; uniform float t, a; uniform vec3 spot; ${u}
    vec2 hash2(vec2 p){ return vec2(hash(p), hash(p + 17.3)); }
    float line(float d, float w){ return smoothstep(w, w * .3, abs(d)); }
    // Distance to rounded pebbles; returns edge distance and an id.
    vec2 pebble(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
      for (int y=-1;y<=1;y++) for (int x=-1;x<=1;x++){ vec2 g = vec2(x,y), o = hash2(i+g)*.75+.12; float d = length(g+o-f); if (d<d1){ d2=d1; d1=d; id=hash(i+g+3.1);} else if (d<d2) d2=d; }
      return vec2(d2-d1, id); }
    // Traces on a grid: runs, 45 degree jogs and pads.
    vec3 circuit(vec2 p){ vec2 i = floor(p), f = fract(p) - .5; float r = hash(i), d = 9., pad = 9.;
      float row = hash(vec2(i.y, 4.));
      if (r < .5) d = abs(f.y); else if (r < .64) { d = f.x < 0. ? abs(f.y) : 9.; pad = length(f); } else if (r < .78) { d = f.x > 0. ? abs(f.y) : 9.; pad = length(f); }
      else if (r < .9) { d = min(abs(f.y), max(abs(f.x), -f.y - .0)); pad = length(f); } else { vec2 b = abs(f) - vec2(.36,.27); d = 9.; pad = max(b.x, b.y) + .12; }
      float trace = smoothstep(.075,.03,d), dotp = smoothstep(.17,.12,pad) * (r < .9 ? 1. : .55);
      float pulse = pow(max(0., sin(p.x * .55 - t * (1.1 + row * 1.6) + row * 40.)), 14.);
      return vec3(max(trace, dotp), pulse, dotp); }
    void main(){
      vec2 p = vec2(vUv.x * a, vUv.y);
      // Folding and two faults shared by every layer.
      float warp = .085 * sin(p.x * 1.9 + .6) + .05 * sin(p.x * 4.3 + 2.) + .06 * (fbm(p * vec2(1.6, .7)) - .5);
      float f1 = p.x - .30 * a - (p.y - .5) * .16, f2 = p.x - .80 * a + (p.y - .5) * .22;
      warp += .055 * step(0., f1) - .075 * step(0., f2);
      float y = (1. - p.y) + warp;                          // depth below the surface
      float crack = min(abs(f1), abs(f2));
      // Uneven layer boundaries.
      float b[10]; b[0]=.02; b[1]=.13; b[2]=.20; b[3]=.335; b[4]=.40; b[5]=.56; b[6]=.62; b[7]=.79; b[8]=.86; b[9]=1.12;
      int L = 0; float lo = -.4, hi = b[0]; for (int i=0;i<9;i++) if (y > b[i]) { L = i+1; lo = b[i]; hi = b[i+1]; }
      float th = hi - lo, v = (y - lo) / th, fl = float(L);
      float edge = min(y - lo, hi - y);
      float grain = fbm(p * 46.), fine = noise(vec2(p.x * 5. + fl * 9., y * 210.)), broad = fbm(vec2(p.x * 2.2 + fl * 4., y * 30.));
      vec3 rock = mix(vec3(.075,.066,.058), vec3(.27,.225,.18), hash(vec2(fl, 2.)));
      vec3 base = rock * (.42 + .5 * fine * broad * 1.6 + .55 * grain);
      vec3 lit = rock * .26 + vec3(.012,.02,.018);
      vec3 lime = vec3(.784,.902,.188), cyan = vec3(.22,.80,.92);
      if (L == 2 || L == 4 || L == 8) {                     // circuitry
        float n = L == 4 ? 4. : (L == 2 ? 5. : 5.); vec2 cp = vec2(p.x / th * n, v * n); vec3 c = circuit(cp + fl * 13.);
        base = mix(vec3(.05,.052,.047) * (.7 + grain * .6), vec3(.36,.27,.17) * (.5 + grain * .55), c.x * .8);
        vec3 col = L == 4 ? cyan : lime; lit = vec3(.012,.026,.022) + col * c.x * (.36 + 1.5 * c.y) + col * c.z * .3;
      } else if (L == 5 || L == 7) {                        // rolled scrolls seen end-on
        float s = th * .98; float cx = p.x / s + hash(vec2(fl,8.)) * 3.; float id = floor(cx); vec2 q = vec2(fract(cx) - .5, v - .5);
        float R = .40 + .075 * hash(vec2(id, fl)); q.y *= 1. + .12 * hash(vec2(id, 3.)); q += .012 * vec2(noise(q * 9. + id), noise(q * 9. - id)); float r = length(q), an = atan(q.y, q.x) / 6.28318;
        float turns = 6.5 + floor(hash(vec2(id, 5.)) * 4.); float sp = r / R * turns + an; float w = fract(sp), arm = floor(sp);
        float ins = smoothstep(R, R - .012, r); float paper = smoothstep(.12,.32,w) * smoothstep(.98,.72,w);
        float shade = .55 + .6 * dot(q / max(r,.01), normalize(vec2(-.4,-.8))) * smoothstep(0.,.3,r);
        base = mix(base * .55, vec3(.42,.34,.235) * (.25 + .85 * paper) * shade * (.72 + .5 * grain), ins);
        float tick = step(.42, hash(vec2(floor((an + arm) * (18. + arm * 9.)), arm + id * 7.)));
        float run = pow(max(0., sin(arm * 1.3 - t * 1.4 + an * 6.28 + id)), 6.);
        vec3 col = mix(cyan, lime, step(.62, hash(vec2(id, 9.)))); lit = mix(lit, col * (paper * .16 + paper * tick * (.42 + run * 1.1)) + vec3(.01,.022,.026), ins);
        lit += col * .16 * smoothstep(.05, 0., abs(r - R));
      } else if (L == 3 || L == 9) {                        // conglomerate
        vec2 pb = pebble(vec2(p.x * 15., y * 21.)); float m = smoothstep(.03,.2,pb.x);
        base = mix(rock * .22, mix(vec3(.15,.135,.12), vec3(.36,.31,.26), pb.y) * (.6 + grain * .7), m);
        float on = step(.72, pb.y); lit = vec3(.016,.024,.022) + mix(cyan, lime, step(.86, pb.y)) * (smoothstep(.12,.02,abs(pb.x - .05)) * .34 + on * m * (.18 + .22 * sin(t * 1.5 + pb.y * 60.)));
      } else {                                              // fine sediment becomes a data barcode
        float bar = step(.55, hash(vec2(floor(p.x * 74.), floor(v * 7.) + fl))) * step(.35, noise(vec2(p.x * 3. - t * .25, floor(v * 7.) * 5.)));
        float gap = smoothstep(.0,.2,fract(v * 7.)) * smoothstep(1.,.72,fract(v * 7.));
        lit = vec3(.012,.02,.02) + mix(cyan, lime, hash(vec2(floor(v * 7.), fl))) * bar * gap * .42;
      }
      base *= .5 + .5 * smoothstep(0., .012, edge); base += vec3(.10,.085,.07) * line(edge, .0022);
      lit += lime * line(edge, .0016) * .55; 
      base *= smoothstep(0., .006, crack) * .75 + .25; lit += cyan * line(crack, .0022) * .9;
      base *= .58 + .55 * smoothstep(1.25, .2, length((vUv - vec2(.6,.55)) * vec2(1.2,1.)));
      base *= mix(.42, 1., smoothstep(.0, .5, vUv.x + (1. - vUv.y) * .35)); // quiet corner for the headline
      vec2 sp = vec2(spot.x * a, spot.y); float d = length(p - sp) + .02 * (noise(p * 7. + t * .3) - .5);
      float m = smoothstep(.36, .15, d) * spot.z; float rim = exp(-pow((d - .27) / .06, 2.)) * spot.z;
      vec3 c = mix(base * .9, lit * 1.5, m) + vec3(.10,.13,.05) * rim * .35 + base * rim * .5;
      c += (hash(vUv * 900. + fract(t)) - .5) * .018;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,o),t={x:.64,y:.46};let i=!1;return{resize(c,l){o.a.value=c/l},frame(c,l){s.active>.05&&(i=!0);const p=i?s.rawX*.5+.5:.64+Math.sin(c*.35)*.16,h=i?s.rawY*.5+.5:.44+Math.sin(c*.52)*.14,d=1-Math.exp(-l*5);t.x+=(p-t.x)*d,t.y+=(h-t.y)*d,o.t.value=c,o.spot.value.set(t.x,t.y,1),r.render(a.scene,a.camera)}}},f=["Platform","Layers","Research","Journal"];function N(){const r=n.useRef(null),[s,o]=n.useState(!1);return y(r),n.useEffect(()=>{const a=t=>{t.key==="Escape"&&s&&(t.preventDefault(),o(!1))};return addEventListener("keydown",a,!0),()=>removeEventListener("keydown",a,!0)},[s]),e.jsxs("div",{className:"strata",ref:r,children:[e.jsxs("header",{className:"st-nav","data-ui":!0,children:[e.jsx("a",{href:"#",className:"wm",children:"strata"}),e.jsx("nav",{children:f.map(a=>e.jsx("a",{href:"#story",children:a},a))}),e.jsx("button",{className:"req",children:"Request access"}),e.jsxs("button",{className:"ham","aria-expanded":s,"aria-controls":"st-drawer","aria-label":s?"Close menu":"Open menu",onClick:()=>o(!s),children:[e.jsx("i",{}),e.jsx("i",{})]})]}),e.jsx("div",{id:"st-drawer",className:`st-drawer ${s?"open":""}`,inert:!s,children:f.map(a=>e.jsx("a",{href:"#story",onClick:()=>o(!1),children:a},a))}),e.jsxs("section",{className:"st-hero",children:[e.jsx(v,{still:"strata",setup:j,maxDpr:1.5}),e.jsxs("div",{"data-ui":!0,children:[e.jsxs("h1",{children:[e.jsx("em",{children:"Every layer"}),"tells a story."]}),e.jsx("p",{children:"Your archive is not a warehouse. It is a cross-section of every decision you have made, waiting for light."}),e.jsx("button",{onClick:()=>g("story"),children:"Start digging"})]}),e.jsx("span",{className:"cue","data-ui":!0,children:"Move the light, or scroll"}),e.jsx("span",{className:"yr","data-ui":!0,children:"2026"})]}),e.jsxs("section",{className:"st-story",id:"story",children:[e.jsxs("h2",{"data-reveal":!0,children:["Pressure makes stone.",e.jsx("br",{}),e.jsx("em",{children:"Attention makes sense of it."})]}),e.jsx("div",{children:[["Surface","Today’s events, still loose. Strata indexes them as they land."],["Sediment","Months of records, compressed until the pattern shows."],["Bedrock","The few facts everything above them rests on."]].map(([a,t])=>e.jsxs("article",{"data-reveal":!0,children:[e.jsx("h3",{children:a}),e.jsx("p",{children:t})]},a))})]})]})}export{N as default};
