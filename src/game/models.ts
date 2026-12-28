import * as THREE from 'three';
import { BuildingFootprint } from './sfMap';
import { ProceduralTexturePack } from './textures';
import { GuardArchetype, HeadgearId, VehicleModelId, WeaponId } from './types';
import { TrafficArchetype } from './traffic';

export interface HumanAppearanceMaterials {
  jacketMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
}

export interface ArticulatedHumanRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Object3D>;
  telegraphRing?: THREE.Mesh;
  spottedRing?: THREE.Mesh;
  thermalGroup?: THREE.Group;
  thermalMat?: THREE.MeshBasicMaterial;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  appearanceMaterials: HumanAppearanceMaterials;
  headgearMeshes?: Record<HeadgearId, THREE.Object3D>;
  coatHem?: THREE.Mesh;
}

export interface ReconDroneRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  rotors: THREE.Mesh[];
  scanRing: THREE.Mesh;
  scanMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshStandardMaterial;
}

export interface SecurityLaserGridRig {
  root: THREE.Group;
  beams: THREE.Mesh[];
  beamMat: THREE.MeshBasicMaterial;
  pylonMats: THREE.MeshBasicMaterial[];
  pylons: THREE.Mesh[];
}

export interface VehicleRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Group[];
  headlights: THREE.MeshStandardMaterial;
  taillights: THREE.MeshStandardMaterial;
  sirenRed?: THREE.MeshStandardMaterial;
  sirenBlue?: THREE.MeshStandardMaterial;
  lidarSpinner?: THREE.Object3D;
}

/**
 * Builds a composite multi-part articulated 3rd-person human rig (11+ distinct parts)
 * pivoted at bottom-center (y = 0 at shoe soles).
 */
