// Screen-space ink shared by the garage, workshop and stadium.
// Apply before emission and impact lights so highlights stay clean.
Spin.printGL = `
  vec3 printShade(vec3 lit, float key, float rim) {
    float bands = .48*smoothstep(.26,.32,key)+.52*smoothstep(.74,.8,key);
    lit *= 1.+.33*(bands-key);
    vec2 p = gl_FragCoord.xy;
    vec2 cell = fract(vec2(p.x+p.y,p.y-p.x)/8.)-.5;
    float dots = 1.-smoothstep(.14,.30,length(cell));
    float hatch = 1.-smoothstep(.05,.19,abs(fract((p.x+2.*p.y)/11.)-.5));
    float ink = .28*dots*(1.-bands)+.25*hatch*(1.-smoothstep(.02,.26,key));
    ink = max(ink,.92*smoothstep(.42,.72,rim));
    return mix(lit,vec3(.045,.025,.11),ink);
  }
`;
