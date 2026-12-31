import{r as R,j as e}from"./env-B80DOvt3.js";/* empty css            *//* empty css                   *//* empty css              */import{$ as J,s as X,P as Z,ab as ee,a2 as E,ac as te,V as g,S as L,D as ae,M as D,L as se,n as oe,o as ne,p as re,f as ie,Q as le,Y as ce,a as de,w as ue}from"./scene-xVfsI2sW.js";import{d as me,f as O,k as q,i as H,l as p,a as ve}from"./scroll-HqxuvKYs.js";const T=[[0,-2.5,2.7,11.5,.4,3.1,.4],[.18,0,6.6,10,0,-.6,0],[.36,6,3,9,0,.8,0],[.54,-6.5,2.5,9.5,0,2.3,0],[.72,1.5,1.55,6.5,-.5,1.5,0],[1,0,10.5,.4,-.4,-1,0]],h={burst:0},pe=({renderer:f,pointer:s,compact:n})=>{const r=n?24e3:6e4,P=new X,i=new Z(42,1,.1,80);f.setClearColor("#050507");const C=5,Y=.036,A=[],S=[],k=[];for(let t=0;t<=C;t++){const o=t/C,c=Y*.5*(1-o*.82);if(A.push(-c,o,0,c,o,0),k.push(0,o,1,o),t<C){const a=t*2;S.push(a,a+1,a+2,a+1,a+3,a+2)}}const d=new ee;d.setAttribute("position",new E(A,3)),d.setAttribute("uv",new E(k,2)),d.setIndex(S);const u=ve(15),w=Math.ceil(Math.sqrt(r)),b=25,x=new Float32Array(r*4);for(let t=0;t<r;t++)x[t*4]=(t%w+u()*1.6)/w*b-b/2,x[t*4+1]=(Math.floor(t/w)+u()*1.6)/w*b-b/2,x[t*4+2]=u()*Math.PI*2,x[t*4+3]=u();d.setAttribute("aBlade",new te(x,4)),d.instanceCount=r;const l={uTime:{value:0},uWindAmp:{value:.22},uMouse:{value:new g(99,0,99)},uMouseOn:{value:0},uCam:{value:new g}},z=new L({uniforms:l,side:ae,vertexShader:`
      attribute vec4 aBlade; uniform float uTime, uWindAmp, uMouseOn; uniform vec3 uMouse, uCam;
      varying float vT, vVar, vClump, vFog, vSide, vGlow;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec2 root = aBlade.xy; float r = aBlade.w;
        float clump = n(root * .3 + 7.) * .75 + n(root * 1.1) * .25;
        float height = 1.55 * (.45 + clump * .75) + (r - .5) * .5;
        float edge = 1. - smoothstep(8.5, 12.4, length(root));
        height *= mix(.25, 1., edge);
        float t = position.y, t2 = t * t;
        vec3 p = vec3(position.x * (1.2 + r * .5), 0., 0.);
        float a = aBlade.z; mat2 R = mat2(cos(a), -sin(a), sin(a), cos(a));
        p.xz = R * p.xz;
        // Layered wind: a slow front, a mid roll and a fine flutter.
        float front = n(root * .16 - vec2(uTime * .55, uTime * .2));
        vec2 w = vec2(sin(root.x * .35 + uTime * 1.25) + (front - .4) * 3.4, cos(root.y * .3 + uTime * .9) * .6 + (front - .5) * 1.4) * uWindAmp;
        w += vec2(sin(uTime * 3.1 + r * 20.), cos(uTime * 2.7 + r * 14.)) * .03;
        vec2 lean = vec2(cos(a), sin(a)) * (.18 + r * .32);
        vec2 toM = root - uMouse.xz; float dm = length(toM);
        float push = 1. - smoothstep(0., 3.2, dm); push *= push * uMouseOn;
        vec2 toC = root - uCam.xz; float dc = length(toC);
        float cam = 1. - smoothstep(0., 2.6, dc); cam *= cam * smoothstep(4., 1.5, uCam.y);
        vec2 bend = lean + w + normalize(toM + 1e-4) * push * 1.5 + normalize(toC + 1e-4) * cam * 1.8;
        float len = length(bend); bend *= min(1., 1.15 / max(len, 1e-3));
        p.xz += bend * t2 * height;
        p.y = t * height * (1. - .32 * min(1.3, dot(bend, bend)) * t);
        p.xz += root;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vT = t; vVar = r; vClump = clump; vSide = uv.x; vGlow = clamp(front * 1.7 - .55, 0., 1.);
        vFog = max(smoothstep(7., 12.6, length(root)), smoothstep(11., 23., -mv.z));
        gl_Position = projectionMatrix * mv;
      }`,fragmentShader:`
      varying float vT, vVar, vClump, vFog, vSide, vGlow;
      vec3 s(vec3 c){ return pow(c, vec3(2.2)); }
      void main(){
        vec3 base = s(vec3(.039,.078,.031)), mid = s(vec3(.102,.176,.063)), tip = s(vec3(.788,.643,.353)), green = s(vec3(.247,.353,.094)), warm = s(vec3(.878,.761,.502));
        vec3 top = mix(green, tip, smoothstep(.38, .95, vVar * .5 + vClump * .6));
        top = mix(top, warm, step(.93, vVar));
        vec3 c = mix(base * .35, mid, smoothstep(0., .5, vT));
        c = mix(c, top, smoothstep(.35, 1., vT));
        c *= .30 + 1.05 * vGlow * vT + .28 * vT;
        c *= .82 + .36 * abs(vSide - .5) * 2.;
        c = mix(c, s(vec3(.0196,.0196,.0275)), vFog);
        gl_FragColor = vec4(c * 1.05, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`}),B=new D(d,z);B.frustumCulled=!1;const N=new D(new se(14,48),new oe({color:"#040504"}));N.rotation.x=-Math.PI/2;const F=260,y=new Float32Array(F*3);for(let t=0;t<F;t++)y[t*3]=(u()-.5)*18,y[t*3+1]=u()*5,y[t*3+2]=(u()-.5)*16;const $=new ne(new re().setAttribute("position",new ie(y,3)),new L({uniforms:l,transparent:!0,depthWrite:!1,blending:le,vertexShader:`uniform float uTime; varying float a; void main(){ vec3 p = position; p.y = mod(p.y + uTime * .12, 5.); p.x += sin(uTime * .3 + position.z * 3.) * .6;
      vec4 mv = modelViewMatrix * vec4(p,1.); gl_Position = projectionMatrix * mv; gl_PointSize = min(9., 34. / -mv.z); a = smoothstep(0.,1.,p.y) * smoothstep(5.,3.,p.y) * (.4 + .6 * sin(uTime + position.x * 9.)); }`,fragmentShader:"varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., .78, .42, smoothstep(.5, 0., d) * a * .5); }"}));P.add(N,B,$);const G=new ce,K=new de(new g(0,1,0),-.6),V=new g,Q=new ue,U=new g;let j=q(),M=0,I=0;return{resize(t,o){i.aspect=t/o,i.fov=t<768?54:42,i.updateProjectionMatrix(),I=t<768?.6:0},frame(t,o){j+=(q()-j)*(1-Math.exp(-o*4));let c=0;for(;c<T.length-2&&j>T[c+1][0];)c++;const a=T[c],m=T[c+1],v=H(Math.min(1,Math.max(0,(j-a[0])/(m[0]-a[0]))));i.position.set(p(a[1],m[1],v)+s.x*.35,p(a[2],m[2],v)+s.y*.12,p(a[3],m[3],v)+I),i.lookAt(U.set(p(a[4],m[4],v),p(a[5],m[5],v),p(a[6],m[6],v))),i.updateMatrixWorld();let W=1;if(l.uWindAmp.value=.22,h.burst>0){h.burst=Math.max(0,h.burst-o*.9);const _=H(Math.min(1,h.burst/4));W+=_*2.4,l.uWindAmp.value+=_*.45}M=t===6&&M===0?6:M+o*W*(t===6?0:1),l.uTime.value=M,l.uCam.value.copy(i.position),G.setFromCamera(Q.set(s.x,s.y),i),G.ray.intersectPlane(K,V)&&l.uMouse.value.copy(V),l.uMouseOn.value=s.active,f.render(P,i)},dispose(){d.dispose(),z.dispose()}}},he=[["Real-time","Every blade is placed, bent and lit on the GPU, sixty times a second. Nothing here is a recording."],["Atmospheric","Fog, falloff and a slow wind front give the page weather. It changes while you read."],["Yours","Height, density, colour and wind are a handful of numbers. Tune them and the field becomes your brand."]];function je(){const f=R.useRef(null);return me(f,{threshold:.1,margin:"0px 0px -12% 0px"}),R.useEffect(()=>{const s=n=>{n.code!=="Space"||n.target.closest?.("button, a, input")||(n.preventDefault(),h.burst=4)};return addEventListener("keydown",s),()=>removeEventListener("keydown",s)},[]),e.jsxs("div",{className:"grass",ref:f,children:[e.jsx("div",{className:"grass-canvas",children:e.jsx(J,{still:"grass",setup:pe,maxDpr:1.75})}),e.jsx("div",{className:"grass-vignette"}),e.jsxs("div",{className:"grass-content","data-ui":!0,children:[e.jsxs("section",{className:"grass-hero",id:"top",children:[e.jsx("span",{className:"pill","data-reveal":!0,children:"Generative Landings"}),e.jsx("h1",{"data-reveal":!0,"data-d":"1",children:"The web, alive."}),e.jsx("p",{"data-reveal":!0,"data-d":"2",children:"A field of sixty thousand blades that answers to wind, scroll and your hand."}),e.jsx("button",{className:"go","data-reveal":!0,"data-d":"3",onClick:()=>O("manifesto"),children:"Begin"}),e.jsxs("button",{className:"gust",onClick:()=>h.burst=4,children:["Press ",e.jsx("kbd",{children:"Space"})," for wind"]})]}),e.jsx("section",{className:"grass-manifesto",id:"manifesto",children:e.jsx("p",{"data-reveal":!0,children:"Pages don’t have to feel like pages. They can feel like landscapes — atmospheric, alive, breathing in time with the cursor."})}),e.jsx("section",{className:"grass-pillars",children:he.map(([s,n],r)=>e.jsxs("article",{"data-reveal":!0,"data-d":r+1,children:[e.jsxs("i",{children:["0",r+1]}),e.jsx("h2",{children:s}),e.jsx("p",{children:n})]},s))}),e.jsx("section",{className:"grass-stats",children:[["60K","Blades simulated"],["60","FPS target"],["6","Camera keyframes"],["0ms","Pre-render delay"]].map(([s,n],r)=>e.jsxs("div",{"data-reveal":!0,"data-d":r+1,children:[e.jsx("b",{children:s}),e.jsx("span",{children:n})]},n))}),e.jsxs("section",{className:"grass-quote",children:[e.jsx("blockquote",{"data-reveal":!0,children:"“The best interface I ever used was a meadow.”"}),e.jsx("cite",{"data-reveal":!0,"data-d":"1",children:"Studio notebook"})]}),e.jsxs("section",{className:"grass-cta",children:[e.jsx("h2",{"data-reveal":!0,children:"Plant your own field."}),e.jsx("p",{"data-reveal":!0,"data-d":"1",children:"Start with one blade. The rest is wind."}),e.jsx("button",{className:"go","data-reveal":!0,"data-d":"2",onClick:()=>O("top"),children:"Begin"})]})]})]})}export{je as default};