export function createHumanRig(
  options: {
    jacketHex: number;
    pantsHex: number;
    skinHex: number;
    accentHex: number;
    scale?: number;
    archetype?: GuardArchetype;
    contactShadowMap: THREE.Texture;
  },
): ArticulatedHumanRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const scale = options.scale ?? 1;
  bodyGroup.scale.setScalar(scale);

  const jacketMat = new THREE.MeshStandardMaterial({
    color: options.jacketHex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: options.pantsHex,
    roughness: 0.85,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: options.skinHex,
    roughness: 0.65,
    metalness: 0.02,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: options.accentHex,
    roughness: 0.3,
    metalness: 0.65,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c22,
    roughness: 0.58,
    metalness: 0.08,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c22,
    roughness: 0.55,
    metalness: 0.12,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0e1726,
    roughness: 0.12,
    metalness: 0.85,
  });

  const hitFlashMaterials = [jacketMat, pantsMat, accentMat];

  // Soft contact shadow disc
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshBasicMaterial({
      map: options.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.45,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  root.add(shadowPlane);

  // Pelvis / Belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.26), pantsMat);
  pelvis.position.y = 0.84;
  pelvis.castShadow = true;
  bodyGroup.add(pelvis);

  // Torso jacket (tapered athletic silhouette)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.56, 0.28), jacketMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Collar / Scarf or Armor Vest detail
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.3), accentMat);
  collar.position.set(0, 1.44, 0.01);
  bodyGroup.add(collar);

  // Archetype-specific silhouette parts
  let coatHem: THREE.Mesh | undefined;
  if (options.archetype === 'juggernaut') {
    const leftPauldron = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.34), accentMat);
    leftPauldron.position.set(-0.36, 1.38, 0);
    const rightPauldron = leftPauldron.clone();
    rightPauldron.position.x = 0.36;
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.38, 0.34), accentMat);
    chestPlate.position.set(0, 1.2, 0.02);
    bodyGroup.add(leftPauldron, rightPauldron, chestPlate);
  } else if (!options.archetype) {
    // Protagonist commuter tech sling backpack + toggleable long coat/parka hem
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.16), shoeMat);
    backpack.position.set(0, 1.18, -0.2);
    backpack.castShadow = true;
    const packAccent = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.03), accentMat);
    packAccent.position.set(0, 1.32, -0.285);
    coatHem = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.28, 0.3), jacketMat);
    coatHem.position.set(0, 0.78, 0);
    coatHem.visible = false;
    bodyGroup.add(backpack, packAccent, coatHem);
  }

  // Head + Hair / Helmet + Sunglasses/Headgear variants
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.62, 0);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.29, 0.27), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  let headgearMeshes: Record<HeadgearId, THREE.Object3D> | undefined;
  if (options.archetype === 'marksman' || options.archetype === 'juggernaut') {
    const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.18, 0.31), accentMat);
    helmet.position.set(0, 0.08, -0.01);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.09, 0.05),
      new THREE.MeshStandardMaterial({
        color: options.archetype === 'juggernaut' ? 0xef4444 : 0x38bdf8,
        emissive: options.archetype === 'juggernaut' ? 0x991b1b : 0x0284c7,
        emissiveIntensity: 0.85,
        roughness: 0.15,
        metalness: 0.8,
      }),
    );
    visor.position.set(0, 0.02, 0.14);
    headGroup.add(helmet, visor);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.13, 0.29), hairMat);
    hair.position.set(0, 0.12, -0.02);
    headGroup.add(hair);

    const shadesGroup = new THREE.Group();
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.065, 0.04), glassMat);
    shades.position.set(0, 0.02, 0.135);
    shadesGroup.add(shades);

    const beanieGroup = new THREE.Group();
    const beanieCrown = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.17, 0.31), accentMat);
    beanieCrown.position.set(0, 0.13, -0.01);
    const beanieCuff = new THREE.Mesh(new THREE.BoxGeometry(0.325, 0.06, 0.325), jacketMat);
    beanieCuff.position.set(0, 0.08, -0.01);
    beanieGroup.add(beanieCrown, beanieCuff);

    const capGroup = new THREE.Group();
    const capDome = new THREE.Mesh(new THREE.BoxGeometry(0.305, 0.12, 0.305), accentMat);
    capDome.position.set(0, 0.13, -0.01);
    const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.16), jacketMat);
    capBrim.position.set(0, 0.085, 0.18);
    capGroup.add(capDome, capBrim);

    const visorGroup = new THREE.Group();
    const visorBand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 0.3), jacketMat);
    visorBand.position.set(0, 0.05, 0);
    const visorLens = new THREE.Mesh(
      new THREE.BoxGeometry(0.27, 0.085, 0.055),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.75,
        roughness: 0.15,
        metalness: 0.85,
      }),
    );
    visorLens.position.set(0, 0.025, 0.14);
    visorGroup.add(visorBand, visorLens);

    headgearMeshes = {
      shades: shadesGroup,
      beanie: beanieGroup,
      cap: capGroup,
      visor: visorGroup,
    };
    Object.values(headgearMeshes).forEach((m) => {
      m.visible = false;
      headGroup.add(m);
    });
    headgearMeshes.shades.visible = true;
  }
  bodyGroup.add(headGroup);

  // Arms (pivoted at shoulders)
  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * 0.34, 1.4, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.34, 0.16), jacketMat);
    upper.position.y = -0.16;
    upper.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.3, 0.14), jacketMat);
    forearm.position.y = -0.42;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.11), skinMat);
    hand.position.y = -0.58;
    armPivot.add(upper, forearm, hand);
    bodyGroup.add(armPivot);
    return armPivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Weapon mount attached to right hand
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.58, 0.12);
  rightArm.add(weaponMount);

  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.3, metalness: 0.85 });
  const cyanGlow = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.0,
    roughness: 0.2,
    metalness: 0.5,
  });

  const fistsMesh = new THREE.Group();

  const taserMesh = new THREE.Group();
  const tBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.28), accentMat);
  const tTip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.06), cyanGlow);
  tTip.position.z = 0.16;
  taserMesh.add(tBody, tTip);

  const pistolMesh = new THREE.Group();
  const pSlide = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.28), gunMetal);
  pSlide.position.set(0, 0.04, 0.08);
  const pGrip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.14, 0.08), shoeMat);
  pGrip.position.set(0, -0.04, -0.02);
  pistolMesh.add(pSlide, pGrip);

  const carbineMesh = new THREE.Group();
  const cRec = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.56), gunMetal);
  cRec.position.set(0, 0.04, 0.18);
  const cBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.32, 8), gunMetal);
  cBarrel.rotation.x = Math.PI / 2;
  cBarrel.position.set(0, 0.05, 0.54);
  const cMag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.08), shoeMat);
  cMag.position.set(0, -0.08, 0.22);
  carbineMesh.add(cRec, cBarrel, cMag);

  const empMesh = new THREE.Group();
  const eCore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.54, 10), gunMetal);
  eCore.rotation.x = Math.PI / 2;
  eCore.position.set(0, 0.04, 0.2);
  const eCoil1 = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 16), cyanGlow);
  eCoil1.position.set(0, 0.04, 0.34);
  const eCoil2 = eCoil1.clone();
  eCoil2.position.z = 0.44;
  empMesh.add(eCore, eCoil1, eCoil2);

  const weaponMeshes: Record<WeaponId, THREE.Object3D> = {
    fists: fistsMesh,
    taser: taserMesh,
    pistol: pistolMesh,
    carbine: carbineMesh,
    emp: empMesh,
  };
  Object.values(weaponMeshes).forEach((m) => {
    m.visible = false;
    weaponMount.add(m);
  });

  // Legs (pivoted at hips)
  const makeLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.14, 0.8, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.4, 0.2), pantsMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.34, 0.17), pantsMat);
    shin.position.y = -0.54;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.26), shoeMat);
    shoe.position.set(0, -0.74, 0.04);
    legPivot.add(thigh, shin, shoe);
    bodyGroup.add(legPivot);
    return legPivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Enemy attack telegraph ring on ground & drone recon spotted overhead halo + thermal X-ray silhouette
  let telegraphRing: THREE.Mesh | undefined;
  let spottedRing: THREE.Mesh | undefined;
  let thermalGroup: THREE.Group | undefined;
  let thermalMat: THREE.MeshBasicMaterial | undefined;
  if (options.archetype) {
    const ringGeo = new THREE.RingGeometry(0.65, 0.92, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: options.archetype === 'juggernaut' ? 0xef4444 : 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    telegraphRing = new THREE.Mesh(ringGeo, ringMat);
    telegraphRing.rotation.x = -Math.PI / 2;
    telegraphRing.position.y = 0.04;
    telegraphRing.visible = false;
    root.add(telegraphRing);

    const spottedGeo = new THREE.RingGeometry(0.28, 0.42, 4);
    const spottedMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    spottedRing = new THREE.Mesh(spottedGeo, spottedMat);
    spottedRing.rotation.x = -Math.PI / 2;
    spottedRing.position.y = 2.45 * scale;
    spottedRing.visible = false;
    root.add(spottedRing);

    // Thermal FLIR X-ray silhouette (visible through building walls when drone thermal imaging is active)
    thermalGroup = new THREE.Group();
    thermalGroup.visible = false;
    thermalMat = new THREE.MeshBasicMaterial({
      color: 0xff7b1c,
      transparent: true,
      opacity: 0.92,
      depthTest: false,
      depthWrite: false,
    });
    const coreHotMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.96,
      depthTest: false,
      depthWrite: false,
    });

    const tTorso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.62, 0.34), thermalMat);
    tTorso.position.set(0, 1.18, 0);
    const tCore = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.36), coreHotMat);
    tCore.position.set(0, 1.22, 0);
    const tHead = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.32), coreHotMat);
    tHead.position.set(0, 1.62, 0);
    const tLegL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.22), thermalMat);
    tLegL.position.set(-0.14, 0.44, 0);
    const tLegR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.78, 0.22), thermalMat);
    tLegR.position.set(0.14, 0.44, 0);
    const tArmL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.18), thermalMat);
    tArmL.position.set(-0.36, 1.14, 0);
    const tArmR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.56, 0.18), thermalMat);
    tArmR.position.set(0.36, 1.14, 0);

    [tTorso, tCore, tHead, tLegL, tLegR, tArmL, tArmR].forEach((m, idx) => {
      m.renderOrder = idx === 1 || idx === 2 ? 20 : 19;
      thermalGroup!.add(m);
    });
    bodyGroup.add(thermalGroup);
  }

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    weaponMeshes,
    telegraphRing,
    spottedRing,
    thermalGroup,
    thermalMat,
    hitFlashMaterials,
    appearanceMaterials: {
      jacketMat,
      pantsMat,
      skinMat,
      accentMat,
      hairMat,
    },
    headgearMeshes,
    coatHem,
  };
}

