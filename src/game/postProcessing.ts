import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { INACTIVE_WANTED_POST_FX, WantedPostFxState } from './wanted';

/**
 * Custom full-screen post-processing GLSL shader for Wanted Level 3+:
 * Applies a smooth radial crimson vignette around the viewport edges paired with
 * an organic high-tension screen flicker that intensifies as SFPD units close in.
 */
export const WantedPursuitPostShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uIntensity: { value: 0 },
    uVignette: { value: 0 },
    uFlickerAmp: { value: 0 },
    uFlickerRate: { value: 1.6 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uIntensity;
    uniform float uVignette;
    uniform float uFlickerAmp;
    uniform float uFlickerRate;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uIntensity <= 0.002) {
        gl_FragColor = base;
        return;
      }

      // Elliptical radial distance keeping the center 100% crisp for driving & aiming
      vec2 centered = (vUv - 0.5) * vec2(1.42, 1.24);
      float radial = length(centered);
      float edgeMask = smoothstep(0.36, 1.04, radial);
      float outerRim = smoothstep(0.58, 1.12, radial);

      // Dual-harmonic pursuit pulse + subtle irregular micro-flicker
      float primaryPulse = 0.5 + 0.5 * sin(uTime * uFlickerRate * 6.2831853);
      float harmonic = 0.5 + 0.5 * sin(uTime * (uFlickerRate * 2.7 + 3.1) * 6.2831853);
      float pulseWave = mix(primaryPulse, primaryPulse * harmonic, 0.45);
      float flicker = (pulseWave - 0.35) * uFlickerAmp;

      // Subtle dark crimson peripheral vignette + red police-alert edge glow
      vec3 darkCrimson = vec3(0.24, 0.015, 0.02);
      vec3 brightCrimson = vec3(0.76, 0.05, 0.06);
      float vignetteMix = clamp(edgeMask * (uVignette + flicker * 1.4), 0.0, 0.78);
      vec3 color = mix(base.rgb, darkCrimson, vignetteMix * 0.72);
      color += brightCrimson * outerRim * (0.14 * uIntensity + max(0.0, flicker) * 1.35);

      // Delicate full-screen tension flicker (kept subtle so gameplay remains sharp)
      float globalFlicker = 1.0 + (pulseWave - 0.5) * uFlickerAmp * 0.55;
      color *= globalFlicker;
      color.r += uIntensity * 0.028 * edgeMask;

      gl_FragColor = vec4(color, base.a);
    }
  `,
};

/**
 * Software-WebGL-safe single-pass overlay shader that renders the exact same
 * crimson vignette and screen flicker directly over the framebuffer without
 * multi-pass offscreen FBO copy overhead.
 */
function createOverlayShaderMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uVignette: { value: 0 },
      uFlickerAmp: { value: 0 },
      uFlickerRate: { value: 1.6 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uIntensity;
      uniform float uVignette;
      uniform float uFlickerAmp;
      uniform float uFlickerRate;
      varying vec2 vUv;

      void main() {
        if (uIntensity <= 0.002) discard;

        vec2 centered = (vUv - 0.5) * vec2(1.42, 1.24);
        float radial = length(centered);
        float edgeMask = smoothstep(0.36, 1.04, radial);
        float outerRim = smoothstep(0.58, 1.12, radial);

        float primaryPulse = 0.5 + 0.5 * sin(uTime * uFlickerRate * 6.2831853);
        float harmonic = 0.5 + 0.5 * sin(uTime * (uFlickerRate * 2.7 + 3.1) * 6.2831853);
        float pulseWave = mix(primaryPulse, primaryPulse * harmonic, 0.45);
        float flicker = (pulseWave - 0.35) * uFlickerAmp;

        vec3 crimson = mix(vec3(0.45, 0.02, 0.03), vec3(0.86, 0.07, 0.08), outerRim * pulseWave);
        float edgeAlpha = edgeMask * (uVignette * 0.72 + max(0.0, flicker) * 1.45);
        float screenFlickerAlpha = max(0.0, (pulseWave - 0.45)) * uFlickerAmp * 0.45;
        float alpha = clamp(edgeAlpha + screenFlickerAlpha, 0.0, 0.72);

        gl_FragColor = vec4(crimson, alpha);
      }
    `,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
}

export class WantedPostFxController {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;

  // GPU multi-pass EffectComposer pipeline
  private composer: EffectComposer | null = null;
  private wantedPass: ShaderPass | null = null;

