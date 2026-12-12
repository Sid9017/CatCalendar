/* ═══════════════════════════════════════════════════════════════════════════
 * Cat Calendar (喵历) — Real-Time 60fps 2.5D Multi-Joint WebGL Cat Rig
 * Live2D / Spine Hybrid Architecture for Daily Home Screen Idle Animations
 *
 * - Native 1152x864 hand-painted watercolor parts (0% upscaling blur, 0% flicker)
 * - 34 articulated skeletal joints (spine, neck, head, 6 ear joints, 6 forelimb
 *   joints, eyes/eyelids/jaw/tongue, and twin pendulum scroll tassels)
 * - 20x16 spherical 2.5D perspective head warp mesh + pixel-aligned fragment
 *   expression blending (live pupil gaze, continuous eyelid curtain, yawn jaw,
 *   lip-lick, and paw-lick tongue)
 * - Zero external dependencies, WebGL1 compatible (macOS WKWebView & R36S)
 * ═══════════════════════════════════════════════════════════════════════════ */
(function (global) {
  'use strict';

  const W = 1152;
  const H = 864;

  // Exact pixel rects & anatomical pivots matching ui/media/rig/rig-manifest.json
  const RECTS = {
    tasselBlue:    [264, 120, 312, 220],
    tasselRed:     [840, 120, 888, 220],
    earLeft:       [352, 268, 504, 412],
    earRight:      [648, 264, 800, 408],
    head:          [256, 260, 896, 668],
    torso:         [212, 540, 940, 784],
    pawLeftRest:   [310, 646, 514, 784],
    pawLeftRaised: [300, 520, 592, 760],
    exprEyes:      [440, 416, 712, 512],
    exprMouth:     [436, 496, 716, 676],
    prop:          [436, 590, 716, 824],
    tableFront:    [172, 740, 980, 864],
  };

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOutCubic = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOutSine = t => 0.5 - 0.5 * Math.cos(Math.PI * clamp(t, 0, 1));

  // ── WebGL Shader Sources ──────────────────────────────────────────────────
  const MESH_VS = `
    attribute vec2 a_pos;
    attribute vec2 a_uv;
    varying vec2 v_uv;
    uniform vec2 u_res;
    void main() {
      vec2 clip = (a_pos / u_res) * 2.0 - 1.0;
      gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
      v_uv = a_uv;
    }
  `;

  const MESH_FS = `
    precision mediump float;
    varying vec2 v_uv;
    uniform sampler2D u_tex;
    uniform float u_alpha;
    void main() {
      vec4 c = texture2D(u_tex, v_uv);
      gl_FragColor = vec4(c.rgb, c.a * u_alpha);
    }
  `;

  // Unified 2.5D Head Fragment Shader: pixel-aligned live gaze, continuous eyelid
  // curtain (open -> half -> closed), yawn start/peak, lip-lick, and paw-lick tongue
  const HEAD_FS = `
    precision highp float;
    varying vec2 v_uv;
    uniform sampler2D u_headTex;
    uniform sampler2D u_eyesTex;
    uniform sampler2D u_mouthTex;
    uniform vec4 u_headRect;   // [256, 260, 896, 668]
    uniform vec4 u_eyesRect;   // [440, 416, 712, 512]
    uniform vec4 u_mouthRect;  // [436, 496, 716, 676]

    uniform vec2 u_gaze;       // [-1..1, -1..1] subtle amber iris + pupil gaze shift
    uniform float u_eyeOpen;   // 1.0 = wide open, 0.5 = drowsy half, 0.0 = closed
    uniform float u_yawnStart; // 0..1
    uniform float u_yawnPeak;  // 0..1
    uniform float u_lickLip;   // 0..1
    uniform float u_lickTongue;// 0..1
    uniform float u_alpha;

    float ellipseMask(vec2 p, vec2 c, vec2 r, float feather) {
      vec2 d = (p - c) / r;
      float len = length(d);
      return 1.0 - smoothstep(1.0 - feather, 1.0 + feather, len);
    }

    float rectSoftMask(vec2 uv, float padX, float padY) {
      float mx = smoothstep(0.0, padX, uv.x) * (1.0 - smoothstep(1.0 - padX, 1.0, uv.x));
      float my = smoothstep(0.0, padY, uv.y) * (1.0 - smoothstep(1.0 - padY, 1.0, uv.y));
      return mx * my;
    }

    void main() {
      // Exact native canvas pixel coordinate for this head UV
      vec2 px = mix(u_headRect.xy, u_headRect.zw, v_uv);

      // 1. Live Pupil Gaze Shift inside exact inner iris sockets (locked behind gold rims!)
      vec2 headSize = u_headRect.zw - u_headRect.xy;
      float irisL = ellipseMask(px, vec2(510.0, 463.0), vec2(23.0, 18.5), 0.24);
      float irisR = ellipseMask(px, vec2(646.0, 463.0), vec2(23.0, 18.5), 0.24);
      float irisM = max(irisL, irisR) * smoothstep(0.15, 0.7, u_eyeOpen);
      vec2 gazeShiftPx = vec2(-u_gaze.x * 4.8, -u_gaze.y * 3.4) * irisM;
      vec4 baseCol = texture2D(u_headTex, v_uv + gazeShiftPx / headSize);

      vec3 rgb = baseCol.rgb;
      float a = baseCol.a;

      // 2. Continuous 60fps Eyelid Curtain (open -> blink-half -> blink-closed)
      if (u_eyeOpen < 0.999) {
        vec2 euv = (px - u_eyesRect.xy) / (u_eyesRect.zw - u_eyesRect.xy);
        if (euv.x > 0.0 && euv.x < 1.0 && euv.y > 0.0 && euv.y < 1.0) {
          // Soft socket masks over left & right eyes (keeps forehead/nose bridge untouched)
          float sockL = ellipseMask(px, vec2(510.0, 462.0), vec2(46.0, 34.0), 0.25);
          float sockR = ellipseMask(px, vec2(646.0, 462.0), vec2(46.0, 34.0), 0.25);
          float eyeMask = max(sockL, sockR) * rectSoftMask(euv, 0.08, 0.10);

          vec3 halfRgb   = texture2D(u_eyesTex, vec2(euv.x, euv.y * 0.5)).rgb;
          vec3 closedRgb = texture2D(u_eyesTex, vec2(euv.x, 0.5 + euv.y * 0.5)).rgb;

          // Progressive eyelid curtain descending smoothly from top lid (y=432) to bottom (y=486)
          float closeAmt = 1.0 - clamp(u_eyeOpen, 0.0, 1.0);
          float curtainY = mix(428.0, 492.0, smoothstep(0.0, 0.92, closeAmt));
          float lidSweep = 1.0 - smoothstep(curtainY - 11.0, curtainY + 9.0, px.y);

          vec3 lidRgb;
          float lidWeight;
          if (u_eyeOpen >= 0.5) {
            // 1.0 -> 0.5: smooth descent into real hand-painted half-drooped eyelids
            float k = (1.0 - u_eyeOpen) * 2.0;
            lidRgb = halfRgb;
            lidWeight = clamp(k * (0.45 + 0.55 * lidSweep), 0.0, 1.0);
          } else {
            // 0.5 -> 0.0: smooth descent from half-lids into real hand-painted closed crescent lids
            float k = (0.5 - u_eyeOpen) * 2.0;
            // Lower lash rises gently to meet descending upper lid
            float fullW = clamp(k * 1.15, 0.0, 1.0);
            lidRgb = mix(halfRgb, closedRgb, smoothstep(0.0, 1.0, fullW));
            lidWeight = clamp(mix(0.72 + 0.28 * lidSweep, 1.0, k), 0.0, 1.0);
          }
          rgb = mix(rgb, lidRgb, eyeMask * lidWeight);
        }
      }

      // 3. Continuous 60fps Mouth Expressions (yawn-start, yawn-peak, lip-lick, paw-lick tongue)
      float mTotal = u_yawnStart + u_yawnPeak + u_lickLip + u_lickTongue;
      if (mTotal > 0.002) {
        vec2 muv = (px - u_mouthRect.xy) / (u_mouthRect.zw - u_mouthRect.xy);
        if (muv.x > 0.0 && muv.x < 1.0 && muv.y > 0.0 && muv.y < 1.0) {
          float softEdge = rectSoftMask(muv, 0.14, 0.12);

          if (u_yawnStart > 0.002) {
            float maskS = ellipseMask(px, vec2(576.0, 566.0), vec2(78.0, 52.0), 0.34) * softEdge;
            vec3 cS = texture2D(u_mouthTex, muv * 0.5).rgb;
            rgb = mix(rgb, cS, maskS * clamp(u_yawnStart, 0.0, 1.0));
          }
          if (u_yawnPeak > 0.002) {
            float maskP = ellipseMask(px, vec2(576.0, 574.0), vec2(84.0, 58.0), 0.32) * softEdge;
            vec3 cP = texture2D(u_mouthTex, vec2(0.5 + muv.x * 0.5, muv.y * 0.5)).rgb;
            rgb = mix(rgb, cP, maskP * clamp(u_yawnPeak, 0.0, 1.0));
          }
          if (u_lickLip > 0.002) {
            float maskL = ellipseMask(px, vec2(582.0, 552.0), vec2(68.0, 44.0), 0.36) * softEdge;
            vec3 cL = texture2D(u_mouthTex, vec2(muv.x * 0.5, 0.5 + muv.y * 0.5)).rgb;
            rgb = mix(rgb, cL, maskL * clamp(u_lickLip, 0.0, 1.0));
          }
          if (u_lickTongue > 0.002) {
            float maskT = ellipseMask(px, vec2(578.0, 562.0), vec2(56.0, 44.0), 0.34) * softEdge;
            vec3 cT = texture2D(u_mouthTex, vec2(0.5 + muv.x * 0.5, 0.5 + muv.y * 0.5)).rgb;
            rgb = mix(rgb, cT, maskT * clamp(u_lickTongue, 0.0, 1.0));
          }
        }
      }

      gl_FragColor = vec4(rgb, a * u_alpha);
    }
  `;

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error('Rig shader error:', gl.getShaderInfoLog(s));
    }
    return s;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(p);
    return p;
  }

  // Build reusable grid mesh topology (positions updated per frame, UVs & indices static)
  function createGridMesh(gl, rect, cols, rows) {
    const [x0, y0, x1, y1] = rect;
    const vCount = (cols + 1) * (rows + 1);
    const restPos = new Float32Array(vCount * 2);
    const curPos = new Float32Array(vCount * 2);
    const uvs = new Float32Array(vCount * 2);

    let k = 0;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows;
      const y = lerp(y0, y1, v);
      for (let c = 0; c <= cols; c++) {
        const u = c / cols;
        const x = lerp(x0, x1, u);
        restPos[k] = x;
        restPos[k + 1] = y;
        curPos[k] = x;
        curPos[k + 1] = y;
        uvs[k] = u;
        uvs[k + 1] = v;
        k += 2;
      }
    }

    const indices = new Uint16Array(cols * rows * 6);
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i0 = r * (cols + 1) + c;
        const i1 = i0 + 1;
        const i2 = i0 + (cols + 1);
        const i3 = i2 + 1;
        indices[idx++] = i0; indices[idx++] = i1; indices[idx++] = i2;
        indices[idx++] = i1; indices[idx++] = i3; indices[idx++] = i2;
      }
    }

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, curPos, gl.DYNAMIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uvs, gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);

    return { rect, cols, rows, vCount, restPos, curPos, uvs, posBuf, uvBuf, idxBuf, idxCount: indices.length };
  }

  // ── 2.5D Spherical Head Projection Helper ─────────────────────────────────
  function projectHeadPoint(x, y, state) {
    const cx = 576;
    const cy = 476;
    const rx = 278;
    const ry = 186;
    const nx = (x - cx) / rx;
    const ny = (y - cy) / ry;

    // Ellipsoidal 3D volume height + frontal dome boost over eyes/nose/glasses for authentic Live2D parallax!
    const r2 = nx * nx * 0.72 + ny * ny * 0.72;
    let nz = Math.sqrt(Math.max(0.06, 1.0 - Math.min(0.94, r2)));
    const faceDome = Math.exp(-((nx / 0.44) * (nx / 0.44) + ((ny + 0.04) / 0.38) * ((ny + 0.04) / 0.38)));
    nz += 0.36 * faceDome;

    // Cheek/whisker secondary inertia lag (outer fluffy fur trails head velocity!)
    const outerW = smoothstep(0.45, 1.0, Math.hypot(nx, ny * 0.85));
    const yaw = state.headYaw - state.headYawVel * 0.045 * outerW;
    const pitch = state.headPitch - state.headPitchVel * 0.045 * outerW;
    const roll = state.headRoll;

    // 3D rotation: Ry(yaw) * Rx(pitch)
    let px = nx * rx;
    let py = ny * ry;
    let pz = nz * 155.0;

    // Pitch (nod forward/down = positive pitch)
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const py1 = py * cp + pz * sp;
    const pz1 = -py * sp + pz * cp;

    // Yaw (turn right = positive yaw)
    const cyw = Math.cos(yaw), syw = Math.sin(yaw);
    const px2 = px * cyw + pz1 * syw;
    const pz2 = -px * syw + pz1 * cyw;

    // Roll (tilt clockwise = positive roll)
    const cr = Math.cos(roll), sr = Math.sin(roll);
    let px3 = px2 * cr - py1 * sr;
    let py3 = px2 * sr + py1 * cr;

    // Perspective foreshortening
    const focal = 1180.0;
    const pScale = focal / (focal - (pz2 - 110.0));
    px3 *= pScale;
    py3 *= pScale;

    // Gentle chin drop on wide yawn (yawn-peak.jpg already has full open mouth painted — avoid double-stretching!)
    if (state.jawOpen > 0.001 && y > 528) {
      const chinW = smoothstep(528, 628, y) * Math.exp(-Math.pow((x - cx) / 165, 2));
      py3 += state.jawOpen * 6.5 * chinW;
      // Whiskers & cheeks subtly flare outward on big yawn
      px3 += Math.sign(x - cx) * state.jawOpen * 5.0 * smoothstep(468, 565, y) * outerW;
    }

    // Cheek puff on yawn/happy squint (strictly outside eye/glasses zone so round frames stay circular!)
    if (state.cheekPuff > 0.001) {
      const chkW = smoothstep(0.42, 0.82, Math.abs(nx)) * Math.exp(-Math.pow((ny - 0.14) / 0.42, 2));
      px3 += Math.sign(nx) * state.cheekPuff * 5.5 * chkW;
      py3 -= state.cheekPuff * 2.5 * chkW;
    }

    return [
      cx + px3 + state.headTx,
      cy + py3 + state.headTy,
    ];
  }

  function createCatRig25D(canvasEl, options = {}) {
    const gl = canvasEl.getContext('webgl', {
      alpha: false,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: !!options.captureMode,
    });
    if (!gl) return null;

    canvasEl.width = W;
    canvasEl.height = H;

    const meshProg = createProgram(gl, MESH_VS, MESH_FS);
    const headProg = createProgram(gl, MESH_VS, HEAD_FS);

    const meshLoc = {
      pos: gl.getAttribLocation(meshProg, 'a_pos'),
      uv: gl.getAttribLocation(meshProg, 'a_uv'),
      res: gl.getUniformLocation(meshProg, 'u_res'),
      tex: gl.getUniformLocation(meshProg, 'u_tex'),
      alpha: gl.getUniformLocation(meshProg, 'u_alpha'),
    };
    const headLoc = {
      pos: gl.getAttribLocation(headProg, 'a_pos'),
      uv: gl.getAttribLocation(headProg, 'a_uv'),
      res: gl.getUniformLocation(headProg, 'u_res'),
      headTex: gl.getUniformLocation(headProg, 'u_headTex'),
      eyesTex: gl.getUniformLocation(headProg, 'u_eyesTex'),
      mouthTex: gl.getUniformLocation(headProg, 'u_mouthTex'),
      headRect: gl.getUniformLocation(headProg, 'u_headRect'),
      eyesRect: gl.getUniformLocation(headProg, 'u_eyesRect'),
      mouthRect: gl.getUniformLocation(headProg, 'u_mouthRect'),
      gaze: gl.getUniformLocation(headProg, 'u_gaze'),
      eyeOpen: gl.getUniformLocation(headProg, 'u_eyeOpen'),
      yawnStart: gl.getUniformLocation(headProg, 'u_yawnStart'),
      yawnPeak: gl.getUniformLocation(headProg, 'u_yawnPeak'),
      lickLip: gl.getUniformLocation(headProg, 'u_lickLip'),
      lickTongue: gl.getUniformLocation(headProg, 'u_lickTongue'),
      alpha: gl.getUniformLocation(headProg, 'u_alpha'),
    };

    // Create triangulated deformable meshes for every layer
    const meshes = {
      bg:            createGridMesh(gl, [0, 0, W, H], 1, 1),
      tasselBlue:    createGridMesh(gl, RECTS.tasselBlue, 3, 8),
      tasselRed:     createGridMesh(gl, RECTS.tasselRed, 3, 8),
      torso:         createGridMesh(gl, RECTS.torso, 12, 8),
      pawLeftRest:   createGridMesh(gl, RECTS.pawLeftRest, 6, 6),
      pawLeftRaised: createGridMesh(gl, RECTS.pawLeftRaised, 8, 8),
      pawRightRaised:createGridMesh(gl, RECTS.pawLeftRaised, 8, 8),
      earLeft:       createGridMesh(gl, RECTS.earLeft, 6, 6),
      earRight:      createGridMesh(gl, RECTS.earRight, 6, 6),
      head:          createGridMesh(gl, RECTS.head, 20, 16),
      prop:          createGridMesh(gl, RECTS.prop, 2, 2),
      tableFront:    createGridMesh(gl, RECTS.tableFront, 1, 1),
    };

    // Load all textures asynchronously
    const baseDir = options.baseUrl || 'media/rig/';
    const texFiles = {
      bg:            'bg-paper.jpg',
      tableFront:    'table-front.png',
      tasselBlue:    'tassel-blue.png',
      tasselRed:     'tassel-red.png',
      torso:         'cat-torso.png',
      torsoRightOpen:'cat-torso-right-open.png',
      torsoBothOpen: 'cat-torso-both-open.png',
      pawLeftRest:   'cat-paw-left-rest.png',
      pawLeftRaised: 'cat-paw-left-raised.png',
      earLeft:       'cat-ear-left.png',
      earRight:      'cat-ear-right.png',
      head:          'cat-head.png',
      exprEyes:      'expr-eyes.jpg',
      exprMouth:     'expr-mouth.jpg',
      propCompass:   'prop-compass.png',
      propOrb:       'prop-orb.png',
      propTarot:     'prop-tarot.png',
    };

    const textures = {};
    let loadedCount = 0;
    const totalCount = Object.keys(texFiles).length;
    let ready = false;
    const readyCallbacks = [];

    for (const [key, fname] of Object.entries(texFiles)) {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      textures[key] = tex;

      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        loadedCount++;
        if (loadedCount === totalCount) {
          ready = true;
          renderFrame();
          while (readyCallbacks.length) readyCallbacks.shift()();
        }
      };
      img.src = baseDir + fname;
    }

    // ── Rig State & Secondary Physics ───────────────────────────────────────
    let activeProp = 'compass';
    let running = false;
    let rafId = 0;
    let lastTs = 0;
    let simTime = 0;

    // Optional neutral lock / scroll pose / native HD prop-switch transition state
    let scrollPose = null;
    let propSwitch = null;
    let neutralMix = 0;
    let neutralTarget = 0;
    let neutralResolve = null;

    // Pointer / joystick subtle gaze target
    let pointerGazeX = 0;
    let pointerGazeY = 0;
    let pointerActive = 0;

    // Secondary physics oscillators (tassels + spring-smoothed head velocity)
    const phys = {
      tBlueAng: 0, tBlueVel: 0,
      tRedAng: 0,  tRedVel: 0,
      earLTwitch: 0, earLVel: 0,
      earRTwitch: 0, earRVel: 0,
      prevYaw: 0, prevPitch: 0,
    };

    // Current evaluated rig parameters (updated at 60fps)
    const state = {
      breath: 0,
      headYaw: 0,
      headPitch: 0,
      headRoll: 0,
      headYawVel: 0,
      headPitchVel: 0,
      headTx: 0,
      headTy: 0,
      earLDroop: 0,
      earRDroop: 0,
      eyeOpen: 1.0,
      gazeX: 0,
      gazeY: 0,
      jawOpen: 0,
      yawnStart: 0,
      yawnPeak: 0,
      lickLip: 0,
      lickTongue: 0,
      cheekPuff: 0,
      glassesSlip: 0,
      pawRaise: 0,      // 0 = resting on table, 1 = curled at mouth
      pawLickBob: 0,    // rhythmic dabbing stroke during paw lick
      catDuckY: 0,      // vertical duck offset behind teal tablecloth when fetching props under desk!
    };

    // ── Autonomous Organic Behavior Director (Blink / Gaze / Doze / Yawn / Lick) ──
    const actSequence = ['gaze', 'blink', 'doze', 'gaze', 'yawn', 'blink', 'lick'];
    let actSeqIdx = 0;
    let curAct = { name: 'idle', t: 0, dur: 1.4, gazeTx: 0, gazeTy: 0 };
    let nextBlinkIn = 2.1;
    let blinkT = -1;
    let blinkDouble = false;
    let nextEarTwitchIn = 3.2;

    function pickNextAct(forcedName) {
      const name = forcedName || actSequence[actSeqIdx++ % actSequence.length];
      if (name === 'gaze') {
        // Glance playfully at blue scroll, red scroll, or desk prop
        const targets = [
          [-0.75, -0.58], // look up-left at blue starry scroll
          [ 0.75, -0.58], // look up-right at red huangli scroll
          [ 0.0,   0.62], // glance down at desk prop
          [-0.55,  0.15], // gentle left look
          [ 0.55,  0.15], // gentle right look
        ];
        const pick = targets[Math.floor(Math.random() * targets.length)];
        curAct = { name: 'gaze', t: 0, dur: 2.9, gazeTx: pick[0], gazeTy: pick[1] };
      } else if (name === 'blink') {
        curAct = { name: 'idle', t: 0, dur: 1.6, gazeTx: 0, gazeTy: 0 };
        blinkT = 0;
        blinkDouble = Math.random() < 0.45;
      } else if (name === 'doze') {
        // Full 6.8s multi-stage doze-off with zero missing frames!
        curAct = { name: 'doze', t: 0, dur: 6.8, gazeTx: 0, gazeTy: 0 };
      } else if (name === 'yawn') {
        // Full 3.8s cozy yawn + pink tongue lip-lick!
        curAct = { name: 'yawn', t: 0, dur: 3.8, gazeTx: 0, gazeTy: 0 };
      } else if (name === 'lick') {
        // Full 4.2s curled paw-lick with 3 rhythmic tongue strokes!
        curAct = { name: 'lick', t: 0, dur: 4.2, gazeTx: 0, gazeTy: 0 };
      } else {
        curAct = { name: 'idle', t: 0, dur: 1.6, gazeTx: 0, gazeTy: 0 };
      }
    }

    function stepSimulation(dt) {
      dt = Math.min(dt, 0.05);
      simTime += dt;

      // Smoothly transition neutral lock if requested (before MP4 handoff)
      if (neutralMix !== neutralTarget) {
        const speed = 1.0 / 0.14;
        if (neutralMix < neutralTarget) neutralMix = Math.min(neutralTarget, neutralMix + dt * speed);
        else neutralMix = Math.max(neutralTarget, neutralMix - dt * speed);
        if (neutralMix === neutralTarget && neutralResolve) {
          const r = neutralResolve;
          neutralResolve = null;
          r();
        }
      }

      // 1. Secondary Pendulum Physics for Blue & Red Hanging Tassels
      const breezeL = Math.sin(simTime * 1.45) * 0.045 + Math.sin(simTime * 0.62 + 1.1) * 0.025;
      const breezeR = Math.sin(simTime * 1.32 + 1.7) * 0.045 + Math.sin(simTime * 0.58 + 2.8) * 0.025;
      phys.tBlueVel += ((breezeL - phys.tBlueAng) * 18.0 - phys.tBlueVel * 2.4) * dt;
      phys.tBlueAng += phys.tBlueVel * dt;
      phys.tRedVel  += ((breezeR - phys.tRedAng)  * 17.0 - phys.tRedVel  * 2.4) * dt;
      phys.tRedAng  += phys.tRedVel * dt;

      // 2. Ambient Ear Micro-Twitches
      nextEarTwitchIn -= dt;
      if (nextEarTwitchIn <= 0 && curAct.name !== 'doze') {
        nextEarTwitchIn = 2.8 + Math.random() * 3.8;
        if (Math.random() < 0.5) phys.earLVel += 4.2;
        else phys.earRVel += 4.2;
      }
      phys.earLVel += (-phys.earLTwitch * 110.0 - phys.earLVel * 11.0) * dt;
      phys.earLTwitch += phys.earLVel * dt;
      phys.earRVel += (-phys.earRTwitch * 110.0 - phys.earRVel * 11.0) * dt;
      phys.earRTwitch += phys.earRVel * dt;

      // 3. Natural Breathing Cycle (slows gently during deep doze)
      const breathFreq = curAct.name === 'doze' ? 1.18 : 1.68;
      const breath = 0.5 - 0.5 * Math.cos(simTime * breathFreq);

      // Default target pose values
      let headYaw = Math.sin(simTime * 0.42) * 0.022;
      let headPitch = Math.sin(simTime * 0.65) * 0.014;
      let headRoll = Math.sin(simTime * 0.36 + 0.8) * 0.018;
      let headTx = 0;
      let headTy = -breath * 3.2;
      let earLDroop = 0;
      let earRDroop = 0;
      let eyeOpen = 1.0;
      let gazeX = 0;
      let gazeY = 0;
      let jawOpen = 0;
      let yawnStart = 0;
      let yawnPeak = 0;
      let lickLip = 0;
      let lickTongue = 0;
      let cheekPuff = 0;
      let glassesSlip = 0;
      let pawRaise = 0;
      let pawLickBob = 0;

      // 4. Advance Current Signature Act
      curAct.t += dt;
      if (curAct.t >= curAct.dur) {
        pickNextAct();
      }
      const t = curAct.t;

      if (curAct.name === 'gaze') {
        const env = smoothstep(0.0, 0.55, t) * (1.0 - smoothstep(2.15, 2.9, t));
        gazeX = curAct.gazeTx * env;
        gazeY = curAct.gazeTy * env;
        headYaw += curAct.gazeTx * 0.14 * env;
        headPitch += curAct.gazeTy * 0.11 * env;
        headRoll += curAct.gazeTx * 0.045 * env;
        headTx += curAct.gazeTx * 4.5 * env;
        // Subtle curious ear perk on the side being looked toward
        earLDroop -= Math.max(0, -curAct.gazeTx) * 0.08 * env;
        earRDroop -= Math.max(0,  curAct.gazeTx) * 0.08 * env;
      } else if (curAct.name === 'doze') {
        // Multi-stage C1-continuous 60fps Doze-Off (ZERO missing frames, ZERO stage boundary pops!)
        if (t < 1.5) {
          // Stage 1: Getting drowsy — eyelids sink smoothly 1.0 -> 0.48, gentle forward nod
          const u = easeInOutSine(t / 1.5);
          eyeOpen = lerp(1.0, 0.48, u);
          headPitch += u * 0.095;
          headTy += u * 5.0;
          earLDroop += u * 0.045;
          earRDroop += u * 0.045;
        } else if (t < 2.9) {
          // Stage 2: First micro-nod (0.48 -> 0.16 -> 0.50), exact continuity at t=1.5 and t=2.9!
          const lt = (t - 1.5) / 1.4;
          const nod1 = Math.sin(lt * Math.PI);
          if (lt <= 0.55) {
            eyeOpen = lerp(0.48, 0.16, easeInOutSine(lt / 0.55));
          } else {
            eyeOpen = lerp(0.16, 0.50, easeInOutSine((lt - 0.55) / 0.45));
          }
          headPitch += 0.095 + nod1 * 0.085;
          headRoll += nod1 * 0.035;
          headTy += 5.0 + nod1 * 7.0;
          earLDroop += 0.045 + nod1 * 0.03;
          earRDroop += 0.045 + nod1 * 0.03;
        } else if (t < 5.45) {
          // Stage 3: Smooth surrender into deep sleep + slow breathing drift (exact match at t=2.9 & t=5.45!)
          const lt = (t - 2.9) / 2.55;
          const sink = smoothstep(0.0, 0.36, lt);
          const deepDrift = Math.sin(lt * Math.PI * 2.0) * 0.02 * sink;
          eyeOpen = lerp(0.50, 0.0, smoothstep(0.0, 0.30, lt));
          headPitch += lerp(0.095, 0.195, sink) + deepDrift;
          headRoll += lerp(0.0, 0.065, sink) + deepDrift * 0.45;
          headTy += lerp(5.0, 16.0, sink) + Math.sin(lt * Math.PI * 2.0) * 2.0 * sink;
          earLDroop += lerp(0.045, 0.095, sink);
          earRDroop += lerp(0.045, 0.095, sink);
        } else {
          // Stage 4: Startled snap-awake with smooth spring overshoot & alert settle!
          const lt = (t - 5.45) / 1.35;
          const snap = easeOutCubic(clamp(lt / 0.34, 0, 1));
          const overshoot = Math.sin(clamp((lt - 0.10) / 0.50, 0, 1) * Math.PI) * 0.055;
          eyeOpen = smoothstep(0.04, 0.24, lt);
          headPitch += lerp(0.195, 0.0, snap) - overshoot;
          headRoll += lerp(0.065, 0.0, snap) + Math.sin(lt * Math.PI * 2.0) * 0.022 * (1 - lt);
          headTy += lerp(16.0, 0.0, snap) - overshoot * 28.0;
          earLDroop += lerp(0.095, 0.0, snap) - overshoot * 0.55;
          earRDroop += lerp(0.095, 0.0, snap) - overshoot * 0.55;
          if (lt > 0.05 && lt < 0.09) {
            phys.earLVel += 1.6;
            phys.earRVel += 1.6;
          }
        }
      } else if (curAct.name === 'yawn') {
        // Full C1-continuous 60fps Yawn + Pink Tongue Lip-Lick (crisp mouth opening, zero double-lip ghost!)
        if (t < 0.65) {
          const u = easeInOutSine(t / 0.65);
          eyeOpen = lerp(1.0, 0.0, u);
          headPitch -= u * 0.085;
          headTy -= u * 3.5;
          jawOpen = u * 0.45;
          yawnStart = smoothstep(0.18, 0.58, u);
          earLDroop += u * 0.055;
          earRDroop += u * 0.055;
          cheekPuff = u * 0.32;
        } else if (t < 1.95) {
          const lt = (t - 0.65) / 1.30;
          const openUp = smoothstep(0.0, 0.24, lt);
          const closeDn = 1.0 - smoothstep(0.72, 1.0, lt);
          const peak = openUp * closeDn;
          eyeOpen = 0.0;
          headPitch -= 0.085 + peak * 0.045;
          headTy -= 3.5 + peak * 3.0;
          jawOpen = 0.45 + peak * 0.55;
          yawnStart = 1.0 - smoothstep(0.15, 0.75, peak);
          yawnPeak = smoothstep(0.08, 0.88, peak);
          earLDroop += 0.055 + peak * 0.05;
          earRDroop += 0.055 + peak * 0.05;
          cheekPuff = 0.32 + peak * 0.50;
        } else if (t < 2.45) {
          const u = easeInOutSine((t - 1.95) / 0.50);
          eyeOpen = lerp(0.0, 0.12, u);
          headPitch -= lerp(0.085, 0.0, u);
          headTy -= lerp(3.5, 0.0, u);
          jawOpen = lerp(0.45, 0.0, u);
          yawnStart = 1.0 - smoothstep(0.28, 0.72, u);
          earLDroop += lerp(0.055, 0.0, u);
          earRDroop += lerp(0.055, 0.0, u);
          cheekPuff = lerp(0.32, 0.0, u);
        } else if (t < 3.35) {
          const lt = (t - 2.45) / 0.90;
          const lickEnv = Math.sin(lt * Math.PI);
          eyeOpen = lt < 0.35
            ? lerp(0.12, 0.0, easeInOutSine(lt / 0.35))
            : lerp(0.0, 0.55, smoothstep(0.60, 1.0, lt));
          lickLip = smoothstep(0.06, 0.30, lt) * (1.0 - smoothstep(0.70, 0.96, lt));
          headRoll += lickEnv * 0.032;
          cheekPuff = lickEnv * 0.20;
        } else {
          const u = easeInOutSine((t - 3.35) / 0.45);
          eyeOpen = lerp(0.55, 1.0, u);
        }
      } else if (curAct.name === 'lick') {
        // Full C1-continuous 60fps Curled Paw Lick (paw kisses right below pink tongue, never touches nose/glasses!)
        if (t < 0.78) {
          const u = easeInOutSine(t / 0.78);
          pawRaise = u;
          headYaw -= u * 0.085;
          headPitch += u * 0.075;
          headRoll -= u * 0.045;
          headTx -= u * 4.0;
          headTy += u * 3.5;
          eyeOpen = lerp(1.0, 0.0, smoothstep(0.15, 0.95, u));
          earLDroop += u * 0.035;
          earRDroop += u * 0.045;
        } else if (t < 3.25) {
          const lt = (t - 0.78) / 2.47;
          const stroke = 0.5 - 0.5 * Math.cos(lt * Math.PI * 6.0); // 0 -> 1 -> 0 (3 full smooth cycles!)
          pawRaise = 1.0;
          pawLickBob = stroke;
          lickTongue = smoothstep(0.05, 0.85, stroke);
          headYaw -= 0.085 - stroke * 0.015;
          headPitch += 0.075 + stroke * 0.032;
          headRoll -= 0.045 + stroke * 0.014;
          headTx -= 4.0;
          headTy += 3.5 + stroke * 2.8;
          eyeOpen = 0.0;
          earLDroop += 0.035 + stroke * 0.02;
          earRDroop += 0.045 + stroke * 0.02;
          cheekPuff = stroke * 0.14;
        } else {
          const u = easeInOutSine((t - 3.25) / 0.95);
          pawRaise = 1.0 - u;
          headYaw -= (1.0 - u) * 0.085;
          headPitch += (1.0 - u) * 0.075;
          headRoll -= (1.0 - u) * 0.045;
          headTx -= (1.0 - u) * 4.0;
          headTy += (1.0 - u) * 3.5;
          eyeOpen = smoothstep(0.12, 0.92, u);
          earLDroop += (1.0 - u) * 0.035;
          earRDroop += (1.0 - u) * 0.045;
        }
      }

      // 5. Independent Spontaneous Blink (only when eyes are currently open)
      if (curAct.name === 'idle' || curAct.name === 'gaze') {
        nextBlinkIn -= dt;
        if (nextBlinkIn <= 0 && blinkT < 0) {
          blinkT = 0;
          blinkDouble = Math.random() < 0.28;
          nextBlinkIn = 2.6 + Math.random() * 3.4;
        }
      }
      if (blinkT >= 0) {
        blinkT += dt;
        const bDur = 0.21;
        if (blinkT < bDur) {
          const p = blinkT / bDur;
          const bOpen = p < 0.45 ? 1.0 - smoothstep(0, 0.45, p) : smoothstep(0.45, 1.0, p);
          eyeOpen = Math.min(eyeOpen, bOpen);
        } else if (blinkDouble && blinkT < bDur * 2.15) {
          const p2 = (blinkT - bDur * 1.15) / bDur;
          if (p2 > 0 && p2 < 1) {
            const bOpen2 = p2 < 0.45 ? 1.0 - smoothstep(0, 0.45, p2) : smoothstep(0.45, 1.0, p2);
            eyeOpen = Math.min(eyeOpen, bOpen2);
          }
        } else {
          blinkT = -1;
        }
      }

      // 6. Subtle Pointer / Joystick Gaze Tracking (blended softly when eyes are open)
      if (pointerActive > 0.001 && curAct.name !== 'doze' && curAct.name !== 'yawn' && curAct.name !== 'lick') {
        const pw = pointerActive * 0.65;
        gazeX = lerp(gazeX, pointerGazeX, pw);
        gazeY = lerp(gazeY, pointerGazeY, pw);
        headYaw += pointerGazeX * 0.095 * pw;
        headPitch += pointerGazeY * 0.075 * pw;
        headRoll += pointerGazeX * 0.028 * pw;
      }
      pointerActive = Math.max(0, pointerActive - dt * 0.35);

      // 7. Apply neutralMix (smoothly returns to exact pixel-locked neutral for MP4 handoff!)
      const live = 1.0 - neutralMix;
      const targetYaw = headYaw * live;
      const targetPitch = headPitch * live;
      state.headYawVel = (targetYaw - phys.prevYaw) / Math.max(dt, 0.008);
      state.headPitchVel = (targetPitch - phys.prevPitch) / Math.max(dt, 0.008);
      phys.prevYaw = targetYaw;
      phys.prevPitch = targetPitch;

      state.breath = breath * live;
      state.headYaw = targetYaw;
      state.headPitch = targetPitch;
      state.headRoll = headRoll * live;
      state.headTx = headTx * live;
      state.headTy = headTy * live;
      state.earLDroop = earLDroop * live;
      state.earRDroop = earRDroop * live;
      state.eyeOpen = lerp(1.0, eyeOpen, live);
      state.gazeX = clamp(gazeX * live, -1, 1);
      state.gazeY = clamp(gazeY * live, -1, 1);
      state.jawOpen = jawOpen * live;
      state.yawnStart = yawnStart * live;
      state.yawnPeak = yawnPeak * live;
      state.lickLip = lickLip * live;
      state.lickTongue = lickTongue * live;
      state.cheekPuff = cheekPuff * live;
      state.glassesSlip = glassesSlip * live;
      state.pawRaise = pawRaise * live;
      state.pawLickBob = pawLickBob * live;
    }

    // ── Deform All Layered Meshes From the 34-Joint Skeletal State ──────────
    function updateMeshes() {
      // 1. Tassel Blue & Red (2-joint curved pendulum bend!)
      updateTasselMesh(meshes.tasselBlue, 287, 122, phys.tBlueAng * (1 - neutralMix));
      updateTasselMesh(meshes.tasselRed,  864, 122, phys.tRedAng  * (1 - neutralMix));

      // 2. Torso (spine/chest breathing heave, anchored cleanly at bottom tablecloth rim!)
      {
        const m = meshes.torso;
        const b = state.breath;
        const yawnPuff = state.yawnPeak * 0.85;
        for (let i = 0; i < m.vCount; i++) {
          const rx = m.restPos[i * 2];
          const ry = m.restPos[i * 2 + 1];
          // Pin bottom line (y >= 746) firmly onto the tablecloth so paws/table never float!
          const upperW = smoothstep(748, 560, ry);
          const dx = (rx - 576) * (0.014 * b + 0.018 * yawnPuff) * upperW;
          const dy = -(5.0 * b + 6.5 * yawnPuff) * upperW;
          // Follow head lateral shift gently near neck + vertical duck behind table (slight shoulder tuck behind rim!)
          const neckW = smoothstep(690, 555, ry);
          const duckTuck = 1.0 - smoothstep(10, 140, state.catDuckY) * 0.08;
          m.curPos[i * 2] = 576.0 + (rx - 576.0 + dx) * duckTuck + state.headTx * 0.35 * neckW;
          m.curPos[i * 2 + 1] = ry + dy + state.headTy * 0.25 * neckW + state.catDuckY;
        }
        uploadMeshPos(m);
      }

      // 3. Left Resting Paw (lifts cleanly off table into curled-paw handoff zone above compass!)
      {
        const m = meshes.pawLeftRest;
        const lift = scrollPose
          ? (scrollPose.color === 'blue' ? smoothstep(0.0, 0.34, scrollPose.armLift) : 0.0)
          : smoothstep(0.0, 0.42, state.pawRaise);
        const pivX = 352, pivY = 696;
        const ang = -lift * 0.34;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        for (let i = 0; i < m.vCount; i++) {
          const rx = m.restPos[i * 2] - pivX;
          const ry = m.restPos[i * 2 + 1] - pivY;
          m.curPos[i * 2]     = pivX + rx * ca - ry * sa + lift * 14;
          m.curPos[i * 2 + 1] = pivY + rx * sa + ry * ca - lift * 42 + state.catDuckY;
        }
        uploadMeshPos(m);
      }

      // 4. Raised Forearm(s) (lick-paw arc, scroll-pull IK, OR swipe/two-paw prop cradle!)
      {
        const m = meshes.pawLeftRaised;
        if (scrollPose) {
          const isRed = scrollPose.color === 'red';
          const shX = (isRed ? (W - 358) : 358) + state.headTx * 0.35;
          const shY = 708 + state.headTy * 0.25;
          const tvx = scrollPose.pawX - shX;
          const tvy = scrollPose.pawY - shY;
          const tLen = Math.max(120, Math.hypot(tvx, tvy));
          const tx = tvx / tLen;
          const ty = tvy / tLen;
          const nx = -ty;
          const ny = tx;
          const scaleAlong = clamp(tLen / 240.42, 0.88, 1.44);
          const scalePerp = lerp(1.0, 0.90, clamp((scaleAlong - 1.0) / 0.44, 0, 1));
          const SQRT1_2 = 0.70710678;
          for (let i = 0; i < m.vCount; i++) {
            const dx = m.restPos[i * 2] - 375.0;
            const dy = m.restPos[i * 2 + 1] - 745.0;
            const along = (dx - dy) * SQRT1_2;
            const perp = (dx + dy) * SQRT1_2 * (isRed ? -1.0 : 1.0);
            m.curPos[i * 2]     = shX + (along * scaleAlong) * tx + (perp * scalePerp) * nx;
            m.curPos[i * 2 + 1] = shY + (along * scaleAlong) * ty + (perp * scalePerp) * ny;
          }
        } else if (propSwitch && propSwitch.pawMode === 'swipe') {
          // Swipe paw horizontally across table from left -> right to bat old prop off the desk!
          const sp = propSwitch.swipeP; // 0..1
          const shX = 358, shY = 736;
          const ang = lerp(-0.14, 0.56, sp);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const tx = lerp(-12, 118, sp);
          const ty = lerp(12, 74, sp) - Math.sin(sp * Math.PI) * 24;
          for (let i = 0; i < m.vCount; i++) {
            const rx = (m.restPos[i * 2] - shX) * 1.04;
            const ry = (m.restPos[i * 2 + 1] - shY) * 1.04;
            const armW = smoothstep(744, 668, m.restPos[i * 2 + 1]);
            m.curPos[i * 2]     = shX + rx * ca - ry * sa + tx * armW;
            m.curPos[i * 2 + 1] = shY + rx * sa + ry * ca + ty * armW + state.catDuckY;
          }
        } else if (propSwitch && propSwitch.pawMode === 'hold') {
          // Two-paw cradle holding the fetched prop cleanly on left & right sides!
          const py = propSwitch.holdY;
          const spread = propSwitch.holdSpread; // extra horizontal offset from prop sides
          const pawOffY = propSwitch.pawOffY || 0;
          const pivX = 532, pivY = 602; // white paw tip position in cat-paw-left-raised.png
          const targetLx = 576 - spread;
          const targetLy = 720 + py + pawOffY;
          const dxL = targetLx - pivX;
          const dyL = targetLy - pivY;
          const rot = 0.22;
          const ca = Math.cos(rot), sa = Math.sin(rot);
          for (let i = 0; i < m.vCount; i++) {
            const rx = (m.restPos[i * 2] - pivX) * 0.94;
            const ry = (m.restPos[i * 2 + 1] - pivY) * 0.94;
            m.curPos[i * 2]     = pivX + dxL + (rx * ca - ry * sa);
            m.curPos[i * 2 + 1] = pivY + dyL + (rx * sa + ry * ca);
          }
          // Mirror cleanly for Right Holding Paw (symmetric across x = 576)!
          const mr = meshes.pawRightRaised;
          for (let i = 0; i < mr.vCount; i++) {
            mr.curPos[i * 2]     = W - m.curPos[i * 2];
            mr.curPos[i * 2 + 1] = m.curPos[i * 2 + 1];
          }
          uploadMeshPos(mr);
        } else {
          const r = state.pawRaise;
          const bob = state.pawLickBob;
          const shX = 358, shY = 736;
          const approach = 1.0 - smoothstep(0.24, 1.0, r);
          const ang = approach * 0.24 - bob * 0.045;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          // Starts cleanly above the compass rim (no overlap/ghosting over desk prop!) and kisses pink tongue at r=1.0
          const tx = -approach * 18 - 4.0 + bob * 3.5;
          const ty = approach * 40 + 18.0 - bob * 5.5;
          const sc = 1.0 - approach * 0.03 + bob * 0.012;
          for (let i = 0; i < m.vCount; i++) {
            const rx = (m.restPos[i * 2] - shX) * sc;
            const ry = (m.restPos[i * 2 + 1] - shY) * sc;
            const armW = smoothstep(744, 676, m.restPos[i * 2 + 1]);
            const wx = shX + rx * ca - ry * sa + tx * armW;
            const wy = shY + rx * sa + ry * ca + ty * armW - state.breath * 2.5 * (1 - armW);
            m.curPos[i * 2] = wx;
            m.curPos[i * 2 + 1] = wy + state.catDuckY;
          }
        }
        uploadMeshPos(m);
      }

      // 5. Left & Right Ears (3-joint bend parented to 2.5D head transform!)
      updateEarMesh(meshes.earLeft,  442, 354, -1, state.earLDroop, phys.earLTwitch * (1 - neutralMix));
      updateEarMesh(meshes.earRight, 712, 350, +1, state.earRDroop, phys.earRTwitch * (1 - neutralMix));

      // 6. Head (20x16 2.5D spherical projection + jaw drop + cheek/whisker inertia + vertical duck!)
      {
        const m = meshes.head;
        for (let i = 0; i < m.vCount; i++) {
          const [wx, wy] = projectHeadPoint(m.restPos[i * 2], m.restPos[i * 2 + 1], state);
          m.curPos[i * 2] = wx;
          m.curPos[i * 2 + 1] = wy + state.catDuckY;
        }
        uploadMeshPos(m);
      }
    }

    function updateTasselMesh(m, pivX, pivY, angle) {
      for (let i = 0; i < m.vCount; i++) {
        const rx = m.restPos[i * 2];
        const ry = m.restPos[i * 2 + 1];
        const t = clamp((ry - pivY) / 96.0, 0, 1);
        // 2-joint silk curve: lower threads lag slightly into a graceful S-bend
        const localAng = angle * (0.65 + 0.55 * t);
        const ca = Math.cos(localAng), sa = Math.sin(localAng);
        const dx = rx - pivX;
        const dy = ry - pivY;
        m.curPos[i * 2]     = pivX + dx * ca - dy * sa;
        m.curPos[i * 2 + 1] = pivY + dx * sa + dy * ca;
      }
      uploadMeshPos(m);
    }

    function updateEarMesh(m, baseX, baseY, sideSign, droop, twitch) {
      // Rigid-base + soft-tip 3-joint ear bend anchored cleanly onto the projected ear base on the skull crown!
      // Prevents the spherical dome clamp from ever squashing ear tips during deep nodding!
      const [ancX, ancY] = projectHeadPoint(baseX, baseY, state);
      const totalRot = state.headRoll + sideSign * (droop + twitch * 0.14);
      // Subtle 3D foreshortening when nodding forward (ears tip gently forward/down cleanly without clipping!)
      const pitchScaleY = 1.0 - Math.max(0, state.headPitch) * 0.28;
      const yawScaleX = 1.0 - sideSign * state.headYaw * 0.22;
      for (let i = 0; i < m.vCount; i++) {
        const rx = m.restPos[i * 2] - baseX;
        const ry = m.restPos[i * 2 + 1] - baseY;
        const dist = Math.hypot(rx, ry);
        const tipW = smoothstep(12, 92, dist);
        const a = totalRot * (0.55 + 0.55 * tipW);
        const ca = Math.cos(a), sa = Math.sin(a);
        const sx = rx * yawScaleX;
        const sy = ry * pitchScaleY;
        m.curPos[i * 2]     = ancX + (sx * ca - sy * sa) - state.headYaw * 14.0 * tipW;
        m.curPos[i * 2 + 1] = ancY + (sx * sa + sy * ca) + state.headPitch * 22.0 * tipW + state.catDuckY;
      }
      uploadMeshPos(m);
    }

    function updatePropMeshTransform(tx, ty, sx, sy, rotRad) {
      const m = meshes.prop;
      const pivX = 576.0, pivY = 756.0;
      const ca = Math.cos(rotRad), sa = Math.sin(rotRad);
      for (let i = 0; i < m.vCount; i++) {
        const dx = (m.restPos[i * 2] - pivX) * sx;
        const dy = (m.restPos[i * 2 + 1] - pivY) * sy;
        m.curPos[i * 2]     = pivX + tx + (dx * ca - dy * sa);
        m.curPos[i * 2 + 1] = pivY + ty + (dx * sa + dy * ca);
      }
      uploadMeshPos(m);
    }

    function getPropTexture(id) {
      if (id === 'orb') return textures.propOrb;
      if (id === 'tarot') return textures.propTarot;
      return textures.propCompass;
    }

    function uploadMeshPos(m) {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, m.curPos);
    }

    function drawStandardMesh(m, tex, alpha = 1.0) {
      if (alpha <= 0.002) return;
      gl.useProgram(meshProg);
      gl.uniform2f(meshLoc.res, W, H);
      gl.uniform1f(meshLoc.alpha, alpha);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(meshLoc.tex, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
      gl.enableVertexAttribArray(meshLoc.pos);
      gl.vertexAttribPointer(meshLoc.pos, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, m.uvBuf);
      gl.enableVertexAttribArray(meshLoc.uv);
      gl.vertexAttribPointer(meshLoc.uv, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idxBuf);
      gl.drawElements(gl.TRIANGLES, m.idxCount, gl.UNSIGNED_SHORT, 0);
    }

    function drawHeadMesh() {
      const m = meshes.head;
      gl.useProgram(headProg);
      gl.uniform2f(headLoc.res, W, H);
      gl.uniform4fv(headLoc.headRect, RECTS.head);
      gl.uniform4fv(headLoc.eyesRect, RECTS.exprEyes);
      gl.uniform4fv(headLoc.mouthRect, RECTS.exprMouth);
      gl.uniform2f(headLoc.gaze, state.gazeX, state.gazeY);
      gl.uniform1f(headLoc.eyeOpen, state.eyeOpen);
      gl.uniform1f(headLoc.yawnStart, state.yawnStart);
      gl.uniform1f(headLoc.yawnPeak, state.yawnPeak);
      gl.uniform1f(headLoc.lickLip, state.lickLip);
      gl.uniform1f(headLoc.lickTongue, state.lickTongue);
      gl.uniform1f(headLoc.alpha, 1.0);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures.head);
      gl.uniform1i(headLoc.headTex, 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures.exprEyes);
      gl.uniform1i(headLoc.eyesTex, 1);

      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, textures.exprMouth);
      gl.uniform1i(headLoc.mouthTex, 2);

      gl.bindBuffer(gl.ARRAY_BUFFER, m.posBuf);
      gl.enableVertexAttribArray(headLoc.pos);
      gl.vertexAttribPointer(headLoc.pos, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, m.uvBuf);
      gl.enableVertexAttribArray(headLoc.uv);
      gl.vertexAttribPointer(headLoc.uv, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idxBuf);
      gl.drawElements(gl.TRIANGLES, m.idxCount, gl.UNSIGNED_SHORT, 0);
    }

    function renderFrame() {
      if (!ready) return;
      updateMeshes();

      gl.viewport(0, 0, W, H);
      gl.clearColor(0.96, 0.94, 0.90, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      // Exact back-to-front painter's order matching home-dual-scrolls.jpg!
      drawStandardMesh(meshes.bg, textures.bg, 1.0);
      const tBlueA = (scrollPose && scrollPose.color === 'blue' && scrollPose.hideTassel) ? 0.0 : 1.0;
      const tRedA  = (scrollPose && scrollPose.color === 'red'  && scrollPose.hideTassel) ? 0.0 : 1.0;
      drawStandardMesh(meshes.tasselBlue, textures.tasselBlue, tBlueA);
      drawStandardMesh(meshes.tasselRed, textures.tasselRed, tRedA);

      const useRightOpenTorso = !!(scrollPose && scrollPose.color === 'red' && scrollPose.armLift > 0.14);
      const useBothOpenTorso = !!(propSwitch && propSwitch.bothOpen);
      const torsoTex = useBothOpenTorso
        ? textures.torsoBothOpen
        : (useRightOpenTorso ? textures.torsoRightOpen : textures.torso);
      drawStandardMesh(meshes.torso, torsoTex, 1.0);

      // Spine-style crisp forelimb attachment swap (zero ghost overlap over desk prop!)
      let restAlpha;
      let raisedAlpha;
      let rightRaisedAlpha = 0.0;
      if (scrollPose) {
        restAlpha = scrollPose.color === 'blue' ? (1.0 - smoothstep(0.10, 0.28, scrollPose.armLift)) : 1.0;
        raisedAlpha = smoothstep(0.14, 0.34, scrollPose.armLift);
      } else if (propSwitch) {
        restAlpha = propSwitch.restAlpha;
        raisedAlpha = propSwitch.raisedLAlpha;
        rightRaisedAlpha = propSwitch.raisedRAlpha;
      } else {
        restAlpha = 1.0 - smoothstep(0.22, 0.38, state.pawRaise);
        raisedAlpha = smoothstep(0.26, 0.44, state.pawRaise);
      }
      drawStandardMesh(meshes.pawLeftRest, textures.pawLeftRest, restAlpha);

      // Ears sit cleanly behind the head crown
      drawStandardMesh(meshes.earLeft, textures.earLeft, 1.0);
      drawStandardMesh(meshes.earRight, textures.earRight, 1.0);

      // Unified 2.5D spherical head with live gaze, eyelid curtain, and mouth expressions
      drawHeadMesh();

      // During native HD 4-phase prop-switch:
      // - When ducking behind / rising from under the table, draw foreground teal tablecloth (`table-front.png`)
      //   IN FRONT of the ducking cat body so the cat physically ducks down behind the table rim!
      if (propSwitch) {
        const { propTexId, propTx, propTy, propSx, propSy, propRot, propAlpha, propBehindTable, tableAlpha } = propSwitch;
        if (propBehindTable && propAlpha > 0.002) {
          updatePropMeshTransform(propTx, propTy, propSx, propSy, propRot);
          drawStandardMesh(meshes.prop, getPropTexture(propTexId), propAlpha);
          drawStandardMesh(meshes.pawLeftRaised, textures.pawLeftRaised, raisedAlpha);
          drawStandardMesh(meshes.pawRightRaised, textures.pawLeftRaised, rightRaisedAlpha);
        }
        if (tableAlpha > 0.002) {
          drawStandardMesh(meshes.tableFront, textures.tableFront, tableAlpha);
        }
        if (!propBehindTable) {
          if (propAlpha > 0.002) {
            updatePropMeshTransform(propTx, propTy, propSx, propSy, propRot);
            drawStandardMesh(meshes.prop, getPropTexture(propTexId), propAlpha);
          }
          drawStandardMesh(meshes.pawLeftRaised, textures.pawLeftRaised, raisedAlpha);
          drawStandardMesh(meshes.pawRightRaised, textures.pawLeftRaised, rightRaisedAlpha);
        }
      } else {
        updatePropMeshTransform(0, 0, 1, 1, 0);
        drawStandardMesh(meshes.prop, getPropTexture(activeProp), 1.0);
        drawStandardMesh(meshes.pawLeftRaised, textures.pawLeftRaised, raisedAlpha);
      }
    }

    function loop(ts) {
      if (!running) return;
      const dt = lastTs ? (ts - lastTs) / 1000 : 1 / 60;
      lastTs = ts;
      stepSimulation(dt);
      renderFrame();
      rafId = requestAnimationFrame(loop);
    }

    return {
      onReady(fn) {
        if (ready) fn();
        else readyCallbacks.push(fn);
      },
      isReady() { return ready; },
      start() {
        neutralTarget = 0;
        if (running) return;
        running = true;
        lastTs = 0;
        rafId = requestAnimationFrame(loop);
      },
      pause() {
        running = false;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      },
      setProp(modeId) {
        activeProp = modeId || 'compass';
        if (ready && !running) renderFrame();
      },
      nudgeTassel(side, strength = 0.85) {
        if (side === 'blue') phys.tBlueVel += strength;
        else if (side === 'red') phys.tRedVel += strength;
      },
      setPointerGaze(nx, ny) {
        pointerGazeX = clamp(nx, -1, 1);
        pointerGazeY = clamp(ny, -1, 1);
        pointerActive = 1.0;
      },
      triggerAct(name) {
        neutralTarget = 0;
        neutralMix = 0;
        pickNextAct(name);
      },
      // Deterministic single-frame render at exact (actName, tSec) for frame-by-frame visual QA
      renderAt(actName, tSec, extra = {}) {
        neutralTarget = 0;
        neutralMix = 0;
        blinkT = -1;
        nextBlinkIn = 99;
        nextEarTwitchIn = 99;
        pointerActive = 0;
        phys.earLTwitch = 0; phys.earLVel = 0;
        phys.earRTwitch = 0; phys.earRVel = 0;
        phys.prevYaw = 0; phys.prevPitch = 0;
        if (actName === 'gaze') {
          curAct = { name: 'gaze', t: Math.max(0, tSec - 0.016), dur: 99, gazeTx: extra.gx ?? -0.8, gazeTy: extra.gy ?? -0.6 };
        } else if (actName === 'blink') {
          curAct = { name: 'idle', t: 0, dur: 99, gazeTx: 0, gazeTy: 0 };
          blinkT = Math.max(0, tSec - 0.016);
          blinkDouble = false;
        } else {
          curAct = { name: actName, t: Math.max(0, tSec - 0.016), dur: 99, gazeTx: 0, gazeTy: 0 };
        }
        simTime = tSec;
        stepSimulation(0.016);
        renderFrame();
      },
      // Smoothly ease all 34 joints back to exact pixel-neutral pose before MP4 transition handoff
      easeToNeutral() {
        if (!running || !ready) {
          neutralMix = 1;
          neutralTarget = 1;
          return Promise.resolve();
        }
        neutralTarget = 1;
        if (neutralMix >= 0.999) return Promise.resolve();
        return new Promise(res => {
          neutralResolve = res;
          // Safety fallback in case tab throttles rAF
          setTimeout(() => {
            if (neutralResolve === res) {
              neutralMix = 1;
              neutralResolve = null;
              renderFrame();
              res();
            }
          }, 180);
        });
      },
      renderScrollPose(pose) {
        if (!ready) return;
        scrollPose = pose;
        neutralMix = 0;
        neutralTarget = 0;
        state.breath = pose.breath || 0;
        state.headYaw = pose.headYaw || 0;
        state.headPitch = pose.headPitch || 0;
        state.headRoll = pose.headRoll || 0;
        state.headTx = pose.headTx || 0;
        state.headTy = pose.headTy || 0;
        state.earLDroop = pose.earLDroop || 0;
        state.earRDroop = pose.earRDroop || 0;
        state.eyeOpen = pose.eyeOpen != null ? pose.eyeOpen : 1.0;
        state.gazeX = clamp(pose.gazeX || 0, -1, 1);
        state.gazeY = clamp(pose.gazeY || 0, -1, 1);
        state.jawOpen = 0;
        state.yawnStart = 0;
        state.yawnPeak = 0;
        state.lickLip = 0;
        state.lickTongue = 0;
        state.cheekPuff = 0;
        state.glassesSlip = 0;
        state.pawRaise = 0;
        state.pawLickBob = 0;
        phys.tBlueAng = pose.tBlueAng || 0;
        phys.tRedAng = pose.tRedAng || 0;
        phys.earLTwitch = 0;
        phys.earRTwitch = 0;
        renderFrame();
      },
      clearScrollPose(nudgeSide) {
        scrollPose = null;
        neutralMix = 0;
        neutralTarget = 0;
        if (nudgeSide === 'blue') phys.tBlueVel += 1.85;
        else if (nudgeSide === 'red') phys.tRedVel -= 1.85;
        if (ready) renderFrame();
      },
      // Native 1152x864 @ 60fps 4-Phase Cat Prop-Switch Choreography:
      //   1. Cat playfully swipes old prop off the right edge of the table with its paw
      //   2. Cat ducks down behind the teal tablecloth (only fluffy ear tips peeking!) & rummages
      //   3. Cat rises back up from under the table holding the new prop with BOTH paws & proud ^_^ smile
      //   4. Cat gently places the new prop down on the table and settles back to idle
      // ZERO 292x257 upscaled sprite-sheet blur — 100% locked native 1152x864 pixel resolution!
      renderPropSwitch(fromProp, toProp, t, dir = 1) {
        if (!ready) return;
        const u = clamp(t, 0, 1);
        activeProp = u >= 0.50 ? toProp : fromProp;
        neutralMix = 0;
        neutralTarget = 0;

        let catDuckY = 0;
        let headYaw = 0, headPitch = 0, headRoll = 0, headTx = 0, headTy = 0;
        let earLDroop = 0, earRDroop = 0;
        let eyeOpen = 1.0, gazeX = 0, gazeY = 0;
        let breath = 0;

        let pawMode = 'none';
        let swipeP = 0, holdY = 0, holdSpread = 86, pawOffY = 0;
        let restAlpha = 1.0, raisedLAlpha = 0.0, raisedRAlpha = 0.0;
        let bothOpen = false;
        let tableAlpha = 0.0;
        let propTexId = fromProp;
        let propTx = 0, propTy = 0, propSx = 1.0, propSy = 1.0, propRot = 0.0, propAlpha = 1.0;
        let propBehindTable = false;

        if (u < 0.28) {
          // ── PHASE 1 (0.00..0.28): Mischievous paw swipe bats old prop cleanly off the right edge! ──
          const p = u / 0.28;
          const env = Math.sin(p * Math.PI);
          pawMode = 'swipe';
          swipeP = smoothstep(0.06, 0.86, p);
          restAlpha = 1.0 - smoothstep(0.02, 0.14, p) * (1.0 - smoothstep(0.84, 0.98, p));
          raisedLAlpha = smoothstep(0.04, 0.16, p) * (1.0 - smoothstep(0.82, 0.98, p));
          // Prop sits until paw touches it at p=0.42, then tumbles & flies off right edge!
          const hit = clamp((p - 0.38) / 0.62, 0, 1);
          const hitEase = hit * hit * (1.6 - 0.6 * hit);
          propTexId = fromProp;
          propTx = hitEase * 560;
          propTy = -Math.sin(hit * Math.PI) * 52 + hit * hit * 110;
          propRot = hitEase * 0.58;
          propSx = propSy = lerp(1.0, 0.84, hit);
          propAlpha = 1.0 - smoothstep(0.72, 1.0, hit);

          headYaw = 0.16 * env;
          headPitch = 0.10 * env;
          headRoll = 0.05 * env;
          headTx = 8 * env;
          headTy = 5 * env;
          eyeOpen = lerp(1.0, 0.58, env); // mischievous narrowed squint!
          gazeX = lerp(0.1, 0.85, smoothstep(0.2, 0.9, p));
          gazeY = 0.52 * env;
          earLDroop = -0.04 * env;
          earRDroop = 0.03 * env;
        } else if (u < 0.54) {
          // ── PHASE 2 (0.28..0.54): Duck smoothly down behind teal tablecloth & rummage under desk! ──
          const p = (u - 0.28) / 0.26;
          const duckDown = smoothstep(0.0, 0.62, p);
          const rummage = smoothstep(0.50, 1.0, p);
          const wig = Math.sin((p - 0.50) * Math.PI * 5.0) * rummage;
          catDuckY = duckDown * 384.0 + Math.sin((p - 0.50) * Math.PI * 7.0) * 8.0 * rummage;
          tableAlpha = smoothstep(0.0, 0.18, p);
          propAlpha = 0.0;
          restAlpha = 1.0 - smoothstep(0.05, 0.35, p);
          bothOpen = p > 0.35;

          headPitch = 0.18 * duckDown;
          headRoll = wig * 0.07;
          headTx = wig * 16.0;
          eyeOpen = lerp(1.0, 0.18, smoothstep(0.18, 0.55, p));
          gazeY = 0.72 * duckDown;
          earLDroop = 0.06 * duckDown + wig * 0.06;
          earRDroop = 0.06 * duckDown - wig * 0.06;
        } else if (u < 0.86) {
          // ── PHASE 3 (0.54..0.86): Rise up from under table holding new prop with BOTH paws & proud ^_^ smile! ──
          const p = (u - 0.54) / 0.32;
          const rise = easeOutCubic(clamp(p / 0.64, 0, 1));
          const presentBob = Math.sin(clamp((p - 0.52) / 0.48, 0, 1) * Math.PI);
          catDuckY = lerp(384.0, 0.0, rise) - presentBob * 8.0;
          tableAlpha = 1.0;
          bothOpen = true;
          restAlpha = 0.0;

          pawMode = 'hold';
          const propEmergence = easeOutCubic(clamp(p / 0.70, 0, 1));
          holdY = lerp(190.0, -54.0, propEmergence) - presentBob * 10.0;
          holdSpread = toProp === 'orb' ? 76.0 : 92.0;
          pawOffY = toProp === 'orb' ? -24.0 : 22.0;
          raisedLAlpha = smoothstep(0.16, 0.34, p);
          raisedRAlpha = smoothstep(0.16, 0.34, p);

          propTexId = toProp;
          propTx = 0;
          propTy = holdY;
          propSx = propSy = lerp(0.90, 1.06, propEmergence) + presentBob * 0.025;
          propRot = Math.sin(p * Math.PI * 2.0) * 0.025;
          propAlpha = smoothstep(0.10, 0.28, p);
          // Physically emerge from behind teal tablecloth rim, then clear over rim cleanly!
          propBehindTable = p < 0.38;

          // Proud happy ^_^ closed-eye smile at presentation peak!
          const smileEnv = smoothstep(0.38, 0.62, p);
          eyeOpen = lerp(0.85, 0.0, smileEnv);
          headPitch = lerp(0.12, -0.05, rise) - presentBob * 0.04;
          headRoll = Math.sin(p * Math.PI * 2.0) * 0.035;
          headTy = -presentBob * 5.0;
          gazeY = lerp(0.55, 0.25, rise);
          earLDroop = -0.05 * smileEnv;
          earRDroop = -0.05 * smileEnv;
          breath = 0.32 * smileEnv;
        } else {
          // ── PHASE 4 (0.86..1.00): Gently place new prop onto table & return both paws to rest! ──
          const p = (u - 0.86) / 0.14;
          const place = smoothstep(0.0, 0.78, p);
          const cushion = Math.sin(clamp((p - 0.62) / 0.38, 0, 1) * Math.PI);
          catDuckY = 0;
          tableAlpha = 1.0 - smoothstep(0.35, 0.85, p);
          bothOpen = p < 0.58;
          restAlpha = smoothstep(0.42, 0.86, p);

          pawMode = 'hold';
          holdY = lerp(-54.0, 4.0, place);
          holdSpread = lerp(toProp === 'orb' ? 76.0 : 92.0, 128.0, place);
          pawOffY = toProp === 'orb' ? lerp(-24.0, 18.0, place) : 22.0;
          raisedLAlpha = 1.0 - smoothstep(0.34, 0.74, p);
          raisedRAlpha = 1.0 - smoothstep(0.34, 0.74, p);

          propTexId = toProp;
          propTx = 0;
          propTy = lerp(-54.0, 0.0, place);
          propSx = lerp(1.06, 1.0, place) + cushion * 0.035;
          propSy = lerp(1.06, 1.0, place) - cushion * 0.03;
          propRot = 0;
          propAlpha = 1.0;
          propBehindTable = false;

          // Eyes open happily back to warm alert amber!
          eyeOpen = smoothstep(0.15, 0.85, p);
          headPitch = lerp(-0.04, 0.0, p);
          gazeY = lerp(0.32, 0.0, p);
        }

        propSwitch = {
          fromProp, toProp, t: u, dir,
          pawMode, swipeP, holdY, holdSpread, pawOffY,
          restAlpha, raisedLAlpha, raisedRAlpha, bothOpen, tableAlpha,
          propTexId, propTx, propTy, propSx, propSy, propRot, propAlpha, propBehindTable,
        };

        state.catDuckY = catDuckY;
        state.breath = breath;
        state.headYaw = headYaw;
        state.headPitch = headPitch;
        state.headRoll = headRoll;
        state.headTx = headTx;
        state.headTy = headTy;
        state.earLDroop = earLDroop;
        state.earRDroop = earRDroop;
        state.eyeOpen = clamp(eyeOpen, 0, 1);
        state.gazeX = clamp(gazeX, -1, 1);
        state.gazeY = clamp(gazeY, -1, 1);
        state.jawOpen = 0;
        state.yawnStart = 0;
        state.yawnPeak = 0;
        state.lickLip = 0;
        state.lickTongue = 0;
        state.cheekPuff = 0;
        state.glassesSlip = 0;
        state.pawRaise = 0;
        state.pawLickBob = 0;
        phys.tBlueAng = Math.sin(u * Math.PI * 3.0) * 0.055;
        phys.tRedAng  = -Math.sin(u * Math.PI * 3.0) * 0.055;
        phys.earLTwitch = 0;
        phys.earRTwitch = 0;
        renderFrame();
      },
      clearPropSwitch(finalProp) {
        propSwitch = null;
        state.catDuckY = 0;
        if (finalProp) activeProp = finalProp;
        neutralMix = 0;
        neutralTarget = 0;
        phys.tBlueVel += 0.7;
        phys.tRedVel -= 0.7;
        if (ready) renderFrame();
      },
      getDebugState() {
        return { act: curAct.name, actT: +curAct.t.toFixed(2), ...state };
      },
    };
  }

  global.createCatRig25D = createCatRig25D;
})(window);
