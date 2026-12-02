import * as THREE from 'three';

export interface ProceduralTexturePack {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  sidewalkMap: THREE.CanvasTexture;
  glassTowerMap: THREE.CanvasTexture;
  glassTowerBump: THREE.CanvasTexture;
  officeFacadeMap: THREE.CanvasTexture;
  victorianMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Road Asphalt with SF yellow double center line & dashed white lane dividers
  const [aCanvas, aCtx] = makeCanvas(512, 512);
  aCtx.fillStyle = '#2b2f36';
  aCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const gx = Math.random() * 512;
    const gy = Math.random() * 512;
    const shade = 34 + Math.floor(Math.random() * 28);
    aCtx.fillStyle = `rgb(${shade},${shade + 2},${shade + 5})`;
    aCtx.fillRect(gx, gy, 2, 2);
  }
  // Subtle tire wear tracks
  aCtx.fillStyle = 'rgba(18, 21, 26, 0.28)';
  aCtx.fillRect(92, 0, 52, 512);
  aCtx.fillRect(368, 0, 52, 512);
  // Curb gutters
  aCtx.fillStyle = '#474d57';
  aCtx.fillRect(0, 0, 18, 512);
  aCtx.fillRect(494, 0, 18, 512);
  // Double yellow SF center line
  aCtx.fillStyle = '#e5a928';
  aCtx.fillRect(247, 0, 6, 512);
  aCtx.fillRect(259, 0, 6, 512);
  // Dashed lane lines
  aCtx.fillStyle = 'rgba(235, 240, 246, 0.72)';
  for (let y = 16; y < 512; y += 64) {
    aCtx.fillRect(128, y, 5, 32);
    aCtx.fillRect(379, y, 5, 32);
  }

  const asphaltMap = new THREE.CanvasTexture(aCanvas);
  asphaltMap.colorSpace = THREE.SRGBColorSpace;
  asphaltMap.wrapS = THREE.RepeatWrapping;
  asphaltMap.wrapT = THREE.RepeatWrapping;
  asphaltMap.anisotropy = aniso;

  // Asphalt grayscale micro-relief bump map
  const [abCanvas, abCtx] = makeCanvas(256, 256);
  abCtx.fillStyle = '#808080';
  abCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const v = 90 + Math.floor(Math.random() * 80);
    abCtx.fillStyle = `rgb(${v},${v},${v})`;
    abCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltBump = new THREE.CanvasTexture(abCanvas);
  asphaltBump.wrapS = THREE.RepeatWrapping;
  asphaltBump.wrapT = THREE.RepeatWrapping;

  // 2. Concrete Sidewalk + SF pavers
  const [sCanvas, sCtx] = makeCanvas(256, 256);
  sCtx.fillStyle = '#9aa1a8';
  sCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2000; i++) {
    const v = 138 + Math.floor(Math.random() * 34);
    sCtx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    sCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  sCtx.strokeStyle = 'rgba(55, 62, 70, 0.35)';
  sCtx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    sCtx.beginPath();
    sCtx.moveTo(x, 0);
    sCtx.lineTo(x, 256);
    sCtx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    sCtx.beginPath();
    sCtx.moveTo(0, y);
    sCtx.lineTo(256, y);
    sCtx.stroke();
  }
  const sidewalkMap = new THREE.CanvasTexture(sCanvas);
  sidewalkMap.colorSpace = THREE.SRGBColorSpace;
  sidewalkMap.wrapS = THREE.RepeatWrapping;
  sidewalkMap.wrapT = THREE.RepeatWrapping;
  sidewalkMap.repeat.set(16, 16);
  sidewalkMap.anisotropy = aniso;

  // 3. Modern Glass Skyscraper Curtain Wall (SF FiDi / SoMa)
  const [gCanvas, gCtx] = makeCanvas(512, 512);
  gCtx.fillStyle = '#1b2b3a';
  gCtx.fillRect(0, 0, 512, 512);
  const cols = 8;
  const rows = 16;
  const cw = 512 / cols;
  const rh = 512 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = ((r * 7 + c * 13) % 5) === 0;
      const warm = ((r + c * 3) % 7) === 0;
      if (lit) {
        gCtx.fillStyle = warm ? '#f3d299' : '#8ecae6';
      } else {
        const shade = 38 + ((r * 11 + c * 5) % 28);
        gCtx.fillStyle = `rgb(${shade},${shade + 22},${shade + 40})`;
      }
      gCtx.fillRect(c * cw + 4, r * rh + 4, cw - 8, rh - 8);
      // Subtle top sky reflection band
      gCtx.fillStyle = 'rgba(255, 255, 255, 0.12)';
      gCtx.fillRect(c * cw + 4, r * rh + 4, cw - 8, 5);
    }
  }
  // Horizontal spandrel mullions
  gCtx.fillStyle = '#14202c';
  for (let r = 0; r <= rows; r++) {
    gCtx.fillRect(0, r * rh - 2, 512, 5);
  }
  const glassTowerMap = new THREE.CanvasTexture(gCanvas);
  glassTowerMap.colorSpace = THREE.SRGBColorSpace;
  glassTowerMap.wrapS = THREE.RepeatWrapping;
  glassTowerMap.wrapT = THREE.RepeatWrapping;
  glassTowerMap.anisotropy = aniso;

  const [gbCanvas, gbCtx] = makeCanvas(256, 256);
  gbCtx.fillStyle = '#c0c0c0';
  gbCtx.fillRect(0, 0, 256, 256);
  gbCtx.fillStyle = '#404040';
  for (let r = 0; r < 16; r++) {
    gbCtx.fillRect(0, r * 16, 256, 3);
  }
  for (let c = 0; c < 8; c++) {
    gbCtx.fillRect(c * 32, 0, 3, 256);
  }
  const glassTowerBump = new THREE.CanvasTexture(gbCanvas);
  glassTowerBump.wrapS = THREE.RepeatWrapping;
  glassTowerBump.wrapT = THREE.RepeatWrapping;

  // 4. Limestone / Concrete SF Office Building Facade
  const [oCanvas, oCtx] = makeCanvas(512, 512);
  oCtx.fillStyle = '#c8c3ba';
  oCtx.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 6; c++) {
      const lit = (r * 5 + c * 3) % 4 === 0;
      oCtx.fillStyle = lit ? '#e9c88b' : '#2c3a47';
      oCtx.fillRect(c * 85 + 14, r * 51 + 10, 56, 32);
      oCtx.strokeStyle = '#ece7df';
      oCtx.lineWidth = 3;
      oCtx.strokeRect(c * 85 + 14, r * 51 + 10, 56, 32);
    }
  }
  const officeFacadeMap = new THREE.CanvasTexture(oCanvas);
  officeFacadeMap.colorSpace = THREE.SRGBColorSpace;
  officeFacadeMap.wrapS = THREE.RepeatWrapping;
  officeFacadeMap.wrapT = THREE.RepeatWrapping;
  officeFacadeMap.anisotropy = aniso;

  // 5. SF Victorian Painted Lady Clapboard & Bay Windows
  const [vCanvas, vCtx] = makeCanvas(256, 256);
  vCtx.fillStyle = '#e7e0d6';
  vCtx.fillRect(0, 0, 256, 256);
  vCtx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 256; y += 8) {
    vCtx.fillRect(0, y, 256, 2);
  }
  // Ornate Victorian tall sash windows
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const wx = c * 84 + 20;
      const wy = r * 82 + 16;
      vCtx.fillStyle = '#ffffff';
      vCtx.fillRect(wx - 4, wy - 4, 52, 58);
      vCtx.fillStyle = (r + c) % 2 === 0 ? '#2b3e50' : '#ebd09a';
      vCtx.fillRect(wx, wy, 44, 50);
      vCtx.fillStyle = '#ffffff';
      vCtx.fillRect(wx, wy + 24, 44, 3);
      vCtx.fillRect(wx + 21, wy, 3, 50);
    }
  }
  const victorianMap = new THREE.CanvasTexture(vCanvas);
  victorianMap.colorSpace = THREE.SRGBColorSpace;
  victorianMap.wrapS = THREE.RepeatWrapping;
  victorianMap.wrapT = THREE.RepeatWrapping;
  victorianMap.anisotropy = aniso;

  // 6. Soft Radial Contact Shadow Disc
  const [csCanvas, csCtx] = makeCanvas(128, 128);
  const grad = csCtx.createRadialGradient(64, 64, 8, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(csCanvas);

  return {
    asphaltMap,
    asphaltBump,
    sidewalkMap,
    glassTowerMap,
    glassTowerBump,
    officeFacadeMap,
    victorianMap,
    contactShadowMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      sidewalkMap.dispose();
      glassTowerMap.dispose();
      glassTowerBump.dispose();
      officeFacadeMap.dispose();
      victorianMap.dispose();
      contactShadowMap.dispose();
    },
  };
}