  // Software-WebGL single-pass transparent screen quad pipeline
  private overlayScene: THREE.Scene | null = null;
  private overlayCamera: THREE.OrthographicCamera | null = null;
  private overlayMesh: THREE.Mesh | null = null;
  private overlayMat: THREE.ShaderMaterial | null = null;

  // Smoothly damped runtime effect state
  private intensity = 0;
  private vignette = 0;
  private flickerAmp = 0;
  private flickerRate = 1.6;

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    isSoftwareGl: boolean,
    width: number,
    height: number,
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl;

    if (!isSoftwareGl) {
      const composer = new EffectComposer(renderer);
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
      composer.addPass(new RenderPass(scene, camera));

      const wantedPass = new ShaderPass(WantedPursuitPostShader);
      composer.addPass(wantedPass);
      composer.addPass(new OutputPass());

      this.composer = composer;
      this.wantedPass = wantedPass;
    } else {
      const overlayScene = new THREE.Scene();
      const overlayCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      const overlayMat = createOverlayShaderMaterial();
      const overlayMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), overlayMat);
      overlayMesh.frustumCulled = false;
      overlayScene.add(overlayMesh);

      this.overlayScene = overlayScene;
      this.overlayCamera = overlayCamera;
      this.overlayMat = overlayMat;
      this.overlayMesh = overlayMesh;
    }
  }

  public update(dt: number, elapsedSec: number, target: WantedPostFxState = INACTIVE_WANTED_POST_FX): void {
    const rate = target.active ? 5.2 : 6.5;
    const alpha = 1 - Math.exp(-rate * dt);

    this.intensity += (target.targetIntensity - this.intensity) * alpha;
    this.vignette += (target.vignetteStrength - this.vignette) * alpha;
    this.flickerAmp += (target.flickerAmplitude - this.flickerAmp) * alpha;

    if (target.active) {
      this.flickerRate += (target.flickerRateHz - this.flickerRate) * alpha;
    }

    if (!target.active && this.intensity < 0.004) {
      this.intensity = 0;
      this.vignette = 0;
      this.flickerAmp = 0;
    }

    if (this.wantedPass) {
      const u = this.wantedPass.uniforms;
      u.uTime.value = elapsedSec;
      u.uIntensity.value = this.intensity;
      u.uVignette.value = this.vignette;
      u.uFlickerAmp.value = this.flickerAmp;
      u.uFlickerRate.value = this.flickerRate;
    } else if (this.overlayMat) {
      const u = this.overlayMat.uniforms;
      u.uTime.value = elapsedSec;
      u.uIntensity.value = this.intensity;
      u.uVignette.value = this.vignette;
      u.uFlickerAmp.value = this.flickerAmp;
      u.uFlickerRate.value = this.flickerRate;
    }
  }

  public isEffectActive(): boolean {
    return this.intensity > 0.004;
  }

  public getActiveIntensity(): number {
    return this.intensity;
  }

  public render(): void {
    if (!this.isEffectActive()) {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (!this.isSoftwareGl && this.composer) {
      this.composer.render();
      return;
    }

    // Software WebGL single-pass path: render scene then draw lightweight crimson vignette quad
    this.renderer.render(this.scene, this.camera);
    if (this.overlayScene && this.overlayCamera) {
      const prevAutoClear = this.renderer.autoClear;
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.overlayScene, this.overlayCamera);
      this.renderer.autoClear = prevAutoClear;
    }
  }

  public setSize(width: number, height: number): void {
    if (this.composer) {
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(width, height);
    }
  }

  public reset(): void {
    this.intensity = 0;
    this.vignette = 0;
    this.flickerAmp = 0;
    this.flickerRate = 1.6;
    if (this.wantedPass) {
      this.wantedPass.uniforms.uIntensity.value = 0;
      this.wantedPass.uniforms.uVignette.value = 0;
      this.wantedPass.uniforms.uFlickerAmp.value = 0;
    }
    if (this.overlayMat) {
      this.overlayMat.uniforms.uIntensity.value = 0;
      this.overlayMat.uniforms.uVignette.value = 0;
      this.overlayMat.uniforms.uFlickerAmp.value = 0;
    }
  }

  public dispose(): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.wantedPass) {
      this.wantedPass.dispose();
      this.wantedPass = null;
    }
    if (this.overlayMesh) {
      this.overlayMesh.geometry.dispose();
      this.overlayMesh = null;
    }
    if (this.overlayMat) {
      this.overlayMat.dispose();
      this.overlayMat = null;
    }
  }
}