export function applyHumanAppearanceToRig(
  rig: ArticulatedHumanRig,
  spec: {
    jacketHex: number;
    pantsHex: number;
    skinHex: number;
    accentHex: number;
    hairHex: number;
    headgearId: HeadgearId;
    hasCoatHem: boolean;
  },
): void {
  const { jacketMat, pantsMat, skinMat, accentMat, hairMat } = rig.appearanceMaterials;
  jacketMat.color.setHex(spec.jacketHex);
  pantsMat.color.setHex(spec.pantsHex);
  skinMat.color.setHex(spec.skinHex);
  accentMat.color.setHex(spec.accentHex);
  hairMat.color.setHex(spec.hairHex);

  if (rig.coatHem) {
    rig.coatHem.visible = spec.hasCoatHem;
  }
  if (rig.headgearMeshes) {
    (Object.keys(rig.headgearMeshes) as HeadgearId[]).forEach((id) => {
      rig.headgearMeshes![id].visible = id === spec.headgearId;
    });
  }
}

/**
 * Builds a composite 10-part procedural vehicle mesh with extruded beveled bodywork,
 * cabin greenhouse, rotating wheels, emissive head/taillights, and contact shadow.
 */
export function createVehicleRig(
  modelId: VehicleModelId,
  bodyHex: number,
  accentHex: number,
  contactShadowMap: THREE.Texture,
  lightweight = false,
): VehicleRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const isSuv = modelId === 'exec_suv';
  const isHyper = modelId === 'hyper_ev';
  const isMuscle = modelId === 'muscle_gt';

  const length = isSuv ? 4.8 : isHyper ? 4.55 : 4.4;
  const width = isSuv ? 2.18 : isHyper ? 2.1 : 1.98;
  const chassisHeight = isSuv ? 0.78 : isHyper ? 0.52 : 0.62;

  const paintMat = lightweight
    ? new THREE.MeshStandardMaterial({
        color: bodyHex,
        metalness: 0.56,
        roughness: 0.28,
      })
    : new THREE.MeshPhysicalMaterial({
        color: bodyHex,
        metalness: 0.68,
        roughness: 0.24,
        clearcoat: 0.95,
        clearcoatRoughness: 0.1,
      });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x161a22,
    roughness: 0.65,
    metalness: 0.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.25,
    metalness: 0.82,
  });
  const glassMat = lightweight
    ? new THREE.MeshStandardMaterial({
        color: 0x0f1c2e,
        roughness: 0.14,
        metalness: 0.62,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0x0f1c2e,
        roughness: 0.08,
        metalness: 0.4,
        clearcoat: 1.0,
      });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17181c,
    roughness: 0.88,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xd6dce4,
    roughness: 0.22,
    metalness: 0.9,
  });
  const headlights = new THREE.MeshStandardMaterial({
    color: 0xfff7dc,
    emissive: 0xffe49c,
    emissiveIntensity: 1.2,
    roughness: 0.1,
  });
  const taillights = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.95,
    roughness: 0.15,
  });

  // Soft contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.45, length * 1.25),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.5,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  // Lower chassis skirt
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(width, 0.24, length), trimMat);
  skirt.position.y = 0.44;
  skirt.castShadow = true;
  bodyGroup.add(skirt);

  // Main painted car body
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, chassisHeight, length * 0.96), paintMat);
  mainBody.position.y = 0.44 + chassisHeight * 0.5 + 0.08;
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  bodyGroup.add(mainBody);

  // Cabin Greenhouse
  const cabinLen = isSuv ? length * 0.62 : isHyper ? length * 0.44 : length * 0.48;
  const cabinH = isSuv ? 0.68 : isHyper ? 0.46 : 0.54;
  const cabinZ = isSuv ? -0.15 : isHyper ? -0.25 : -0.18;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, cabinH, cabinLen), glassMat);
  cabin.position.set(0, 0.52 + chassisHeight + cabinH * 0.48, cabinZ);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Painted Roof Cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.08, cabinLen * 0.86), paintMat);
  roof.position.set(0, 0.52 + chassisHeight + cabinH + 0.02, cabinZ);
  bodyGroup.add(roof);

  // Racing stripe / trim detail
  if (isMuscle || isHyper) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.03, length * 0.94), accentMat);
    stripe.position.set(0, 0.53 + chassisHeight, 0);
    bodyGroup.add(stripe);

    // Rear spoiler wing
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.06, 0.28), trimMat);
    wing.position.set(0, 0.68 + chassisHeight, -length * 0.44);
    const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.14), trimMat);
    strutL.position.set(-width * 0.3, 0.57 + chassisHeight, -length * 0.44);
    const strutR = strutL.clone();
    strutR.position.x = width * 0.3;
    bodyGroup.add(wing, strutL, strutR);
  }

  // Front grille + bumpers
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(width * 1.01, 0.24, 0.22), trimMat);
  frontBumper.position.set(0, 0.48, length * 0.48);
  const rearBumper = frontBumper.clone();
  rearBumper.position.z = -length * 0.48;
  bodyGroup.add(frontBumper, rearBumper);

  // Headlights & Taillights
  const hlGeo = new THREE.BoxGeometry(0.42, 0.14, 0.08);
  const hlL = new THREE.Mesh(hlGeo, headlights);
  hlL.position.set(-width * 0.32, 0.72, length * 0.485);
  const hlR = hlL.clone();
  hlR.position.x = width * 0.32;

  const tlGeo = new THREE.BoxGeometry(0.46, 0.14, 0.08);
  const tlL = new THREE.Mesh(tlGeo, taillights);
  tlL.position.set(-width * 0.32, 0.74, -length * 0.485);
  const tlR = tlL.clone();
  tlR.position.x = width * 0.32;
  bodyGroup.add(hlL, hlR, tlL, tlR);

  // 4 Composite Wheels (tire + hubcap)
  const wheelRadius = isSuv ? 0.42 : 0.36;
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.28, 16);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelRadius * 0.62, wheelRadius * 0.62, 0.3, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const wheelPositions: [number, number, number][] = [
    [-width * 0.48, wheelRadius, length * 0.31],
    [width * 0.48, wheelRadius, length * 0.31],
    [-width * 0.48, wheelRadius, -length * 0.31],
    [width * 0.48, wheelRadius, -length * 0.31],
  ];

  const wheels: THREE.Group[] = [];
  for (const [wx, wy, wz] of wheelPositions) {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    wg.add(tire, rim);
    root.add(wg);
    wheels.push(wg);
  }

  return { root, bodyGroup, wheels, headlights, taillights };
}

