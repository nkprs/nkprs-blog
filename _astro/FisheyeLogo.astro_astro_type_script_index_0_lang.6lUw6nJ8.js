var e={zoom:1.115,blur:2.1,aberration:1.65,sepia:.26,vignette:0,halo:0,grain:0,shiftX:.19,shiftY:.075,decayMs:60};function t(t,n){let r=t.getContext(`webgl`,{antialias:!1,depth:!1,preserveDrawingBuffer:!0});if(!r)return;let i=r.createProgram(),a=r.createBuffer(),o=r.createTexture();function s(){r.useProgram(null),r.deleteTexture(o),r.deleteBuffer(a),r.deleteProgram(i)}try{for(let[e,t]of[[r.VERTEX_SHADER,`
attribute vec2 position;
varying vec2 uv;
void main(){
  uv = vec2(position.x, -position.y)*.5+.5;
  gl_Position = vec4(position,0.,1.);
}`],[r.FRAGMENT_SHADER,`
precision highp float;
varying vec2 uv;
uniform sampler2D letters;
uniform vec2 size, center;
uniform vec3 ink, extras;
uniform vec4 optics;

float mask(vec2 p){
  if(any(lessThan(p,vec2(0.))) || any(greaterThan(p,vec2(1.)))) return 0.;
  return texture2D(letters,p).a;
}

float blur(vec2 p, vec2 d){
  return .4*mask(p)+.2*(mask(p-d*.5)+mask(p+d*.5))+.1*(mask(p-d)+mask(p+d));
}

void main(){
  vec2 delta = uv-center;
  float r = length(delta*2.);
  float edge = smoothstep(.22,1.12,r);
  vec2 p = center + delta*mix(1./optics.x,1.,smoothstep(0.,1.,r));
  vec2 stepUV = delta/max(length(delta*size),.001)*edge;
  vec2 d = stepUV*optics.y;
  vec2 c = stepUV*optics.z*mix(.55,1.2,edge);
  vec3 coverage = vec3(blur(p-c,d),blur(p,d),blur(p+c,d));
  float a = max(coverage.r,max(coverage.g,coverage.b));
  vec3 color = mix(ink,vec3(.52,.28,.09),edge*optics.w);
  color *= 1.-extras.x*edge;
  if(extras.z>0.) color += extras.z*(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5);
  // Light ink adds color on dark paper. Dark ink subtracts it on light paper.
  vec3 rgb = ink.r > .5 ? color*coverage : a-(1.-color)*coverage;
  float glow = extras.y*(1.-a)*blur(p,5.*stepUV);
  gl_FragColor = vec4(rgb+glow*vec3(1.,.55,.18),a+glow);
}`]]){let n=r.createShader(e);r.shaderSource(n,t),r.compileShader(n),r.attachShader(i,n),r.deleteShader(n)}if(r.linkProgram(i),!r.getProgramParameter(i,r.LINK_STATUS))throw Error(r.getProgramInfoLog(i)||`Logo shader`);r.useProgram(i),r.bindBuffer(r.ARRAY_BUFFER,a),r.bufferData(r.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),r.STATIC_DRAW);let c=r.getAttribLocation(i,`position`);r.enableVertexAttribArray(c),r.vertexAttribPointer(c,2,r.FLOAT,!1,0,0),r.bindTexture(r.TEXTURE_2D,o);for(let e of[r.TEXTURE_WRAP_S,r.TEXTURE_WRAP_T])r.texParameteri(r.TEXTURE_2D,e,r.CLAMP_TO_EDGE);r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.LINEAR);let l=e=>r.getUniformLocation(i,e),u=l(`center`);return{dispose:s,resize(){let{width:i,height:a,top:o}=n.getBoundingClientRect(),s=Math.min(devicePixelRatio,2),c=document.createElement(`canvas`);c.width=t.width=Math.round(i*s),c.height=t.height=Math.round(a*s);let u=c.getContext(`2d`);u.scale(c.width/i,c.height/a);let d=getComputedStyle(n);u.font=d.fontWeight+` `+d.fontSize+` Playfair`,u.fontKerning=`normal`,u.textAlign=`center`;let f=n.querySelector(`span`).textContent,p=n.querySelector(`i`).getBoundingClientRect().top-o,m=u.measureText(f);if(Math.max(m.actualBoundingBoxLeft,m.actualBoundingBoxRight)>i/2||p<m.actualBoundingBoxAscent||p+m.actualBoundingBoxDescent>a)throw Error(`Logo overflow`);u.fillText(f,i/2,p),r.viewport(0,0,c.width,c.height),r.texImage2D(r.TEXTURE_2D,0,r.RGBA,r.RGBA,r.UNSIGNED_BYTE,c),r.uniform2f(l(`size`),i,a),r.uniform3fv(l(`ink`),d.color.match(/\d+/g).slice(0,3).map(e=>Number(e)/255));let h=Math.min(1,i/600),g=e;r.uniform4f(l(`optics`),g.zoom,g.blur*h,g.aberration*h,g.sepia),r.uniform3f(l(`extras`),g.vignette,g.halo,g.grain)},draw(e,t){if(r.uniform2f(u,e,t),r.drawArrays(r.TRIANGLE_STRIP,0,4),r.isContextLost()||r.getError()!==r.NO_ERROR)throw Error(`Logo render failed`)}}}catch(e){throw s(),e}}customElements.define(`fisheye-logo`,class extends HTMLElement{cleanup;connectedCallback(){this.cleanup=function(n){let r=n.querySelector(`a`),i=n.querySelector(`canvas`),a=matchMedia(`(prefers-reduced-motion: reduce)`),o=matchMedia(`(hover: hover) and (pointer: fine)`),s=new AbortController,c={signal:s.signal},l,u=!1,d=!1,f=!0,p=0,m=0,h=.5,g=.5,_=.5,v=.5;function y(){cancelAnimationFrame(p),p=m=0}function b(){y(),r.removeAttribute(`data-ready`),l?.dispose(),l=void 0,f=!0,h=g=_=v=.5}function x(){!p&&d&&u&&!document.hidden&&!a.matches&&(p=requestAnimationFrame(S))}function S(n){p=0;try{if(!(l??=t(i,r)))return;f&&=(l.resize(),!1);let a=1-Math.exp(-(m?n-m:16)/e.decayMs);h+=(_-h)*a,g+=(v-g)*a;let o=Math.hypot(_-h,v-g)>5e-4;o||(h=_,g=v),l.draw(h,g),r.dataset.ready=``,m=o?n:0,o&&x()}catch{b()}}function C(){_=v=.5,x()}function w(){f=!0,x()}n.dataset.follow===`true`&&(r.addEventListener(`pointermove`,t=>{if(!o.matches||t.pointerType!==`mouse`||a.matches)return;let n=r.getBoundingClientRect();_=.5+e.shiftX*(2*(t.clientX-n.left)/n.width-1),v=.5+e.shiftY*(2*(t.clientY-n.top)/n.height-1),x()},c),r.addEventListener(`pointerleave`,C,c),o.addEventListener(`change`,C,c)),matchMedia(`(prefers-color-scheme: dark)`).addEventListener(`change`,w,c);let T=new ResizeObserver(w);T.observe(r);let E=new IntersectionObserver(([e])=>{(u=e.isIntersecting)?x():(y(),_=v=.5)});return E.observe(r),document.addEventListener(`visibilitychange`,()=>document.hidden?y():C(),c),a.addEventListener(`change`,()=>a.matches?b():x(),c),i.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),b()},c),i.addEventListener(`webglcontextrestored`,x,c),document.fonts.load(getComputedStyle(r).fontWeight+` 48px Playfair`,r.textContent).then(e=>{d=e.length>0&&!s.signal.aborted,x()}).catch(()=>{}),()=>{s.abort(),T.disconnect(),E.disconnect(),u=!1,b()}}(this)}disconnectedCallback(){this.cleanup?.()}});