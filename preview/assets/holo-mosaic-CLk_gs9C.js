import{T as e,it as t,rt as n}from"./index-C9yzjsrg.js";var r=t(n()),i=e(),a=6,o=2400,s=52,c=1.15,l=2.4,u=4,d={none:0,dither:1,ascii:2},f={full:[400,700,0],warm:[565,700,0],cool:[405,565,0],pearl:[420,690,.55]},p=`#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`,m=`#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uPixel;
uniform float uTime;
uniform float uClock;
uniform float uTile;
uniform vec2 uRot;
uniform float uGap;
uniform float uRound;
uniform float uBevel;
uniform float uScatter;
uniform float uTilt;
uniform float uSwirl;
uniform float uRipple;
uniform float uBands;
uniform float uSoft;
uniform float uIntensity;
uniform float uSaturation;
uniform vec3 uSpectrum;
uniform float uGlitter;
uniform float uSheen;
uniform float uGrain;
uniform vec3 uColor;
uniform vec3 uMetal;
uniform vec2 uLight;
uniform vec4 uHover;
uniform vec4 uWaves[${a}];
uniform vec4 uIntro;
uniform float uFade;
uniform float uOpacity;
uniform float uLightMode;
uniform float uSeed;
uniform float uFrame;
uniform float uFilter;
uniform float uFilterSize;
out vec4 outColor;

float h21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float h31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float vn3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}

vec3 bump3y(vec3 x, vec3 yo) {
  return clamp(1.0 - x * x - yo, 0.0, 1.0);
}

vec3 spectral(float w) {
  float x = clamp((w - 400.0) / 300.0, 0.0, 1.0);
  vec3 c1 = vec3(3.54585104, 2.93225262, 2.41593945);
  vec3 x1 = vec3(0.69549072, 0.49228336, 0.27699880);
  vec3 y1 = vec3(0.02312639, 0.15225084, 0.52607955);
  vec3 c2 = vec3(3.90307140, 3.21182957, 3.96587128);
  vec3 x2 = vec3(0.11748627, 0.86755042, 0.66077860);
  vec3 y2 = vec3(0.84897130, 0.88445281, 0.73949448);
  return bump3y(c1 * (x - x1), y1) + bump3y(c2 * (x - x2), y2);
}

vec3 band(float lam) {
  float window = smoothstep(380.0, 425.0, lam) * (1.0 - smoothstep(680.0, 780.0, lam));
  if (window <= 0.0) return vec3(0.0);
  return spectral(mix(uSpectrum.x, uSpectrum.y, clamp((lam - 380.0) / 400.0, 0.0, 1.0))) * window;
}

float boxDist(vec2 p, float b, float r, out vec2 grad) {
  vec2 q = abs(p) - b + r;
  vec2 m = max(q, 0.0);
  float outside = length(m);
  vec2 sg = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  grad = outside > 0.0 ? sg * m / outside : sg * (q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0));
  return outside + min(max(q.x, q.y), 0.0) - r;
}

vec4 shade(vec2 frag, float solid) {
  vec2 c = frag - 0.5 * uRes;
  vec2 s = c / uRes.y;
  vec2 g = vec2(uRot.x * c.x + uRot.y * c.y, uRot.x * c.y - uRot.y * c.x) / uTile;
  vec2 id = floor(g);
  vec2 f = g - id - 0.5;
  vec2 gc = (id + 0.5) * uTile;
  vec2 cell = vec2(uRot.x * gc.x - uRot.y * gc.y, uRot.y * gc.x + uRot.x * gc.y) / uRes.y;
  vec2 seed = vec2(uSeed * 17.13, uSeed * 31.71);
  float h1 = h21(id + seed);
  float h2 = h21(id + seed + 19.7);
  float h3 = h21(id + seed + 41.3);

  float flip = 0.0;
  float presence = 1.0;
  if (uIntro.w > 0.0) {
    float k = clamp((uIntro.z - length(cell - uIntro.xy) * 0.85 - h1 * 0.22) / 0.75, 0.0, 1.0);
    float e = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    flip = (1.0 - e) * 1.5707963;
    presence = e;
  }
  for (int i = 0; i < ${a}; i++) {
    vec4 w = uWaves[i];
    if (w.w <= 0.0) continue;
    float k = clamp(((uClock - w.z) * 0.95 - length(cell - w.xy)) / 0.2, 0.0, 1.0);
    flip += k * k * (3.0 - 2.0 * k) * 3.1415927;
  }

  float ca = cos(flip);
  float sa = sin(flip);
  float squash = max(abs(ca), 0.02);
  float half_ = 0.5 - 0.5 * uGap;
  vec2 grad;
  float d = boxDist(vec2(f.x / squash, f.y), half_, uRound * half_, grad);
  float aa = 1.2 / uTile;
  float aaD = mix(aa, aa / squash, abs(grad.x));
  float cover = mix((1.0 - smoothstep(-aaD, aaD, d)) * smoothstep(0.02, 0.08, abs(ca)), 1.0, solid);
  float alpha = cover * uOpacity;
  if (uFade > 0.0) {
    vec2 uv = frag / uRes;
    vec2 m = clamp(min(uv, 1.0 - uv) / max(uFade * 0.5, 1e-4), 0.0, 1.0);
    m = m * m * m * (m * (m * 6.0 - 15.0) + 10.0);
    alpha *= m.x * m.y;
  }
  if (alpha <= 0.002) return vec4(0.0);

  float edge = smoothstep(-0.02 - 0.07 * uBevel, 0.0, d) * uBevel;
  float inner = smoothstep(0.0, -0.09, d);
  vec3 n = normalize(vec3((vec2(h2, h3) - 0.5) * (0.5 * uTilt) + grad * edge * 0.55, 1.0));
  n = vec3(n.x * ca + n.z * sa, n.y, abs(n.z * ca - n.x * sa));
  vec3 N = vec3(uRot.x * n.x - uRot.y * n.y, uRot.y * n.x + uRot.x * n.y, n.z);
  vec2 hv = cell - uHover.xy;
  float hw = exp(-dot(hv, hv) / (uHover.z * uHover.z)) * uHover.w;
  N = normalize(N + vec3(-hv / uHover.z * hw * 1.3, 0.0));
  float turn = abs(sin(flip));

  float t = uTime;
  float flow = vn3(vec3(s * (1.4 * uSwirl) + seed * 0.013, t * 0.05));
  vec2 rc = vec2(0.15 + 0.22 * sin(t * 0.07), -0.05 + 0.16 * cos(t * 0.053));
  float rip = sin(length(s - rc) * 26.0 - t * 1.2) * 0.5 + 0.5;
  float phi = 6.2831853 * mix(flow, h1, uScatter) + uRipple * 0.9 * rip;
  vec3 T = vec3(cos(phi), sin(phi), 0.0);
  T = normalize(T - dot(T, N) * N);
  vec3 V = normalize(vec3(-s, ${c.toFixed(1)}));
  vec3 L = normalize(vec3(uLight, 1.0));
  float D = 1450.0 * uBands;
  vec3 sh = vec3(0.0);
  for (int k = 0; k < 3; k++) {
    float a = float(k) * 2.39996 + 0.7;
    vec3 Lk = normalize(vec3(uLight + vec2(cos(a), sin(a)) * sqrt((float(k) + 0.5) / 3.0) * uSoft, 1.0));
    float x = abs(dot(Lk + V, T)) * D;
    sh += band(x) + 0.6 * band(x * 0.5);
  }
  sh *= presence * (0.62 + 0.38 * inner) / 3.0;
  float lum = dot(sh, vec3(0.2126, 0.7152, 0.0722));
  sh = mix(vec3(lum), sh, uSaturation);
  sh = mix(sh, vec3(lum * 1.15 + 0.08 * presence), uSpectrum.z * 0.6);

  vec3 H = normalize(L + V);
  float ndh = max(dot(N, H), 0.0);
  float wide = pow(ndh, 34.0);
  float tight = pow(ndh, 700.0);
  vec2 spot = uLight * ${c.toFixed(1)};
  float pool = pow(max(1.0 - length(s - spot) * 2.1, 0.0), 2.5) * uSheen;

  float spark = 0.0;
  vec3 sparkColor = vec3(1.0);
  if (uGlitter > 0.0) {
    vec2 gq = frag / (uPixel * 6.0);
    vec2 gid = floor(gq) + seed;
    float gh = h21(gid + 3.7);
    if (gh < 0.05 + 0.25 * uGlitter) {
      vec2 off = vec2(h21(gid + 1.3), h21(gid + 5.9)) - 0.5;
      float r = length(fract(gq) - 0.5 - off * 0.45);
      vec3 gn = normalize(vec3((vec2(h21(gid + 9.1), h21(gid + 2.2)) - 0.5) * 0.7 + N.xy, 1.0));
      float twinkle = 0.55 + 0.45 * sin(t * (2.0 + 5.0 * gh) + gh * 70.0);
      spark = smoothstep(0.991, 0.9995, dot(gn, H)) * (1.0 - smoothstep(0.07, 0.24, r)) * twinkle * presence * uGlitter;
      sparkColor = spectral(420.0 + 260.0 * h21(gid + 7.7));
    }
  }

  float grainNoise = h31(vec3(floor(frag / uPixel), uFrame)) - 0.5;
  vec3 col;
  if (uLightMode > 0.5) {
    float ink = max(max(sh.r, sh.g), sh.b) * uIntensity;
    float top = max(max(sh.r, sh.g), sh.b);
    vec3 hue = sh / max(top, 1e-3);
    float chroma = (top - min(min(sh.r, sh.g), sh.b)) / max(top, 1e-3);
    hue = clamp(mix(vec3(dot(hue, vec3(0.2126, 0.7152, 0.0722))), hue, 1.35) * 0.92, 0.0, 1.0);
    hue = mix(uMetal * 0.85, hue, smoothstep(0.08, 0.45, chroma));
    float density = 0.86 * smoothstep(0.0, 0.85, ink);
    vec3 paper = uColor * (1.0 - 0.035 * (1.0 - wide) - 0.05 * edge) + uMetal * (0.08 * tight);
    col = mix(paper, hue * mix(vec3(1.0), uColor, 0.15), density);
    col = mix(col, sparkColor * 0.9, min(spark * 1.4, 0.9));
    col -= abs(grainNoise) * uGrain * 0.35 * clamp(density * 1.6 + spark, 0.0, 1.0);
    col = mix(col, uColor, 0.12 * (1.0 - wide) * (1.0 - density) * pool);
  } else {
    vec3 base = uColor + vec3(0.018, 0.018, 0.024);
    col = base + uMetal * (0.025 + 0.07 * wide + 1.1 * tight + 0.2 * pool + 0.55 * turn * turn) * (0.75 + 0.25 * inner);
    col += sh * (1.65 * uIntensity);
    col += mix(sparkColor, vec3(1.0), 0.45) * spark * 2.4;
    col = col * (1.0 + col / 5.0) / (1.0 + col * 0.55);
    col += grainNoise * uGrain * 0.24;
  }
  col = clamp(col, 0.0, 1.0);
  return vec4(col * alpha, alpha);
}

float bayer(vec2 p) {
  int i = int(mod(p.x, 4.0)) + int(mod(p.y, 4.0)) * 4;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[i]) + 0.5) / 16.0;
}

float glyph(float level, vec2 uv) {
  int codes[8] = int[8](0, 4194304, 131200, 14336, 459200, 145536, 703136, 11512810);
  vec2 g = floor(uv * 7.0) - 1.0;
  if (g.x < 0.0 || g.y < 0.0 || g.x > 4.0 || g.y > 4.0) return 0.0;
  int code = codes[int(clamp(level * 8.0, 0.0, 7.0))];
  return float((code >> (int(g.x) + 5 * int(4.0 - g.y))) & 1);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  if (uFilter > 1.5) {
    float size = max(4.0, floor(uPixel * 10.0 * uFilterSize + 0.5));
    vec2 cellId = floor(frag / size);
    vec4 sampled = shade((cellId + 0.5) * size, 1.0);
    if (sampled.a <= 0.002) {
      outColor = vec4(0.0);
      return;
    }
    vec3 col = sampled.rgb / sampled.a;
    float ink = pow(clamp(length(col - uColor) * 1.25, 0.0, 1.0), 0.85);
    float on = glyph(ink, (frag - cellId * size) / size);
    float top = max(max(col.r, col.g), col.b);
    vec3 tone = uLightMode > 0.5 ? col * 0.82 : mix(col, col / max(top, 0.25), 0.4);
    float alpha = on * sampled.a;
    outColor = vec4(clamp(tone, 0.0, 1.0) * alpha, alpha);
  } else if (uFilter > 0.5) {
    float size = max(1.0, floor(uPixel * 2.0 * uFilterSize + 0.5));
    vec2 cellId = floor(frag / size);
    vec4 sampled = shade((cellId + 0.5) * size, 0.0);
    float threshold = bayer(cellId);
    float alpha = sampled.a >= 0.999 ? 1.0 : step(threshold, sampled.a);
    if (alpha <= 0.0) {
      outColor = vec4(0.0);
      return;
    }
    vec3 col = sampled.rgb / max(sampled.a, 1e-3);
    vec3 levels = clamp(uColor + floor((col - uColor) * 4.0 + threshold) / 4.0, 0.0, 1.0);
    outColor = vec4(levels * alpha, alpha);
  } else {
    outColor = shade(frag, 0.0);
  }
}`,h=`uRes.uPixel.uTime.uClock.uTile.uRot.uGap.uRound.uBevel.uScatter.uTilt.uSwirl.uRipple.uBands.uSoft.uIntensity.uSaturation.uSpectrum.uGlitter.uSheen.uGrain.uColor.uMetal.uLight.uHover.uWaves.uIntro.uFade.uOpacity.uLightMode.uSeed.uFrame.uFilter.uFilterSize`.split(`.`),g=(e,t,n)=>Math.min(n,Math.max(t,e)),_=(e,t)=>{let n=Number(e);return Number.isFinite(n)?n:t},v=(e,t,n)=>{let r=e.createShader(t);return r?(e.shaderSource(r,n),e.compileShader(r),r):null},ee=e=>{let t=v(e,e.VERTEX_SHADER,p),n=v(e,e.FRAGMENT_SHADER,m),r=t&&n?e.createProgram():null;return!t||!n||!r?(t&&e.deleteShader(t),n&&e.deleteShader(n),null):(e.attachShader(r,t),e.attachShader(r,n),e.linkProgram(r),{program:r,vertex:t,fragment:n})},y=(e,t)=>{let{program:n,vertex:r,fragment:i}=t,a=e.getProgramParameter(n,e.LINK_STATUS);if(!a&&!e.isContextLost()){let t=[r,i].filter(t=>!e.getShaderParameter(t,e.COMPILE_STATUS));t.length?t.forEach(t=>console.error(e.getShaderInfoLog(t))):console.error(e.getProgramInfoLog(n))}if(e.deleteShader(r),e.deleteShader(i),!a)return e.deleteProgram(n),null;let o={};for(let t of h)o[t]=e.getUniformLocation(n,t);return{program:n,uniforms:o}},b=({color:e=`#120f17`,metalColor:t=`#e8ebf1`,spectrum:n=`full`,tileSize:p=1,gap:m=.08,roundness:h=.15,bevel:v=.35,rotation:b=0,scatter:x=.3,tilt:S=.35,swirl:C=1,ripple:w=.6,bands:T=1.3,softness:E=.5,intensity:D=1.25,saturation:O=.1,glitter:k=.85,sheen:A=.8,grain:j=.08,speed:M=.5,variation:N=0,filter:P=`none`,filterSize:F=1,fade:I=0,opacity:L=1,intro:R=!0,mouseInteraction:z=!0,mouseStrength:B=1,mouseRadius:V=.25,flipOnClick:H=!0,lightMode:U=!1,paused:W=!1,dpr:G,className:K=``,...q})=>{let J=(0,r.useRef)(null),Y=(0,r.useRef)(null),X=(0,r.useRef)(null),Z=(0,r.useRef)(0),[te,ne]=(0,r.useState)(0),Q={color:String(e),metalColor:String(t),spectrum:f[n]||f.full,tileSize:g(_(p,1),.2,6),gap:g(_(m,0),0,.6),roundness:g(_(h,0),0,1),bevel:g(_(v,0),0,1),rotation:_(b,0)*Math.PI/180,scatter:g(_(x,0),0,1),tilt:g(_(S,0),0,2),swirl:g(_(C,0),0,5),ripple:g(_(w,0),0,3),bands:g(_(T,1),.3,3),softness:g(_(E,0),0,1),intensity:Math.max(0,_(D,0)),saturation:g(_(O,0),0,1.5),glitter:g(_(k,0),0,1),sheen:g(_(A,0),0,2),grain:g(_(j,0),0,1),speed:Math.max(0,_(M,0)),variation:_(N,0),filter:d[P]??0,filterSize:g(_(F,1),.5,4),fade:g(_(I,0),0,1),opacity:g(_(L,1),0,1),intro:R,mouseInteraction:z,mouseStrength:g(_(B,0),0,3),mouseRadius:g(_(V,.25),.05,1),flipOnClick:H,lightMode:U,paused:W,dpr:G},$=(0,r.useRef)(Q);return(0,r.useEffect)(()=>{$.current=Q}),(0,r.useEffect)(()=>{X.current?.()}),(0,r.useEffect)(()=>{let e=J.current,t=Y.current;if(!e||!t)return;cancelAnimationFrame(Z.current),Z.current=0;let n=t.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1,powerPreference:`default`});if(!n)return;let r=n.getExtension(`KHR_parallel_shader_compile`),i=ee(n);if(!i)return;let d=null;if(!r&&(d=y(n,i),i=null,!d))return;let f=n.createVertexArray(),p=document.createElement(`canvas`);p.width=1,p.height=1;let m=p.getContext(`2d`,{willReadFrequently:!0}),h=window.matchMedia?.(`(prefers-reduced-motion: reduce)`).matches??!1,g=new Float32Array(24),_={time:17+$.current.variation%97*3.1,clock:0,frame:0,intro:$.current.intro&&!h&&!$.current.paused?0:l,started:!1,width:1,height:1,ratio:1,colorKey:``,color:[.07,.06,.09],metal:[.78,.8,.85],pointer:{x:0,y:0,inside:!1},light:{x:0,y:0,vx:0,vy:0,placed:!1},hover:{x:0,y:0,vx:0,vy:0,presence:0,placed:!1},follow:0,waves:[]},v=0,b=0,x=!0,S=!0,C=!1,w=(e,t)=>{if(!m||!e)return t;let n=/^[0-9a-f]{3,8}$/i.test(e)?`#${e}`:e;m.clearRect(0,0,1,1),m.fillStyle=`#000000`,m.fillStyle=n,m.fillRect(0,0,1,1);let[r,i,a]=m.getImageData(0,0,1,1).data;return[r/255,i/255,a/255]},T=e=>{let t=`${e.color}|${e.metalColor}`;t!==_.colorKey&&(_.colorKey=t,_.color=w(e.color,[.07,.06,.09]),_.metal=w(e.metalColor,[.78,.8,.85]))},E=()=>_.width/Math.max(_.height,1),D=()=>{let e=_.time;return{x:.46*E()*Math.cos(e*.29+.4),y:.36*Math.sin(e*.41+1.1)}},O=(e,t)=>({x:(e-_.width/2)/_.height,y:(_.height/2-t)/_.height}),k=()=>{if(!d||C)return;let e=$.current;T(e);let r=d.uniforms;n.viewport(0,0,t.width,t.height),n.disable(n.BLEND),n.useProgram(d.program),n.bindVertexArray(f),g.fill(0),_.waves.forEach((e,t)=>{g[t*4]=e.x,g[t*4+1]=e.y,g[t*4+2]=e.start,g[t*4+3]=1});let i=_.intro<l;n.uniform2f(r.uRes,t.width,t.height),n.uniform1f(r.uPixel,_.ratio),n.uniform1f(r.uTime,_.time),n.uniform1f(r.uClock,_.clock),n.uniform1f(r.uTile,s*e.tileSize*_.ratio),n.uniform2f(r.uRot,Math.cos(e.rotation),Math.sin(e.rotation)),n.uniform1f(r.uGap,e.gap),n.uniform1f(r.uRound,e.roundness),n.uniform1f(r.uBevel,e.bevel),n.uniform1f(r.uScatter,e.scatter),n.uniform1f(r.uTilt,e.tilt),n.uniform1f(r.uSwirl,e.swirl),n.uniform1f(r.uRipple,e.ripple),n.uniform1f(r.uBands,e.bands),n.uniform1f(r.uSoft,.02+.2*e.softness),n.uniform1f(r.uIntensity,e.intensity),n.uniform1f(r.uSaturation,e.saturation),n.uniform3f(r.uSpectrum,e.spectrum[0],e.spectrum[1],e.spectrum[2]),n.uniform1f(r.uGlitter,e.glitter),n.uniform1f(r.uSheen,e.sheen),n.uniform1f(r.uGrain,e.grain),n.uniform3f(r.uColor,_.color[0],_.color[1],_.color[2]),n.uniform3f(r.uMetal,_.metal[0],_.metal[1],_.metal[2]),n.uniform2f(r.uLight,_.light.x/c,_.light.y/c),n.uniform4f(r.uHover,_.hover.x,_.hover.y,e.mouseRadius,.8*_.hover.presence*e.mouseStrength),n.uniform4fv(r.uWaves,g),n.uniform4f(r.uIntro,0,0,_.intro,+!!i),n.uniform1f(r.uFade,e.fade),n.uniform1f(r.uOpacity,e.opacity),n.uniform1f(r.uLightMode,+!!e.lightMode),n.uniform1f(r.uSeed,e.variation%1e3*.618),n.uniform1f(r.uFrame,_.frame%613),n.uniform1f(r.uFilter,e.filter),n.uniform1f(r.uFilterSize,e.filterSize),n.drawArrays(n.TRIANGLES,0,3),n.bindVertexArray(null)},A=()=>{let n=$.current,r=Math.max(1,e.clientWidth),i=Math.max(1,e.clientHeight),a=Math.min(n.dpr||window.devicePixelRatio||1,2),s=Math.max(r,i)*a,c=s>o?a*o/s:a,l=Math.max(1,Math.round(r*c)),u=Math.max(1,Math.round(i*c));if((t.width!==l||t.height!==u)&&(t.width=l,t.height=u),_.width=r,_.height=i,_.ratio=u/i,!_.light.placed){let e=D();_.light.x=e.x,_.light.y=e.y,_.light.placed=!0}k()},j=(e,t,n,r,i)=>{e.vx+=(n*(t.x-e.x)-r*e.vx)*i,e.vy+=(n*(t.y-e.y)-r*e.vy)*i,e.x+=e.vx*i,e.y+=e.vy*i},M=()=>d?!0:!i||!r||!n.getProgramParameter(i.program,r.COMPLETION_STATUS_KHR)?!1:(d=y(n,i),i=null,!!d),N=e=>{if(v=0,!S||!x||document.hidden||C)return;if(!M()){i&&(v=requestAnimationFrame(N));return}let t=$.current,n=b&&_.started?Math.min(.05,(e-b)/1e3):0;b=e,_.started=!0;let r=!t.paused&&!h;r?(_.frame+=1,_.clock+=n,_.intro+=n,_.time+=n*t.speed,_.waves=_.waves.filter(e=>_.clock-e.start<u)):_.intro<l&&(_.intro=l);let{pointer:a,light:o,hover:s}=_,c=t.mouseInteraction&&a.inside&&!h,d=c?O(a.x,a.y):null;_.follow+=(+!!c-_.follow)*(1-Math.exp(-n/(c?.45:1.2)));let f=D(),p=d?{x:f.x+(d.x-f.x)*_.follow,y:f.y+(d.y-f.y)*_.follow}:f;n>0&&j(o,p,38,11,n),d&&(s.placed||=(s.x=d.x,s.y=d.y,s.vx=0,s.vy=0,!0),n>0&&j(s,d,90,18,n));let m=+!!d;s.presence+=(m-s.presence)*(1-Math.exp(-n/(m>s.presence?.3:.6))),!d&&s.presence<.001&&(s.placed=!1),k();let g=Math.abs(m-s.presence)>.002||Math.hypot(o.vx,o.vy)>5e-4||Math.hypot(p.x-o.x,p.y-o.y)>5e-4||Math.hypot(s.vx,s.vy)>5e-4;r&&(t.speed>0||_.intro<l||_.waves.length>0)||g?v=requestAnimationFrame(N):b=0},P=()=>{!v&&S&&x&&!document.hidden&&!C&&(v=requestAnimationFrame(N))},F=t=>{let n=e.getBoundingClientRect(),r=t.clientX-n.left,i=t.clientY-n.top;return{x:r,y:i,inside:r>=0&&i>=0&&r<=n.width&&i<=n.height}},I=e=>{let t=F(e);_.pointer.x=t.x,_.pointer.y=t.y,_.pointer.inside=t.inside,P()},L=e=>{let t=$.current;if(!t.mouseInteraction||!t.flipOnClick||e.button!==0||h||t.paused||e.target instanceof Element&&e.target.closest(`a, button, input, textarea, select, label, [role="button"]`))return;let n=F(e);if(!n.inside)return;let r=O(n.x,n.y);for(_.waves.push({x:r.x,y:r.y,start:_.clock});_.waves.length>a;)_.waves.shift();P()},R=()=>{_.pointer.inside=!1,P()},z=()=>{b=0,P()},B=e=>{e.preventDefault(),C=!0,cancelAnimationFrame(v),v=0},V=()=>ne(e=>e+1),H=new ResizeObserver(A);H.observe(e);let U=new IntersectionObserver(e=>{x=e.some(e=>e.isIntersecting),x&&(b=0,P())});return U.observe(e),window.addEventListener(`pointermove`,I,{passive:!0}),window.addEventListener(`pointerdown`,L),document.documentElement.addEventListener(`pointerleave`,R),document.addEventListener(`visibilitychange`,z),t.addEventListener(`webglcontextlost`,B),t.addEventListener(`webglcontextrestored`,V),A(),P(),X.current=()=>{v||k(),P()},()=>{if(S=!1,cancelAnimationFrame(v),X.current=null,H.disconnect(),U.disconnect(),window.removeEventListener(`pointermove`,I),window.removeEventListener(`pointerdown`,L),document.documentElement.removeEventListener(`pointerleave`,R),document.removeEventListener(`visibilitychange`,z),t.removeEventListener(`webglcontextlost`,B),t.removeEventListener(`webglcontextrestored`,V),!n.isContextLost()){n.deleteVertexArray(f),d&&n.deleteProgram(d.program);let e=()=>{i&&!n.isContextLost()&&(r&&!n.getProgramParameter(i.program,r.COMPLETION_STATUS_KHR)?requestAnimationFrame(e):(n.deleteShader(i.vertex),n.deleteShader(i.fragment),n.deleteProgram(i.program),i=null))};e()}let e=()=>{Z.current=0,!t.isConnected&&!n.isContextLost()&&n.getExtension(`WEBGL_lose_context`)?.loseContext()};t.isConnected?Z.current=requestAnimationFrame(e):e()}},[te]),(0,i.jsx)(`div`,{ref:J,className:`holo-mosaic-container${K?` ${K}`:``}`,...q,children:(0,i.jsx)(`canvas`,{ref:Y,className:`holo-mosaic-canvas`,"aria-hidden":`true`})})};export{b as default};