/**
 * Builds a procedural San Francisco traffic vehicle rig tailored to its city archetype
 * (Waymo-inspired Autonomous EV with spinning LiDAR dome, SF Yellow Cab with roof beacon,
 * Silicon Valley Tech Shuttle with roof HVAC pod, or civilian EV/SUV/GT/Hyper variants).
 */
export function createTrafficVehicleRig(
  archetype: TrafficArchetype,
  modelId: VehicleModelId,
  bodyHex: number,
  accentHex: number,
  contactShadowMap: THREE.Texture,
): VehicleRig {
  const rig = createVehicleRig(modelId, bodyHex, accentHex, contactShadowMap, true);

  if (archetype === 'waymo_ev') {
    const sensorMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.32,
      metalness: 0.72,
    });
    const lidarGlowMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      roughness: 0.18,
      metalness: 0.5,
    });
    const baseMount = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.16, 12), sensorMat);
    baseMount.position.set(0, 1.78, -0.15);

    const spinner = new THREE.Group();
    spinner.position.set(0, 1.94, -0.15);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.18, 12), sensorMat);
    const scanRing = new THREE.Mesh(new THREE.CylinderGeometry(0.265, 0.265, 0.055, 12), lidarGlowMat);
    const sidePodL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.18), sensorMat);
    sidePodL.position.set(-0.34, -0.02, 0);
    const sidePodR = sidePodL.clone();
    sidePodR.position.x = 0.34;
    spinner.add(dome, scanRing, sidePodL, sidePodR);

    const hoodSensor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.16), sensorMat);
    hoodSensor.position.set(0, 1.18, 1.55);

    rig.bodyGroup.add(baseMount, spinner, hoodSensor);
    rig.lidarSpinner = spinner;
  } else if (archetype === 'sf_taxi') {
    const signBaseMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.5,
      metalness: 0.35,
    });
    const taxiGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    });
    const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(1.97, 0.11, 3.65), signBaseMat);
    sideTrim.position.set(0, 0.88, 0);
    const roofPlinth = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.08, 0.32), signBaseMat);
    roofPlinth.position.set(0, 1.74, -0.12);
    const roofSign = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.19, 0.24), taxiGlowMat);
    roofSign.position.set(0, 1.86, -0.12);
    rig.bodyGroup.add(sideTrim, roofPlinth, roofSign);
  } else if (archetype === 'tech_shuttle') {
    const podMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.48,
      metalness: 0.25,
    });
    const bandMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.6,
    });
    const hvacPod = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.22, 1.85), podMat);
    hvacPod.position.set(0, 2.12, -0.15);
    const sideAccent = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.14, 4.35), bandMat);
    sideAccent.position.set(0, 1.04, 0);
    rig.bodyGroup.add(hvacPod, sideAccent);
  }

  return rig;
}

