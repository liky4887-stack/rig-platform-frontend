// Keep the full sequence immediately drawable. RGB565 uses two bytes per
// atlas pixel in WebGL instead of retaining decoded RGBA pages in JavaScript.
export function makeScrubRenderer(canvas,allowGPU=true){
 const gl=allowGPU&&canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false});
 if(!gl){
  const ctx=canvas.getContext('2d',{alpha:false});
  return {
   size(w,h){canvas.width=w;canvas.height=h;},
   prepare(image){return image;},
   release(image){image.close?.();},
   draw(image,x,y,w,h){ctx.drawImage(image,x,y,w,h,0,0,canvas.width,canvas.height);},
  };
 }
 function shader(type,source){
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error('Scrub shader unavailable');
  return s;
 }
 const vertex=shader(gl.VERTEX_SHADER,`#version 300 es
 out vec2 uv;
 void main(){
  vec2 p=vec2(float((gl_VertexID << 1)&2),float(gl_VertexID&2));
  gl_Position=vec4(p*2.0-1.0,0.0,1.0);uv=vec2(p.x,1.0-p.y);
 }`);
 const fragment=shader(gl.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 uniform sampler2D atlas;
 uniform vec4 region;
 in vec2 uv;
 out vec4 color;
 void main(){color=texture(atlas,mix(region.xy,region.zw,uv));}`);
 const program=gl.createProgram();gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
 gl.deleteShader(vertex);gl.deleteShader(fragment);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Scrub renderer unavailable');
 gl.useProgram(program);const region=gl.getUniformLocation(program,'region');
 return {
  accelerated:true,
  size(w,h){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);},
  prepare(image){
   const {width,height}=image,texture=gl.createTexture(),atlasPage=typeof image.close==='function';
   try{
    gl.bindTexture(gl.TEXTURE_2D,texture);
    for(const name of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,name,gl.LINEAR);
    for(const name of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,name,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,atlasPage?gl.RGB565:gl.RGBA8,atlasPage?gl.RGB:gl.RGBA,atlasPage?gl.UNSIGNED_SHORT_5_6_5:gl.UNSIGNED_BYTE,image);
    if(gl.getError()!==gl.NO_ERROR)throw Error('Scrub texture unavailable');
    return {texture,width,height};
   }catch(error){gl.deleteTexture(texture);throw error;}
   finally{image.close?.();}
  },
  release(image){gl.deleteTexture(image.texture);},
  draw(image,x,y,w,h){
   gl.bindTexture(gl.TEXTURE_2D,image.texture);
   gl.uniform4f(region,(x+.5)/image.width,(y+.5)/image.height,(x+w-.5)/image.width,(y+h-.5)/image.height);
   gl.drawArrays(gl.TRIANGLES,0,3);
  },
 };
}
