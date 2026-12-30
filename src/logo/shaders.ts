export const vertex = `
attribute vec2 position;
varying vec2 uv;
void main(){
  uv = vec2(position.x, -position.y)*.5+.5;
  gl_Position = vec4(position,0.,1.);
}`

export const fragment = `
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
}`