/**
 * Builds an SFPD Police Interceptor cruiser with classic black-and-white doors,
 * front bull-bar, and alternating red/blue emissive roof lightbar.
 */
export function createPoliceCruiserRig(contactShadowMap: THREE.Texture): VehicleRig {
  const rig = createVehicleRig('commuter_ev', 0x0f172a, 0xf8fafc, contactShadowMap, true);

  const whiteDoorMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    metalness: 0.35,
    roughness: 0.28,
  });
  const barMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.82,
  });
  const sirenRed = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.15,
    roughness: 0.15,
    metalness: 0.2,
  });
  const sirenBlue = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    emissive: 0x2563eb,
    emissiveIntensity: 0.15,
    roughness: 0.15,
    metalness: 0.2,
  });

  // White SFPD center doors & white roof cap
  const sideBand = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.56, 2.05), whiteDoorMat);
  sideBand.position.set(0, 0.83, -0.05);
  const whiteRoof = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.1, 1.85), whiteDoorMat);
  whiteRoof.position.set(0, 1.72, -0.18);

  // Heavy front push-bumper
  const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.34, 0.18), barMetalMat);
  pushBar.position.set(0, 0.58, 2.26);

  // Roof Lightbar (center mount + left red beacon + right blue beacon)
  const barCenter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.28), barMetalMat);
  barCenter.position.set(0, 1.83, -0.1);
  const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.15, 0.28), sirenRed);
  redPod.position.set(-0.42, 1.84, -0.1);
  const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.15, 0.28), sirenBlue);
  bluePod.position.set(0.42, 1.84, -0.1);

  rig.bodyGroup.add(sideBand, whiteRoof, pushBar, barCenter, redPod, bluePod);
  rig.sirenRed = sirenRed;
  rig.sirenBlue = sirenBlue;
  return rig;
}

/**
 * Builds an articulated SFPD patrol officer (navy uniform, gold badge, patrol cap or tactical visor).
 */
export function createPoliceOfficerRig(
  heavySwat: boolean,
  contactShadowMap: THREE.Texture,
): ArticulatedHumanRig {
  const rig = createHumanRig({
    jacketHex: heavySwat ? 0x0f172a : 0x102542,
    pantsHex: 0x0b1324,
    skinHex: 0xd9a882,
    accentHex: heavySwat ? 0x3b82f6 : 0xfbbf24,
    scale: heavySwat ? 1.07 : 1.0,
    archetype: heavySwat ? 'marksman' : 'enforcer',
    contactShadowMap,
  });

  // SFPD chest badge & crisp blue-white pursuit telegraph ring
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.11, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.2,
    }),
  );
  badge.position.set(0.14, 1.29, 0.155);
  rig.bodyGroup.add(badge);

  if (!heavySwat) {
    const capBrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.31, 0.06, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x0b1324, roughness: 0.45, metalness: 0.2 }),
    );
    capBrim.position.set(0, 1.77, 0.04);
    const capBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.3, 0.05, 0.3),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4, metalness: 0.15 }),
    );
    capBand.position.set(0, 1.81, -0.01);
    rig.bodyGroup.add(capBrim, capBand);
  }

  if (rig.telegraphRing) {
    (rig.telegraphRing.material as THREE.MeshBasicMaterial).color.setHex(0x3b82f6);
  }

  return rig;
}

/**
 * Builds iconic San Francisco Golden Gate Bridge spanning the northern bay vista.
 */
