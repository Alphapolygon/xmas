// The overlay contains light only. The original full-resolution canvas stays sharp.
export function createBloom(out) {
  const small = document.createElement('canvas');
  const down = small.getContext('2d', { alpha: false });
  let failed = false;
  let gpu = null,
    pending = false;
  async function initGPU() {
    if (failed || !navigator.gpu || gpu || pending) return;
    pending = true;
    try {
      const adapter = await navigator.gpu.requestAdapter();
      if (!adapter) {
        failed = true;
        return;
      }
      const d = await adapter.requestDevice(),
        surface = out.getContext('webgpu'),
        format = navigator.gpu.getPreferredCanvasFormat();
      surface.configure({ device: d, format, alphaMode: 'opaque' });
      const module = d.createShaderModule({
        code: `
 @group(0) @binding(0) var src:texture_2d<f32>;
 @vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 var v=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));
 return vec4f(v[i],0,1);
 }
 @fragment fn fs(@builtin(position) pos:vec4f)->@location(0) vec4f {
 let uv=vec2i(pos.xy);
 let limit=vec2i(textureDimensions(src))-vec2i(1);
 var bloom=vec3f(0);
 for(var j=-2;j<=2;j++){
 for(var i=-2;i<=2;i++){
 let sampleColor=textureLoad(src,clamp(uv+vec2i(i,j)*2,vec2i(0),limit),0).rgb;
 bloom+=max(sampleColor-vec3f(0.55),vec3f(0));
 }}
 return vec4f(bloom*0.04,1);
 }`,
      });
      const pipe = await d.createRenderPipelineAsync({
        layout: 'auto',
        vertex: { module, entryPoint: 'vs' },
        fragment: { module, entryPoint: 'fs', targets: [{ format }] },
      });
      gpu = { d, surface, pipe };
      d.lost.then(() => {
        failed = true;
        gpu = null;
        out.hidden = true;
      });
    } catch (e) {
      failed = true;
      console.warn(e);
    } finally {
      pending = false;
    }
  }
  return function display(source, enabled) {
    if (enabled && !gpu) initGPU();
    if (!gpu || !enabled) {
      out.hidden = true;
      return;
    }
    const w = Math.ceil(source.width / 2),
      h = Math.ceil(source.height / 2);
    if (small.width !== w || small.height !== h) {
      small.width = w;
      small.height = h;
    }
    down.drawImage(source, 0, 0, w, h);
    const canvas = small;
    try {
      const { d, surface, pipe } = gpu;
      if (!gpu.tex || out.width !== w || out.height !== h) {
        out.width = w;
        out.height = h;
        gpu.tex?.destroy();
        gpu.tex = d.createTexture({
          size: [w, h],
          format: 'rgba8unorm',
          usage:
            GPUTextureUsage.COPY_DST |
            GPUTextureUsage.TEXTURE_BINDING |
            GPUTextureUsage.RENDER_ATTACHMENT,
        });
        gpu.bg = d.createBindGroup({
          layout: pipe.getBindGroupLayout(0),
          entries: [{ binding: 0, resource: gpu.tex.createView() }],
        });
      }
      d.queue.copyExternalImageToTexture({ source: canvas }, { texture: gpu.tex }, [w, h]);
      const enc = d.createCommandEncoder(),
        pass = enc.beginRenderPass({
          colorAttachments: [
            {
              view: surface.getCurrentTexture().createView(),
              loadOp: 'clear',
              storeOp: 'store',
              clearValue: [0, 0, 0, 1],
            },
          ],
        });
      pass.setPipeline(pipe);
      pass.setBindGroup(0, gpu.bg);
      pass.draw(3);
      pass.end();
      d.queue.submit([enc.finish()]);
      out.hidden = false;
    } catch (e) {
      failed = true;
      gpu = null;
      out.hidden = true;
      console.warn(e);
    }
  };
}
