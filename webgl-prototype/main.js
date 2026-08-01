// ---------------------------------------------------------------------------
// WebGL2 sky+water prototype - render loop, FBO/bloom plumbing, and control
// wiring. No build step, no libraries: just raw WebGL2 calls.
// ---------------------------------------------------------------------------
(function () {
  const canvas = document.getElementById('glcanvas');
  const errBox = document.getElementById('err');

  function showError(msg) {
    errBox.style.display = 'block';
    errBox.textContent += (errBox.textContent ? '\n\n' : '') + msg;
    console.error(msg);
  }

  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) {
    showError('WebGL2 is not available in this browser. This prototype requires WebGL2.');
    return;
  }

  // Float render targets need this extension for linear filtering; without
  // it we fall back to NEAREST sampling on the HDR/bloom textures (still
  // correct, just slightly blockier blur taps).
  const linearFloatExt = gl.getExtension('OES_texture_float_linear');
  const colorBufferFloatExt = gl.getExtension('EXT_color_buffer_float');
  if (!colorBufferFloatExt) {
    showError('EXT_color_buffer_float not supported - HDR bloom target may fail. Continuing with best effort.');
  }

  // --- shader/program helpers ------------------------------------------------
  function compileShader(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      showError('Shader compile error:\n' + log);
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function createProgram(vertSrc, fragSrc) {
    const vs = compileShader(gl.VERTEX_SHADER, vertSrc);
    const fs = compileShader(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      showError('Program link error:\n' + gl.getProgramInfoLog(prog));
      return null;
    }
    return prog;
  }

  function uniforms(prog, names) {
    const out = {};
    for (const n of names) out[n] = gl.getUniformLocation(prog, n);
    return out;
  }

  const sceneProg = createProgram(VERT_SRC, SCENE_FRAG_SRC);
  const brightProg = createProgram(VERT_SRC, BRIGHT_FRAG_SRC);
  const blurProg = createProgram(VERT_SRC, BLUR_FRAG_SRC);
  const compositeProg = createProgram(VERT_SRC, COMPOSITE_FRAG_SRC);

  if (!sceneProg || !brightProg || !blurProg || !compositeProg) {
    // Errors already reported; nothing sane to render.
    return;
  }

  const sceneU = uniforms(sceneProg, ['u_resolution', 'u_time', 'u_sunElevation', 'u_wind', 'u_haze', 'u_horizon']);
  const brightU = uniforms(brightProg, ['u_tex', 'u_threshold']);
  const blurU = uniforms(blurProg, ['u_tex', 'u_texelSize', 'u_direction']);
  const compU = uniforms(compositeProg, ['u_scene', 'u_bloom', 'u_bloomStrength', 'u_exposure']);

  // A single empty VAO is enough - the fullscreen triangle's vertices are
  // generated in the vertex shader from gl_VertexID.
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);

  function drawFullscreenTriangle() {
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // --- render targets ---------------------------------------------------------
  let sceneTex, sceneFBO;
  let bloomTexA, bloomFBOA, bloomTexB, bloomFBOB;
  let bloomW = 0, bloomH = 0;

  function makeFloatTarget(w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linearFloatExt ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linearFloatExt ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (status !== gl.FRAMEBUFFER_COMPLETE) {
      showError('Framebuffer incomplete (status 0x' + status.toString(16) + '). Falling back may look wrong.');
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex, fbo };
  }

  function destroyTargets() {
    for (const t of [sceneTex, bloomTexA, bloomTexB]) if (t) gl.deleteTexture(t);
    for (const f of [sceneFBO, bloomFBOA, bloomFBOB]) if (f) gl.deleteFramebuffer(f);
  }

  function buildTargets(w, h) {
    destroyTargets();
    const scene = makeFloatTarget(w, h);
    sceneTex = scene.tex; sceneFBO = scene.fbo;

    bloomW = Math.max(1, Math.floor(w / 2));
    bloomH = Math.max(1, Math.floor(h / 2));
    const a = makeFloatTarget(bloomW, bloomH);
    const b = makeFloatTarget(bloomW, bloomH);
    bloomTexA = a.tex; bloomFBOA = a.fbo;
    bloomTexB = b.tex; bloomFBOB = b.fbo;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Fall back to window size if the canvas hasn't been laid out yet (e.g.
    // it briefly reports 0 client size before first paint) so we never lock
    // in a degenerate 1x1 backing buffer that a later same-size no-op
    // resize() call would never correct.
    const cssW = canvas.clientWidth || window.innerWidth || 1;
    const cssH = canvas.clientHeight || window.innerHeight || 1;
    const w = Math.max(1, Math.floor(cssW * dpr));
    const h = Math.max(1, Math.floor(cssH * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      buildTargets(w, h);
    }
  }
  window.addEventListener('resize', resize);
  resize();

  // --- controls ---------------------------------------------------------------
  const elevSlider = document.getElementById('elev');
  const windSlider = document.getElementById('wind');
  const hazeSlider = document.getElementById('haze');
  const elevVal = document.getElementById('elevVal');
  const windVal = document.getElementById('windVal');
  const hazeVal = document.getElementById('hazeVal');
  const autoplayBox = document.getElementById('autoplay');

  const state = {
    elevationDeg: parseFloat(elevSlider.value),
    wind: parseFloat(windSlider.value),
    haze: parseFloat(hazeSlider.value),
    autoplay: autoplayBox.checked,
  };

  function refreshLabels() {
    elevVal.textContent = state.elevationDeg.toFixed(1) + '°';
    windVal.textContent = state.wind.toFixed(2);
    hazeVal.textContent = state.haze.toFixed(2);
  }
  refreshLabels();

  elevSlider.addEventListener('input', () => {
    state.elevationDeg = parseFloat(elevSlider.value);
    state.autoplay = false;
    autoplayBox.checked = false;
    refreshLabels();
  });
  windSlider.addEventListener('input', () => {
    state.wind = parseFloat(windSlider.value);
    refreshLabels();
  });
  hazeSlider.addEventListener('input', () => {
    state.haze = parseFloat(hazeSlider.value);
    refreshLabels();
  });
  autoplayBox.addEventListener('change', () => {
    state.autoplay = autoplayBox.checked;
  });

  // --- render loop --------------------------------------------------------
  const HORIZON_UV = 0.56;
  let startTime = performance.now();

  function frame(nowMs) {
    const t = (nowMs - startTime) / 1000;

    if (state.autoplay) {
      // Slow oscillation sweeping through night -> sunrise -> noon ->
      // sunset -> night over a ~90s period, purely so the scene "looks
      // alive" before anyone touches a slider.
      const cycle = (t / 90.0) * Math.PI * 2.0;
      state.elevationDeg = Math.sin(cycle) * 90.0;
      elevSlider.value = state.elevationDeg.toFixed(1);
      elevVal.textContent = state.elevationDeg.toFixed(1) + '°';
    }

    resize();

    const w = canvas.width, h = canvas.height;

    // ---- pass 1: scene (sky+water) to HDR target ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFBO);
    gl.viewport(0, 0, w, h);
    gl.useProgram(sceneProg);
    gl.uniform2f(sceneU.u_resolution, w, h);
    gl.uniform1f(sceneU.u_time, t);
    gl.uniform1f(sceneU.u_sunElevation, state.elevationDeg * Math.PI / 180.0);
    gl.uniform1f(sceneU.u_wind, state.wind);
    gl.uniform1f(sceneU.u_haze, state.haze);
    gl.uniform1f(sceneU.u_horizon, HORIZON_UV);
    drawFullscreenTriangle();

    // ---- pass 2: bright-pass extract at half res ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, bloomFBOA);
    gl.viewport(0, 0, bloomW, bloomH);
    gl.useProgram(brightProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(brightU.u_tex, 0);
    gl.uniform1f(brightU.u_threshold, 1.0);
    drawFullscreenTriangle();

    // ---- pass 3/4: separable blur, a couple of ping-pong iterations ----
    let readTex = bloomTexA, readFBO = bloomFBOA;
    let writeTex = bloomTexB, writeFBO = bloomFBOB;
    const iterations = 3;
    gl.useProgram(blurProg);
    gl.uniform2f(blurU.u_texelSize, 1.0 / bloomW, 1.0 / bloomH);
    for (let i = 0; i < iterations; i++) {
      // horizontal
      gl.bindFramebuffer(gl.FRAMEBUFFER, writeFBO);
      gl.viewport(0, 0, bloomW, bloomH);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, readTex);
      gl.uniform1i(blurU.u_tex, 0);
      gl.uniform2f(blurU.u_direction, 1.0, 0.0);
      drawFullscreenTriangle();
      [readTex, writeTex] = [writeTex, readTex];
      [readFBO, writeFBO] = [writeFBO, readFBO];

      // vertical
      gl.bindFramebuffer(gl.FRAMEBUFFER, writeFBO);
      gl.viewport(0, 0, bloomW, bloomH);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, readTex);
      gl.uniform1i(blurU.u_tex, 0);
      gl.uniform2f(blurU.u_direction, 0.0, 1.0);
      drawFullscreenTriangle();
      [readTex, writeTex] = [writeTex, readTex];
      [readFBO, writeFBO] = [writeFBO, readFBO];
    }

    // ---- pass 5: composite scene + bloom, tonemap, gamma correct, to screen ----
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(compositeProg);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sceneTex);
    gl.uniform1i(compU.u_scene, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, readTex);
    gl.uniform1i(compU.u_bloom, 1);
    gl.uniform1f(compU.u_bloomStrength, 0.9);
    gl.uniform1f(compU.u_exposure, 1.0);
    drawFullscreenTriangle();

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