export function createGoldenGateBridge(): THREE.Group {
  const bridge = new THREE.Group();
  const intlOrange = new THREE.MeshStandardMaterial({
    color: 0xc0392b,
    roughness: 0.45,
    metalness: 0.45,
  });
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x333840,
    roughness: 0.85,
    metalness: 0.05,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.9,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xff5252,
    emissive: 0xff2222,
    emissiveIntensity: 1.8,
  });

  // Bridge roadway deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(240, 2.2, 8.5), roadMat);
  deck.position.set(0, 14, 0);
  const truss = new THREE.Mesh(new THREE.BoxGeometry(240, 2.4, 9.2), intlOrange);
  truss.position.set(0, 12.2, 0);
  bridge.add(deck, truss);

  // Art Deco Twin Suspension Towers
  const towerXs = [-52, 52];
  for (const tx of towerXs) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(10, 8, 16), concreteMat);
    pier.position.set(tx, 2, 0);
    bridge.add(pier);

    for (const tz of [-5.2, 5.2]) {
      const legLower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 34, 3.2), intlOrange);
      legLower.position.set(tx, 19, tz);
      const legUpper = new THREE.Mesh(new THREE.BoxGeometry(2.4, 26, 2.4), intlOrange);
      legUpper.position.set(tx, 48, tz);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 8), beaconMat);
      beacon.position.set(tx, 62, tz);
      bridge.add(legLower, legUpper, beacon);
    }

    // Horizontal Art Deco cross-struts
    for (const sy of [23, 35, 46, 56]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.6, 11.4), intlOrange);
      strut.position.set(tx, sy, 0);
      bridge.add(strut);
    }
  }

  // Sweeping catenary main suspension cables using TubeGeometry
  for (const cz of [-5.2, 5.2]) {
    const curvePoints: THREE.Vector3[] = [];
    for (let i = -24; i <= 24; i++) {
      const x = i * 5;
      let y = 16;
      if (Math.abs(x) <= 52) {
        const u = x / 52;
        y = 18 + 42 * u * u;
      } else {
        const u = Math.min(1, (Math.abs(x) - 52) / 68);
        y = 60 * (1 - u) + 14 * u - Math.sin(u * Math.PI) * 5;
      }
      curvePoints.push(new THREE.Vector3(x, y, cz));
    }
    const curve = new THREE.CatmullRomCurve3(curvePoints);
    const cableGeo = new THREE.TubeGeometry(curve, 44, 0.55, 6, false);
    const cable = new THREE.Mesh(cableGeo, intlOrange);
    bridge.add(cable);
  }

  return bridge;
}

/**
 * Builds a composite architectural San Francisco building tailored to its landmark style.
 */
export function createSanFranciscoBuilding(
  b: BuildingFootprint,
  textures: ProceduralTexturePack,
  baseY: number,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(b.x, baseY, b.z);

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.glassTowerMap,
    bumpMap: textures.glassTowerBump,
    bumpScale: 0.08,
    roughness: 0.22,
    metalness: 0.65,
  });

  const officeMat = new THREE.MeshStandardMaterial({
    color: b.colorHex,
    map: textures.officeFacadeMap,
    roughness: 0.72,
    metalness: 0.1,
  });

  const victorianMat = new THREE.MeshStandardMaterial({
    color: b.colorHex,
    map: textures.victorianMap,
    roughness: 0.78,
    metalness: 0.05,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: b.accentHex ?? 0x1e293b,
    roughness: 0.35,
    metalness: 0.55,
  });

  const lobbyMat = new THREE.MeshStandardMaterial({
    color: 0x16202c,
    roughness: 0.25,
    metalness: 0.5,
  });

  if (b.style === 'pyramid') {
    // Iconic Transamerica Pyramid with side elevator wings and illuminated needle crown
    const basePlinth = new THREE.Mesh(new THREE.BoxGeometry(b.width, 7, b.depth), officeMat);
    basePlinth.position.y = 3.5;
    basePlinth.castShadow = true;
    basePlinth.receiveShadow = true;
    group.add(basePlinth);

    const pyramidGeo = new THREE.ConeGeometry(b.width * 0.68, b.height - 6, 4);
    pyramidGeo.rotateY(Math.PI / 4);
    const pyramid = new THREE.Mesh(pyramidGeo, officeMat);
    pyramid.position.y = 7 + (b.height - 6) * 0.5;
    pyramid.castShadow = true;
    group.add(pyramid);

    // Signature east/west side wings
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(3.5, b.height * 0.52, 4.5), officeMat);
    wingL.position.set(-b.width * 0.36, b.height * 0.28, 0);
    const wingR = wingL.clone();
    wingR.position.x = b.width * 0.36;
    group.add(wingL, wingR);

    const crownGlow = new THREE.Mesh(
      new THREE.ConeGeometry(1.6, 7.5, 4),
      new THREE.MeshStandardMaterial({
        color: 0xfff3d6,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        roughness: 0.2,
      }),
    );
    crownGlow.rotation.y = Math.PI / 4;
    crownGlow.position.y = b.height + 1.5;
    group.add(crownGlow);
  } else if (b.style === 'spire') {
    // Salesforce-inspired tapered glass spire with glowing digital crown
    const podium = new THREE.Mesh(new THREE.BoxGeometry(b.width, 6, b.depth), lobbyMat);
    podium.position.y = 3;
    podium.castShadow = true;
    group.add(podium);

    const shaftGeo = new THREE.CylinderGeometry(b.width * 0.34, b.width * 0.52, b.height - 12, 12);
    const shaft = new THREE.Mesh(shaftGeo, glassMat);
    shaft.position.y = 6 + (b.height - 12) * 0.5;
    shaft.castShadow = true;
    group.add(shaft);

    const crownGeo = new THREE.CylinderGeometry(b.width * 0.22, b.width * 0.34, 8, 12);
    const crown = new THREE.Mesh(
      crownGeo,
      new THREE.MeshStandardMaterial({
        color: b.accentHex ?? 0x38bdf8,
        emissive: b.accentHex ?? 0x0ea5e9,
        emissiveIntensity: 0.75,
        roughness: 0.18,
        metalness: 0.7,
      }),
    );
    crown.position.y = b.height - 2;
    group.add(crown);
  } else if (b.style === 'ferry') {
    // Embarcadero Ferry Building with signature arched bays and clock tower
    const hall = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, b.depth), officeMat);
    hall.position.y = b.height * 0.5;
    hall.castShadow = true;
    hall.receiveShadow = true;
    group.add(hall);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(b.width + 0.8, 1.2, b.depth + 0.8), trimMat);
    cornice.position.y = b.height + 0.4;
    group.add(cornice);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(5.2, 26, 5.2), officeMat);
    tower.position.y = b.height + 12;
    tower.castShadow = true;
    group.add(tower);

    const clockFaceMat = new THREE.MeshStandardMaterial({
      color: 0xfff8e7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.7,
    });
    const clockW = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 5.5, 16), clockFaceMat);
    clockW.rotation.z = Math.PI / 2;
    clockW.position.set(0, b.height + 19, 0);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8, 4), trimMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.y = b.height + 29;
    group.add(clockW, spire);
  } else if (b.style === 'victorian') {
    // SF Painted Lady with projecting bay window & pitched gable roof
    const main = new THREE.Mesh(new THREE.BoxGeometry(b.width, b.height, b.depth), victorianMat);
    main.position.y = b.height * 0.5;
    main.castShadow = true;
    main.receiveShadow = true;
    group.add(main);

    const bay = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.45, b.height * 0.78, 1.8), victorianMat);
    bay.position.set(0, b.height * 0.44, b.depth * 0.5 + 0.7);
    group.add(bay);

    const roofGeo = new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.66, 4.2, 4);
    roofGeo.rotateY(Math.PI / 4);
    const roof = new THREE.Mesh(roofGeo, trimMat);
    roof.position.y = b.height + 2.1;
    group.add(roof);
  } else {
    // Tech Glass Campus / Office / Showroom / Safe House Residence
    const podium = new THREE.Mesh(new THREE.BoxGeometry(b.width + 0.6, 4.2, b.depth + 0.6), lobbyMat);
    podium.position.y = 2.1;
    podium.castShadow = true;
    podium.receiveShadow = true;
    group.add(podium);

    const bodyMat = b.style === 'tech_glass' || b.style === 'showroom' ? glassMat : officeMat;
    const upper = new THREE.Mesh(
      new THREE.BoxGeometry(b.width, Math.max(4, b.height - 4.2), b.depth),
      bodyMat,
    );
    upper.position.y = 4.2 + Math.max(4, b.height - 4.2) * 0.5;
    upper.castShadow = true;
    upper.receiveShadow = true;
    group.add(upper);

    // Rooftop mechanical penthouse + accent fascia band
    const fascia = new THREE.Mesh(
      new THREE.BoxGeometry(b.width + 0.4, 0.9, b.depth + 0.4),
      b.accentHex
        ? new THREE.MeshStandardMaterial({
            color: b.accentHex,
            emissive: b.accentHex,
            emissiveIntensity: 0.65,
            roughness: 0.25,
          })
        : trimMat,
    );
    fascia.position.y = b.height + 0.35;
    group.add(fascia);

    const mech = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.45, 2.4, b.depth * 0.45), trimMat);
    mech.position.y = b.height + 1.8;
    group.add(mech);
  }

  // Street-level interactive beacon ring for Tech Campuses and Real Estate Safe Houses
  if (b.companyId || b.propertyId) {
    const beaconColor = b.companyId ? (b.accentHex ?? 0x38bdf8) : 0x10b981;
    const portalMat = new THREE.MeshBasicMaterial({
      color: beaconColor,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.75, 24), portalMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.14, b.depth * 0.5 + 2.4);
    ring.name = 'interact_beacon';
    group.add(ring);

    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 3.2, 10),
      new THREE.MeshBasicMaterial({
        color: beaconColor,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );
    pillar.position.set(0, 1.7, b.depth * 0.5 + 2.4);
    group.add(pillar);
  }

  return group;
}

/**
 * Builds a composite multi-part SkyPulse Recon Quadcopter mesh (fuselage, glossy canopy,
 * gimbal camera dome, 4 angled arms, 4 motor pods, 4 rotor discs, status strobe, and scan ring).
 */
export function createReconDroneRig(): ReconDroneRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0x18212f,
    roughness: 0.72,
    metalness: 0.25,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.14,
    metalness: 0.75,
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    roughness: 0.36,
    metalness: 0.72,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const rotorMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Primary hull + glossy aerodynamic upper shell
  const hull = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.72), hullMat);
  bodyGroup.add(hull);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, 0.48), canopyMat);
  canopy.position.set(0, 0.12, -0.02);
  bodyGroup.add(canopy);

  // Under-slung gimbal optical pod & glowing lens
  const gimbal = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), armMat);
  gimbal.position.set(0, -0.14, -0.16);
  bodyGroup.add(gimbal);

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12), beaconMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, -0.16, -0.27);
  bodyGroup.add(lens);

  // Top telemetry beacon
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.08, 10), beaconMat);
  beacon.position.set(0, 0.2, 0.16);
  bodyGroup.add(beacon);

  // 4 quadcopter arms, motor pods, and rotor discs
  const rotors: THREE.Mesh[] = [];
  const armOffsets: [number, number][] = [
    [-0.42, -0.42],
    [0.42, -0.42],
    [-0.42, 0.42],
    [0.42, 0.42],
  ];
  const armGeo = new THREE.BoxGeometry(0.1, 0.06, 0.64);
  const podGeo = new THREE.CylinderGeometry(0.075, 0.085, 0.12, 10);
  const rotorGeo = new THREE.RingGeometry(0.06, 0.34, 16);

  armOffsets.forEach(([ax, az]) => {
    const arm = new THREE.Mesh(armGeo, armMat);
    arm.position.set(ax * 0.52, 0.02, az * 0.52);
    arm.rotation.y = Math.atan2(ax, az);
    bodyGroup.add(arm);

    const pod = new THREE.Mesh(podGeo, hullMat);
    pod.position.set(ax, 0.06, az);
    bodyGroup.add(pod);

    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.rotation.x = -Math.PI / 2;
    rotor.position.set(ax, 0.14, az);
    bodyGroup.add(rotor);
    rotors.push(rotor);
  });

  // Downward radar scan pulse ring below the drone
  const scanMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const scanRing = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.38, 28), scanMat);
  scanRing.rotation.x = -Math.PI / 2;
  scanRing.position.y = -0.35;
  root.add(scanRing);

  return {
    root,
    bodyGroup,
    rotors,
    scanRing,
    scanMat,
    beaconMat,
  };
}

/**
 * Builds a multi-beam corporate security laser grid barrier with twin emitter pylons,
 * horizontal tripwire beams, and diagonal X-cross beams. Supports dynamic Thermal X-Ray
 * depthTest toggling so occluded interior grids shine crisply through skyscraper walls.
 */
export function createSecurityLaserGridRig(options: {
  width: number;
  height: number;
  beamCount: number;
}): SecurityLaserGridRig {
  const root = new THREE.Group();
  const { width, height, beamCount } = options;

  const postMat = new THREE.MeshBasicMaterial({
    color: 0x991b1b,
    transparent: true,
    opacity: 0.85,
    depthTest: true,
    depthWrite: true,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xff2a6d,
    transparent: true,
    opacity: 0.62,
    depthTest: true,
    depthWrite: false,
  });

  const beams: THREE.Mesh[] = [];
  const pylons: THREE.Mesh[] = [];
  const pylonGeo = new THREE.BoxGeometry(0.28, height, 0.28);

  const leftPylon = new THREE.Mesh(pylonGeo, postMat);
  leftPylon.position.set(-width * 0.5, height * 0.5, 0);
  const rightPylon = new THREE.Mesh(pylonGeo, postMat);
  rightPylon.position.set(width * 0.5, height * 0.5, 0);
  root.add(leftPylon, rightPylon);
  pylons.push(leftPylon, rightPylon);

  const beamGeo = new THREE.CylinderGeometry(0.055, 0.055, width, 6);
  beamGeo.rotateZ(Math.PI / 2);

  const count = Math.max(2, beamCount);
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const y = 0.55 + t * Math.max(0.8, height - 0.9);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, y, 0);
    root.add(beam);
    beams.push(beam);
  }

  // Diagonal criss-cross tripwire beams for unmistakable security laser grid silhouette
  const diagLen = Math.hypot(width, Math.max(1.0, height - 1.0));
  const diagGeo = new THREE.CylinderGeometry(0.045, 0.045, diagLen, 6);
  diagGeo.rotateZ(Math.PI / 2);
  const diagAngle = Math.atan2(Math.max(1.0, height - 1.0), width);

  const diagA = new THREE.Mesh(diagGeo, beamMat);
  diagA.position.set(0, height * 0.5, 0);
  diagA.rotation.z = diagAngle;
  const diagB = new THREE.Mesh(diagGeo, beamMat);
  diagB.position.set(0, height * 0.5, 0);
  diagB.rotation.z = -diagAngle;
  root.add(diagA, diagB);
  beams.push(diagA, diagB);

  return {
    root,
    beams,
    beamMat,
    pylonMats: [postMat],
    pylons,
  };
}

