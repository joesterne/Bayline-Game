import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gameAudio } from './audio';
import {
  accrueRentalIncome,
  advanceToNextDayMissions,
  applyCrimeHeat,
  applyDamage,
  awardCareerXp,
  checkSpatialMissionProgress,
  recordMissionAction,
  TECH_COMPANIES,
  tickStockMarket,
  tickVitals,
  WEAPONS,
} from './economy';
import { recordNpcCombatEncounter } from './npcReputation';
import {
  applyHumanAppearanceToRig,
  ArticulatedHumanRig,
  createGoldenGateBridge,
  createHumanRig,
  createPoliceCruiserRig,
  createPoliceOfficerRig,
  createReconDroneRig,
  createSanFranciscoBuilding,
  createSecurityLaserGridRig,
  createTrafficVehicleRig,
  createVehicleRig,
  ReconDroneRig,
  SecurityLaserGridRig,
  VehicleRig,
} from './models';
import {
  BAY_WATERLINE_X,
  CITY_MAX_Z,
  CITY_MIN_X,
  getDistrictName,
  GOLDEN_GATE_PARK_BOUNDS,
  groundHeightAt,
  NORTH_BAY_WATERLINE_Z,
  PLAYER_SPAWN,
  resolveWorldCollisions,
  SF_BUILDINGS,
  SF_ROADS,
} from './sfMap';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  CompanyId,
  DroneGuardMarker,
  DroneLaserGridMarker,
  EconomyState,
  FloatingDamageNumber,
  GamePhase,
  GuardArchetype,
  HitMarkerKind,
  HitMarkerState,
  HudSnapshot,
  InteractPrompt,
  MinimapActor,
  NpcChatTarget,
  NpcDialogueLine,
  PhotoModeSettings,
  PlayerAppearance,
  VehicleModelId,
  WeaponId,
  WeatherState,
} from './types';
import {
  clampDronePosition,
  DRONE_PULSE_BATTERY_COST,
  evaluateDroneReconScan,
  formatGuardRoleLabel,
  getReconDroneSpecs,
  isSegmentBlockedByBuildings,
  projectGuardMarkerToHud,
  projectLaserGridMarkerToHud,
  rechargeDroneBattery,
  SECURITY_LASER_GRIDS,
  SecurityLaserGridSpec,
  stepDroneBattery,
} from './reconDrone';
import {
  computeCameraLookDelta,
  createDefaultTouchInput,
  TouchInputState,
} from './touchControls';
import {
  applyCombatImpact,
  CombatPhysicsState,
  createCombatPhysicsState,
  resetCombatPhysicsState,
  stepCombatPhysics,
} from './combatPhysics';
import {
  buildHudDamageNumber,
  computeSpeedLinesIntensity,
  DEFAULT_PHOTO_MODE,
  getPhotoFilterCss,
  stepVehicleDrift,
  stepWorldDamageEvents,
  WorldDamageEvent,
} from './combatFeedback';
import {
  DialogueCandidate,
  findNearestDialogueNpc,
  selectContextualNpcDialogue,
} from './dialogue';
import { computeCityNewsImpact } from './news';
import {
  BlendedWeatherValues,
  blendWeatherInPlace,
  computeWeatherAmbientAudioProfile,
  createBlendedWeather,
  nextWeatherState,
  WEATHER_PROFILES,
} from './weather';
import {
  computePoliceSirenProfile,
  computeWantedPostFxState,
  getWantedTier,
  INACTIVE_WANTED_POST_FX,
  tickWantedDecay,
} from './wanted';
import { WantedPostFxController } from './postProcessing';
import {
  computeTrafficTargetSpeed,
  createInitialTrafficFleet,
  pickProceduralTrafficSpawn,
  stepTrafficVehicle,
  TRAFFIC_CONFIG,
  TrafficArchetype,
  TrafficObstacle,
  TrafficSpawnPlacement,
} from './traffic';
import { computeDistrictSoundscapeProfile } from './soundscape';
import {
  computeOutfitWeatherEffects,
  HAIR_COLORS,
  OUTFITS,
  SKIN_TONES,
} from './wardrobe';

// Pre-allocated scratch math objects (Zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _projVec = new THREE.Vector3();

interface VehicleEntity {
  id: string;
  modelId: VehicleModelId;
  archetype?: TrafficArchetype;
  name: string;
  isPlayerOwned: boolean;
  isTraffic: boolean;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  lateralVel: number;
  driftYawOffset: number;
  driftIntensity: number;
  skidDistanceAccum: number;
  cruiseSpeed: number;
  topSpeed: number;
  acceleration: number;
  handling: number;
  wheelSpin: number;
  laneIndex: number;
  laneCoord: number;
  trafficAxis?: 'x' | 'z';
  trafficDir?: 1 | -1;
  isBraking: boolean;
  lastIntersectionKey: string;
  turnCooldown: number;
}

interface GuardEntity {
  id: string;
  archetype: GuardArchetype;
  companyId: CompanyId;
  rig: ArticulatedHumanRig;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  speed: number;
  gaitPhase: number;
  alerted: boolean;
  hiddenBehindWall: boolean;
  state: 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'ko';
  stateTimer: number;
  hitFlashTimer: number;
  chargeDirX: number;
  chargeDirZ: number;
  stunTimer: number;
  strafeSign: number;
  physics: CombatPhysicsState;
}

interface SecurityLaserGridEntity {
  spec: SecurityLaserGridSpec;
  rig: SecurityLaserGridRig;
  y: number;
}

interface PedestrianEntity {
  id: string;
  speaker: string;
  rig: ArticulatedHumanRig;
  umbrella: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  axis: 'x' | 'z';
  dir: 1 | -1;
  speed: number;
  gait: number;
  hitFlashTimer: number;
  fleeTimer: number;
  physics: CombatPhysicsState;
}

interface PoliceOfficerEntity {
  id: string;
  heavySwat: boolean;
  active: boolean;
  rig: ArticulatedHumanRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  gaitPhase: number;
  state: 'chase' | 'windup' | 'attack' | 'recover' | 'ko';
  stateTimer: number;
  hitFlashTimer: number;
  stunTimer: number;
  strafeSign: number;
  physics: CombatPhysicsState;
}

interface PoliceCruiserEntity {
  id: string;
  rig: VehicleRig;
  x: number;
  y: number;
  z: number;
  homeX: number;
  homeZ: number;
  yaw: number;
  speed: number;
  wheelSpin: number;
  pursuing: boolean;
  patrolAxis: 'x' | 'z';
  patrolDir: 1 | -1;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

interface TracerBeam {
  mesh: THREE.Mesh;
  life: number;
}

export interface EngineCallbacks {
  getEconomy: () => EconomyState;
  updateEconomy: (updater: (prev: EconomyState) => EconomyState) => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOpenCampus: (companyId: CompanyId) => void;
  onRestAtProperty: () => void;
  onToggleInventory: () => void;
  onToggleCharacter?: () => void;
  onTogglePhone: () => void;
  onOpenNpcChat: (target: NpcChatTarget) => void;
  onTogglePause: () => void;
  onPlayerDefeated: () => void;
}

interface SkidMarkSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  alpha: number;
}

const MAX_PARTICLES = 180;
const MAX_SKID_MARKS = 260;
const RAIN_COUNT = 420;

export class SanFranciscoEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private postFx: WantedPostFxController;
  private textures: ProceduralTexturePack;
  private waterMesh!: THREE.Mesh;
  private beaconMeshes: THREE.Mesh[] = [];
  private missionBeacon!: THREE.Group;
  private buildingMeshes: THREE.Object3D[] = [];

  // Procedural Weather System
  private weatherState: WeatherState = 'clear';
  private blendedWeather: BlendedWeatherValues = createBlendedWeather('clear');
  private weatherAutoTimer = 95;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private skyMat!: THREE.ShaderMaterial;
  private roadMaterials: THREE.MeshStandardMaterial[] = [];
  private lampBulbMat!: THREE.MeshStandardMaterial;
  private rainMesh!: THREE.InstancedMesh;
  private rainMat!: THREE.MeshBasicMaterial;
  private rainX = new Float32Array(RAIN_COUNT);
  private rainY = new Float32Array(RAIN_COUNT);
  private rainZ = new Float32Array(RAIN_COUNT);
  private rainSpeed = new Float32Array(RAIN_COUNT);

  // Protagonist state
  private playerRig!: ArticulatedHumanRig;
  private px = PLAYER_SPAWN.x;
  private py = 0;
  private pz = PLAYER_SPAWN.z;
  private pvx = 0;
  private pvy = 0;
  private pvz = 0;
  private pyaw = PLAYER_SPAWN.yaw;
  private pgait = 0;
  private stepDistAccum = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private squashX = 1;
  private squashY = 1;
  private attackCooldown = 0;
  private attackSwingTimer = 0;
  private playerHitFlash = 0;

  // Vehicle driving & procedural traffic state
  private vehicles: VehicleEntity[] = [];
  private activeVehicle: VehicleEntity | null = null;
  private trafficIdSeq = 1;
  private trafficSpawnCooldown = 0;
  private trafficObstacles: TrafficObstacle[] = [];

  // NPCs & Enemies
  private guards: GuardEntity[] = [];
  private pedestrians: PedestrianEntity[] = [];
  private policeOfficers: PoliceOfficerEntity[] = [];
  private policeCruisers: PoliceCruiserEntity[] = [];
  private policeSirenCooldown = 0;
  private lastObservedWantedLevel = 0;
  private attackTokenCount = 0;

  // Context-aware NPC Dialogue state
  private activeDialogue: NpcDialogueLine | null = null;
  private activeDialogueTimer = 0;
  private dialogueCooldown = 0.45;
  private lastDialogueText = '';
  private lastDialogueWantedLevel = 0;
  private dialogueCandidates: DialogueCandidate[] = [];

  // Combat Hit-Marker & Floating Damage HUD feedback state
  private activeHitMarker: HitMarkerState | null = null;
  private hitMarkerTimer = 0;
  private hitMarkerDuration = 0.28;
  private nextHitMarkerId = 1;
  private damageEvents: WorldDamageEvent[] = [];
  private nextDamageId = 1;

  // Pooled particles, tire skid marks, tracers & dynamic muzzle flash rig
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private skidMesh!: THREE.InstancedMesh;
  private skidMarks: SkidMarkSlot[] = [];
  private skidCursor = 0;
  private muzzleFlashGroup!: THREE.Group;
  private muzzleFlashMat!: THREE.MeshBasicMaterial;
  private muzzleLight!: THREE.PointLight;
  private muzzleFlashTimer = 0;
  private tracers: TracerBeam[] = [];

  // Camera, Feel & Photo Mode (camYaw = 0 means camera sits at +Z behind player looking -Z north)
  private camYaw = 0;
  private camPitch = 0.14;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private titleAngle = -0.35;
  private trauma = 0;
  private fovPunch = 0;
  private hitstopTimer = 0;
  private raycaster = new THREE.Raycaster();
  private photoMode: PhotoModeSettings = { ...DEFAULT_PHOTO_MODE };
  private photoCamPos = new THREE.Vector3();
  private photoCamYaw = 0;
  private photoCamPitch = 0.14;
  private pendingDriftAccum = 0;

  // SkyPulse Recon Drone & Thermal Imaging state
  private droneRig!: ReconDroneRig;
  private laserGrids: SecurityLaserGridEntity[] = [];
  private droneActive = false;
  private droneThermalMode = false;
  private droneX = PLAYER_SPAWN.x;
  private droneY = 16;
  private droneZ = PLAYER_SPAWN.z;
  private droneYaw = 0;
  private droneCamYaw = 0;
  private droneCamPitch = 0.56;
  private dronePulseTimer = 0;
  private droneBattery = 100;
  private droneBatterySyncAccum = 0;

  // Simulation lifecycle
  private phase: GamePhase = 'title';
  private overlayOpen = false;
  private keysHeld = new Set<string>();
  private keysJustPressed = new Set<string>();
  private pointerDragging = false;
  private mouseFireHeld = false;
  private lastMouseX = 0;
  private lastMouseY = 0;
  private touchInput: TouchInputState = createDefaultTouchInput();
  private activeLookTouchId: number | null = null;
  private lastLookTouchX = 0;
  private lastLookTouchY = 0;
  private frameId = 0;
  private lastFrameMs = 0;
  private elapsed = 0;
  private hudSyncAccum = 0;
  private stockTickAccum = 0;
  private rentTickAccum = 0;
  private missionCheckAccum = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks, initialPhase: GamePhase = 'title') {
    this.container = container;
    this.callbacks = callbacks;
    this.phase = initialPhase;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    container.innerHTML = '';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    // Warm San Francisco Golden Hour sky & matching horizon mist
    const skyColor = new THREE.Color(0xc9b39c);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.FogExp2(0xc9b39c, 0.0044);

    // Mandatory studio PBR environment reflections (works on GPU & software WebGL)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.2, 680);
    this.postFx = new WantedPostFxController(
      this.renderer,
      this.scene,
      this.camera,
      this.isSoftwareGl,
      w,
      h,
    );
    this.container.dataset.postfxActive = '0';
    this.container.dataset.postfxIntensity = '0.000';
    this.container.dataset.nearbyPolice = '0';

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    this.setupLighting();
    this.buildSanFranciscoWorld();
    this.buildProtagonist();
    this.buildInitialVehicles();
    this.buildGuardsAndPedestrians();
    this.buildPolicePatrols();
    this.buildParticlePool();
    this.buildSkidMarkPool();
    this.buildMuzzleFlashRig();
    this.buildRainSystem();
    this.buildReconDrone();
    this.buildSecurityLaserGrids();
    this.container.dataset.droneActive = '0';
    this.container.dataset.droneThermal = '0';

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastFrameMs = performance.now();
    this.tick();
  }

  private setupLighting(): void {
    // Cool Pacific Sky / Warm Bay Asphalt Hemisphere Fill
    this.hemiLight = new THREE.HemisphereLight(0x9bc5e8, 0x5c4a3e, 0.85);
    this.hemiLight.position.set(0, 120, 0);
    this.scene.add(this.hemiLight);

    // Warm Golden-Hour California Sun Key Light (1 shadow caster on GPU)
    this.sunLight = new THREE.DirectionalLight(0xffdca8, 2.1);
    this.sunLight.position.set(-95, 115, 70);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      const d = 105;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.camera.near = 15;
      this.sunLight.shadow.camera.far = 290;
      this.sunLight.shadow.bias = -0.0005;
      this.sunLight.shadow.normalBias = 0.025;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cool Bay Rim Backlight to separate skyscraper silhouettes
    this.rimLight = new THREE.DirectionalLight(0x7cc4fa, 0.55);
    this.rimLight.position.set(110, 45, -100);
    this.scene.add(this.rimLight);
  }

  private buildSanFranciscoWorld(): void {
    // 1. Dynamic Procedural Sky Dome Gradient Shader (smoothly blends across Clear / Fog / Rain)
    const skyGeo = new THREE.SphereGeometry(560, 24, 14);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color(0x2a5687) },
        uHorizonColor: { value: new THREE.Color(0xe8a87c) },
        uFogColor: { value: new THREE.Color(0xc9b39c) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uFogColor;
        varying vec3 vWorldPos;
        void main() {
          float h = normalize(vWorldPos).y;
          float skyT = smoothstep(0.02, 0.58, max(0.0, h));
          vec3 col = mix(uHorizonColor, uTopColor, skyT);
          float mistT = 1.0 - smoothstep(-0.04, 0.16, h);
          col = mix(col, uFogColor, mistT);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyMesh = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(skyMesh);

    // 2. Sculpted San Francisco Peninsula Terrain Mesh covering expanded West / North / South districts
    const terrainCenterX = (CITY_MIN_X + BAY_WATERLINE_X) * 0.5;
    const terrainCenterZ = (NORTH_BAY_WATERLINE_Z + CITY_MAX_Z) * 0.5;
    const terrainW = BAY_WATERLINE_X - CITY_MIN_X + 100;
    const terrainH = CITY_MAX_Z - NORTH_BAY_WATERLINE_Z + 110;
    const terrainGeo = new THREE.PlaneGeometry(terrainW, terrainH, 72, 88);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i) + terrainCenterX;
      const vz = pos.getZ(i) + terrainCenterZ;
      pos.setXYZ(i, vx, groundHeightAt(vx, vz), vz);
    }
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.sidewalkMap,
      roughness: 0.9,
      metalness: 0.04,
    });
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // 2b. Golden Gate Park Emerald Meadow turf overlay
    const ggpW = GOLDEN_GATE_PARK_BOUNDS.maxX - GOLDEN_GATE_PARK_BOUNDS.minX;
    const ggpD = GOLDEN_GATE_PARK_BOUNDS.maxZ - GOLDEN_GATE_PARK_BOUNDS.minZ;
    const ggpCx = (GOLDEN_GATE_PARK_BOUNDS.minX + GOLDEN_GATE_PARK_BOUNDS.maxX) * 0.5;
    const ggpCz = (GOLDEN_GATE_PARK_BOUNDS.minZ + GOLDEN_GATE_PARK_BOUNDS.maxZ) * 0.5;
    const ggpGeo = new THREE.PlaneGeometry(ggpW, ggpD, 12, 12);
    ggpGeo.rotateX(-Math.PI / 2);
    const ggpPos = ggpGeo.attributes.position;
    for (let i = 0; i < ggpPos.count; i++) {
      const vx = ggpPos.getX(i) + ggpCx;
      const vz = ggpPos.getZ(i) + ggpCz;
      ggpPos.setXYZ(i, vx, groundHeightAt(vx, vz) + 0.035, vz);
    }
    ggpGeo.computeVertexNormals();
    const ggpMesh = new THREE.Mesh(
      ggpGeo,
      new THREE.MeshStandardMaterial({
        color: 0x3b6a42,
        roughness: 0.94,
        metalness: 0.01,
        polygonOffset: true,
        polygonOffsetFactor: -0.5,
      }),
    );
    ggpMesh.receiveShadow = true;
    this.scene.add(ggpMesh);

    // 3. San Francisco Bay & Pacific Water (extending seamlessly toward horizon fog)
    const waterGeo = new THREE.PlaneGeometry(1180, 1180, 1, 1);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e4d6b,
      roughness: 0.16,
      metalness: 0.35,
      clearcoat: 0.9,
      clearcoatRoughness: 0.15,
    });
    this.waterMesh = new THREE.Mesh(waterGeo, waterMat);
    this.waterMesh.position.set(20, -0.75, 0);
    this.scene.add(this.waterMesh);

    // 4. Embarcadero, Marina, Great Highway & Southern Perimeter Seawalls / Guardrails
    const seawallMat = new THREE.MeshStandardMaterial({ color: 0x737b84, roughness: 0.85 });
    const nsSpan = CITY_MAX_Z - NORTH_BAY_WATERLINE_Z + 6;
    const ewSpan = BAY_WATERLINE_X - CITY_MIN_X + 6;
    const midZ = (NORTH_BAY_WATERLINE_Z + CITY_MAX_Z) * 0.5;
    const midX = (CITY_MIN_X + BAY_WATERLINE_X) * 0.5;

    const eastWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, nsSpan), seawallMat);
    eastWall.position.set(BAY_WATERLINE_X - 0.5, 0.0, midZ);
    const westWall = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.2, nsSpan), seawallMat);
    westWall.position.set(CITY_MIN_X + 0.5, 0.0, midZ);
    const northWall = new THREE.Mesh(new THREE.BoxGeometry(ewSpan, 2.2, 2.2), seawallMat);
    northWall.position.set(midX, 0.0, NORTH_BAY_WATERLINE_Z + 1.5);
    const southWall = new THREE.Mesh(new THREE.BoxGeometry(ewSpan, 2.2, 2.2), seawallMat);
    southWall.position.set(midX, 0.0, CITY_MAX_Z - 0.5);
    this.scene.add(eastWall, westWall, northWall, southWall);

    // 5. Distant Marin Headlands & Coastal Natural Silhouettes across the Golden Gate & East Bay
    const headlandMat = new THREE.MeshStandardMaterial({
      color: 0x5c685e,
      roughness: 0.94,
      metalness: 0.02,
    });
    const ridgeCoords: [number, number, number, number, number][] = [
      [-155, -250, 150, 44, 70],
      [-15, -268, 175, 54, 75],
      [135, -252, 150, 36, 70],
      [185, 25, 68, 28, 240], // East Bay Hills silhouette across the water
      [-248, 35, 64, 24, 210], // Coastal Pacific headland silhouette
    ];
    for (const [rx, rz, rw, rh, rd] of ridgeCoords) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(rw * 0.65, rh, 7), headlandMat);
      hill.position.set(rx, rh * 0.35, rz);
      hill.scale.set(1.2, 1, rd / rw);
      this.scene.add(hill);
    }

    // 6. Iconic Golden Gate Bridge across the Northern Bay
    const ggBridge = createGoldenGateBridge();
    ggBridge.position.set(-28, -0.5, -188);
    ggBridge.rotation.y = 0.08;
    this.scene.add(ggBridge);

    // 7. San Francisco Street Grid (elevated +0.06 above terrain to prevent Z-fighting)
    for (const road of SF_ROADS) {
      const dx = road.x2 - road.x1;
      const dz = road.z2 - road.z1;
      const len = Math.hypot(dx, dz);
      const isNS = Math.abs(dz) > Math.abs(dx);
      const segments = Math.max(16, Math.round(len / 4));
      const geo = new THREE.PlaneGeometry(road.width, len, 3, segments);
      geo.rotateX(-Math.PI / 2);

      const cx = (road.x1 + road.x2) * 0.5;
      const cz = (road.z1 + road.z2) * 0.5;
      const angle = isNS ? 0 : Math.PI / 2;

      const rPos = geo.attributes.position;
      for (let i = 0; i < rPos.count; i++) {
        const lx = rPos.getX(i);
        const lz = rPos.getZ(i);
        const wx = cx + lx * Math.cos(angle) - lz * Math.sin(angle);
        const wz = cz + lx * Math.sin(angle) + lz * Math.cos(angle);
        const offset = isNS ? 0.14 : 0.175; // Stagger NS vs EW intersections cleanly over hill crests
        rPos.setY(i, groundHeightAt(wx, wz) + offset);
      }
      geo.computeVertexNormals();

      const roadMap = this.textures.asphaltMap.clone();
      roadMap.needsUpdate = true;
      roadMap.repeat.set(1, Math.max(1, len / 18));

      const roadMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: roadMap,
        bumpMap: this.textures.asphaltBump,
        bumpScale: 0.04,
        roughness: 0.84,
        metalness: 0.06,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      this.roadMaterials.push(roadMat);

      const roadMesh = new THREE.Mesh(geo, roadMat);
      roadMesh.position.set(cx, 0, cz);
      roadMesh.rotation.y = -angle;
      roadMesh.receiveShadow = true;
      this.scene.add(roadMesh);
    }

    // 8. Composite San Francisco Landmarks & Buildings
    for (const b of SF_BUILDINGS) {
      const baseY = groundHeightAt(b.x, b.z) - 0.15;
      const bGroup = createSanFranciscoBuilding(b, this.textures, baseY);
      this.scene.add(bGroup);
      this.buildingMeshes.push(bGroup);

      const beacon = bGroup.getObjectByName('interact_beacon') as THREE.Mesh | undefined;
      if (beacon) {
        this.beaconMeshes.push(beacon);
      }
    }

    // 9. Instanced SF Embarcadero Palm Trees, Street Cypresses & Golden Gate Park Pines (Zero draw call bloat)
    const treeCoords: [number, number][] = [];
    for (let z = -104; z <= 186; z += 18) {
      treeCoords.push([61.5, z]); // Embarcadero iconic palm boulevard
      treeCoords.push([46.5, z]);
    }
    for (let z = -92; z <= 180; z += 22) {
      treeCoords.push([11, z]);
      treeCoords.push([25, z]);
      treeCoords.push([-25, z]);
      treeCoords.push([-61, z]);
      treeCoords.push([-97, z]);
      treeCoords.push([-133, z]);
      treeCoords.push([-169, z]);
    }
    // Lush Golden Gate Park tree groves around the Conservatory & de Young Tower
    for (let gx = -152; gx <= -100; gx += 13) {
      for (let gz = -50; gz <= -2; gz += 12) {
        if (Math.abs(gx + 108) < 12 && Math.abs(gz + 8) < 10) continue;
        if (Math.abs(gx + 144) < 10 && Math.abs(gz + 8) < 10) continue;
        if (Math.abs(gz + 26) < 7 || Math.abs(gx + 126) < 7) continue; // Keep streets clear
        treeCoords.push([gx + ((gz % 7) - 3) * 0.4, gz]);
      }
    }
    // Filter out trees that fall inside buildings or road asphalt corridors
    const isNearRoad = (px: number, pz: number, clearance: number): boolean => {
      for (const road of SF_ROADS) {
        const isNS = Math.abs(road.x1 - road.x2) < 0.01;
        const hw = road.width * 0.5 + clearance;
        if (isNS) {
          if (Math.abs(px - road.x1) < hw && pz >= Math.min(road.z1, road.z2) - clearance && pz <= Math.max(road.z1, road.z2) + clearance) {
            return true;
          }
        } else {
          if (Math.abs(pz - road.z1) < hw && px >= Math.min(road.x1, road.x2) - clearance && px <= Math.max(road.x1, road.x2) + clearance) {
            return true;
          }
        }
      }
      return false;
    };

    const validTrees = treeCoords.filter(([tx, tz]) => {
      if (isNearRoad(tx, tz, 1.0)) return false;
      const check = resolveWorldCollisions(tx, tz, 1.5);
      return !check.collided;
    });

    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 5.2, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5344, roughness: 0.92 });
    const canopyGeo = new THREE.DodecahedronGeometry(1.9, 0);
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3b6e4c, roughness: 0.82 });

    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, validTrees.length);
    const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, validTrees.length);
    trunkInst.castShadow = !this.isSoftwareGl;
    canopyInst.castShadow = !this.isSoftwareGl;

    validTrees.forEach(([tx, tz], i) => {
      const ty = groundHeightAt(tx, tz);
      const s = 0.85 + ((i * 37) % 30) / 100; // ±15% scale variation
      _scale.set(s, s, s);
      _quat.setFromAxisAngle(_v1.set(0, 1, 0), i * 1.1);
      _v2.set(tx, ty + 2.6 * s, tz);
      _mat4.compose(_v2, _quat, _scale);
      trunkInst.setMatrixAt(i, _mat4);

      _scale.set(s * 1.15, s * 0.72, s * 1.15);
      _v2.set(tx, ty + 5.3 * s, tz);
      _mat4.compose(_v2, _quat, _scale);
      canopyInst.setMatrixAt(i, _mat4);

      _color.setHSL(0.34 + ((i % 5) - 2) * 0.015, 0.36, 0.3 + (i % 4) * 0.03);
      canopyInst.setColorAt(i, _color);
    });
    trunkInst.computeBoundingSphere();
    canopyInst.computeBoundingSphere();
    this.scene.add(trunkInst, canopyInst);

    // 10. Instanced SF Street Lamps along sidewalk curbs across expanded Avenues & Boulevards
    const lampCoords: [number, number][] = [];
    for (let z = -102; z <= 184; z += 26) {
      lampCoords.push([-155, z], [-119, z], [-83, z], [-47, z], [-12, z], [11.4, z], [24.6, z], [47.2, z]);
    }
    const validLamps = lampCoords.filter(
      ([lx, lz]) => !isNearRoad(lx, lz, 0.35) && !resolveWorldCollisions(lx, lz, 0.9).collided,
    );
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.2, 6);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.4, metalness: 0.8 });
    const bulbGeo = new THREE.SphereGeometry(0.28, 8, 8);
    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xfbbf24,
      emissiveIntensity: 1.1,
    });
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, validLamps.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeo, this.lampBulbMat, validLamps.length);
    validLamps.forEach(([lx, lz], i) => {
      const ly = groundHeightAt(lx, lz);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_v2.set(lx, ly + 3.1, lz), _quat, _scale);
      poleInst.setMatrixAt(i, _mat4);
      _mat4.compose(_v2.set(lx, ly + 6.25, lz), _quat, _scale);
      bulbInst.setMatrixAt(i, _mat4);
    });
    poleInst.computeBoundingSphere();
    bulbInst.computeBoundingSphere();
    this.scene.add(poleInst, bulbInst);

    // 11. Tracked Daily Mission Waypoint Beacon (subtle gold ground ring + vertical beam)
    const missionBeacon = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(1.6, 2.35, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.22;
    const pillarGeo = new THREE.CylinderGeometry(0.18, 0.55, 22, 12, 1, true);
    const pillarMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const pillarMesh = new THREE.Mesh(pillarGeo, pillarMat);
    pillarMesh.position.y = 11.2;
    missionBeacon.add(ringMesh, pillarMesh);
    missionBeacon.visible = false;
    this.missionBeacon = missionBeacon;
    this.scene.add(missionBeacon);
  }

  private buildReconDrone(): void {
    this.droneRig = createReconDroneRig();
    this.droneRig.root.visible = false;
    this.scene.add(this.droneRig.root);
  }

  private buildSecurityLaserGrids(): void {
    for (let i = 0; i < SECURITY_LASER_GRIDS.length; i++) {
      const spec = SECURITY_LASER_GRIDS[i];
      const rig = createSecurityLaserGridRig({
        width: spec.width,
        height: spec.height,
        beamCount: spec.beamCount,
      });
      const y = groundHeightAt(spec.x, spec.z);
      rig.root.position.set(spec.x, y, spec.z);
      rig.root.rotation.y = spec.yaw;
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.laserGrids.push({ spec, rig, y });
    }
  }

  private buildProtagonist(): void {
    this.playerRig = createHumanRig({
      jacketHex: 0x1e293b,
      pantsHex: 0x334155,
      skinHex: 0xdba984,
      accentHex: 0xf59e0b,
      contactShadowMap: this.textures.contactShadowMap,
    });
    this.py = groundHeightAt(this.px, this.pz);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw;
    const initEco = this.callbacks.getEconomy();
    this.syncEquippedWeaponMesh(initEco.inventory.equippedWeapon);
    this.syncPlayerAppearance(initEco.appearance);
    this.scene.add(this.playerRig.root);

    // Initialize GTA over-the-shoulder camera behind player looking north (-Z)
    this.camYaw = 0;
    this.camPos.set(this.px + 0.75, this.py + 2.6, this.pz + 6.5);
    this.camLook.set(this.px, this.py + 2.1, this.pz - 12);
  }

  private buildInitialVehicles(): void {
    const economy = this.callbacks.getEconomy();
    const starter = economy.vehicles.find((v) => v.id === economy.activeVehicleModel) ?? economy.vehicles[0];

    // 1. Player's personal car parked in clear view ahead-right along Market Blvd curb
    this.spawnVehicle({
      id: 'veh_player_main',
      modelId: starter.id,
      name: starter.name,
      isPlayerOwned: true,
      isTraffic: false,
      x: 22.1,
      z: 14.5,
      yaw: Math.PI,
      topSpeed: starter.topSpeed,
      acceleration: starter.acceleration,
      handling: starter.handling,
      bodyHex: starter.bodyHex,
      accentHex: starter.accentHex,
    });

    // 2. Procedural San Francisco Main-Road Traffic Fleet (18 varied SF vehicles across all 9 roads)
    this.seedProceduralTrafficFleet();
  }

  private seedProceduralTrafficFleet(): void {
    const occupied: Array<{ x: number; z: number }> = [];
    for (const v of this.vehicles) {
      occupied.push({ x: v.x, z: v.z });
    }
    const placements = createInitialTrafficFleet(
      this.px,
      this.pz,
      occupied,
      TRAFFIC_CONFIG.TARGET_TRAFFIC_COUNT,
    );
    for (const placement of placements) {
      this.spawnProceduralTrafficVehicle(placement);
    }
  }

  private spawnProceduralTrafficVehicle(placement: TrafficSpawnPlacement): VehicleEntity {
    const bp = placement.blueprint;
    return this.spawnVehicle({
      id: `traffic_${this.trafficIdSeq++}`,
      modelId: bp.modelId,
      archetype: bp.archetype,
      name: bp.name,
      isPlayerOwned: false,
      isTraffic: true,
      x: placement.x,
      z: placement.z,
      yaw: placement.yaw,
      cruiseSpeed: bp.cruiseSpeed,
      topSpeed: bp.topSpeed,
      acceleration: bp.acceleration,
      handling: bp.handling,
      bodyHex: bp.bodyHex,
      accentHex: bp.accentHex,
      laneIndex: placement.laneIndex,
      laneCoord: placement.laneCoord,
      trafficAxis: placement.axis,
      trafficDir: placement.dir,
    });
  }

  private disposeVehicleRig(rig: VehicleRig): void {
    this.scene.remove(rig.root);
    rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mat = mesh.material;
        if (Array.isArray(mat)) {
          for (const m of mat) m.dispose();
        } else if (mat) {
          mat.dispose();
        }
      }
    });
  }

  private spawnVehicle(spec: {
    id: string;
    modelId: VehicleModelId;
    archetype?: TrafficArchetype;
    name: string;
    isPlayerOwned: boolean;
    isTraffic: boolean;
    x: number;
    z: number;
    yaw: number;
    cruiseSpeed?: number;
    topSpeed: number;
    acceleration: number;
    handling: number;
    bodyHex: number;
    accentHex: number;
    laneIndex?: number;
    laneCoord?: number;
    trafficAxis?: 'x' | 'z';
    trafficDir?: 1 | -1;
  }): VehicleEntity {
    const rig =
      spec.isTraffic && spec.archetype
        ? createTrafficVehicleRig(
            spec.archetype,
            spec.modelId,
            spec.bodyHex,
            spec.accentHex,
            this.textures.contactShadowMap,
          )
        : createVehicleRig(
            spec.modelId,
            spec.bodyHex,
            spec.accentHex,
            this.textures.contactShadowMap,
          );
    const y = groundHeightAt(spec.x, spec.z) + 0.06;
    rig.root.position.set(spec.x, y, spec.z);
    rig.root.rotation.y = spec.yaw;
    this.scene.add(rig.root);

    const cruiseSpeed = spec.cruiseSpeed ?? 9.5;
    const entity: VehicleEntity = {
      id: spec.id,
      modelId: spec.modelId,
      archetype: spec.archetype,
      name: spec.name,
      isPlayerOwned: spec.isPlayerOwned,
      isTraffic: spec.isTraffic,
      rig,
      x: spec.x,
      y,
      z: spec.z,
      yaw: spec.yaw,
      speed: spec.isTraffic ? cruiseSpeed : 0,
      lateralVel: 0,
      driftYawOffset: 0,
      driftIntensity: 0,
      skidDistanceAccum: 0,
      cruiseSpeed,
      topSpeed: spec.topSpeed,
      acceleration: spec.acceleration,
      handling: spec.handling,
      wheelSpin: 0,
      laneIndex: spec.laneIndex ?? 0,
      laneCoord: spec.laneCoord ?? (spec.trafficAxis === 'z' ? spec.x : spec.z),
      trafficAxis: spec.trafficAxis,
      trafficDir: spec.trafficDir,
      isBraking: false,
      lastIntersectionKey: '',
      turnCooldown: 0,
    };
    this.vehicles.push(entity);
    return entity;
  }

  private buildGuardsAndPedestrians(): void {
    // 3 Distinct Corporate Security Archetypes patrolling SF Tech Campuses
    const guardSpecs: Array<{
      id: string;
      companyId: CompanyId;
      archetype: GuardArchetype;
      x: number;
      z: number;
      hiddenBehindWall?: boolean;
    }> = [
      { id: 'g_aether_1', companyId: 'aether', archetype: 'marksman', x: -10, z: 3 },
      { id: 'g_aether_2', companyId: 'aether', archetype: 'juggernaut', x: 10, z: 3 },
      { id: 'g_aether_hidden', companyId: 'aether', archetype: 'marksman', x: -7.6, z: -18.8, hiddenBehindWall: true },
      { id: 'g_quantis_1', companyId: 'quantis', archetype: 'enforcer', x: 26, z: 3 },
      { id: 'g_quantis_2', companyId: 'quantis', archetype: 'marksman', x: 45, z: 3 },
      { id: 'g_quantis_hidden', companyId: 'quantis', archetype: 'juggernaut', x: 28.8, z: -18.2, hiddenBehindWall: true },
      { id: 'g_helios_1', companyId: 'helios', archetype: 'enforcer', x: 26, z: 38 },
      { id: 'g_helios_2', companyId: 'helios', archetype: 'juggernaut', x: 44, z: 38 },
      { id: 'g_helios_hidden', companyId: 'helios', archetype: 'enforcer', x: 28.8, z: 18.2, hiddenBehindWall: true },
      { id: 'g_bayline_1', companyId: 'bayline', archetype: 'enforcer', x: -10, z: 39 },
      { id: 'g_bayline_2', companyId: 'bayline', archetype: 'marksman', x: 10, z: 39 },
      { id: 'g_bayline_hidden', companyId: 'bayline', archetype: 'marksman', x: -7.6, z: 17.2, hiddenBehindWall: true },
    ];

    for (const gs of guardSpecs) {
      const palette =
        gs.archetype === 'juggernaut'
          ? { jacket: 0x27272a, pants: 0x18181b, accent: 0xef4444, scale: 1.15, hp: 135, speed: 4.5, weapon: 'emp' as WeaponId }
          : gs.archetype === 'marksman'
            ? { jacket: 0x1e3a5f, pants: 0x1e293b, accent: 0x38bdf8, scale: 1.0, hp: 75, speed: 5.2, weapon: 'carbine' as WeaponId }
            : { jacket: 0x1f2937, pants: 0x111827, accent: 0xf59e0b, scale: 1.0, hp: 85, speed: 6.1, weapon: 'taser' as WeaponId };

      const rig = createHumanRig({
        jacketHex: palette.jacket,
        pantsHex: palette.pants,
        skinHex: 0xd4a373,
        accentHex: palette.accent,
        scale: palette.scale,
        archetype: gs.archetype,
        contactShadowMap: this.textures.contactShadowMap,
      });
      rig.weaponMeshes[palette.weapon].visible = true;

      const y = groundHeightAt(gs.x, gs.z);
      rig.root.position.set(gs.x, y, gs.z);
      this.scene.add(rig.root);

      this.guards.push({
        id: gs.id,
        archetype: gs.archetype,
        companyId: gs.companyId,
        rig,
        x: gs.x,
        y,
        z: gs.z,
        homeX: gs.x,
        homeZ: gs.z,
        yaw: 0,
        vx: 0,
        vz: 0,
        hp: palette.hp,
        maxHp: palette.hp,
        speed: palette.speed,
        gaitPhase: Math.random() * Math.PI * 2,
        alerted: false,
        hiddenBehindWall: Boolean(gs.hiddenBehindWall),
        state: 'patrol',
        stateTimer: 1.5,
        hitFlashTimer: 0,
        chargeDirX: 0,
        chargeDirZ: 1,
        stunTimer: 0,
        strafeSign: Math.random() < 0.5 ? -1 : 1,
        physics: createCombatPhysicsState(),
      });
    }

    // Ambient San Francisco pedestrians walking sidewalks across expanded neighborhoods
    const pedColors = [0x3b82f6, 0xe11d48, 0x059669, 0xd97706, 0x6366f1, 0x475569];
    const pedSpawns: [number, number, 'x' | 'z', 1 | -1][] = [
      [11.5, -18, 'z', 1],
      [24.5, 30, 'z', -1],
      [47.5, -24, 'z', 1],
      [47.5, 36, 'z', -1],
      [-11.5, 4, 'z', 1],
      [-24.5, -35, 'z', 1],
      [6, 16.5, 'x', 1],
      [-20, 4.2, 'x', -1],
      [23.5, 19.5, 'z', -1],
      [-11.5, 22, 'z', -1],
      [-96, -18, 'z', 1],     // Golden Gate Park stroller
      [-120, -20, 'x', 1],    // GGP Conservatory path
      [-120, -92, 'x', -1],   // Presidio Reserve
      [-60, -92, 'x', 1],     // Marina Bayfront
      [-132, 38, 'z', 1],     // Twin Peaks ridge walker
      [-84, 52, 'x', -1],     // Haight / Mission border
      [12, 110, 'z', 1],      // Mission Bay biotech plaza
      [24, 146, 'z', -1],     // Mission Bay Arena crowd
      [-24, 134, 'z', 1],     // Dogpatch artisan walk
      [-58, 146, 'x', 1],     // Dogpatch / 20th St
      [-156, 110, 'z', 1],    // Outer Sunset avenue
      [-156, 16, 'z', -1],    // Ocean corridor runner
    ];
    const umbrellaColors = [0xdc2626, 0x0284c7, 0xd97706, 0x1e293b, 0x059669, 0x7c3aed];
    const shaftGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.92, 6);
    const canopyGeo = new THREE.ConeGeometry(0.62, 0.28, 8);
    const handleMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5, metalness: 0.6 });

    const pedNames = [
      'FiDi Analyst',
      'Market St Commuter',
      'Embarcadero Jogger',
      'Waterfront Local',
      'SoMa Engineer',
      'Nob Hill Resident',
      'Mission Local',
      'Bay Area Founder',
      'Market St Barista',
      'SoMa Designer',
      'Park Botanist',
      'Conservatory Visitor',
      'Presidio Trail Runner',
      'Marina Sailor',
      'Twin Peaks Hiker',
      'Haight Vintage Curator',
      'Mission Bay Researcher',
      'Arena Concertgoer',
      'Dogpatch Maker',
      'Potrero Architect',
      'Sunset Surfer',
      'Ocean Beach Runner',
    ];

    pedSpawns.forEach(([px, pz, axis, dir], idx) => {
      const rig = createHumanRig({
        jacketHex: pedColors[idx % pedColors.length],
        pantsHex: 0x334155,
        skinHex: idx % 2 === 0 ? 0xe0b592 : 0x9c6b4e,
        accentHex: 0xe2e8f0,
        contactShadowMap: this.textures.contactShadowMap,
      });

      // Composite procedural commuter umbrella deployed during rainy SF storms
      const umbrella = new THREE.Group();
      const shaft = new THREE.Mesh(shaftGeo, handleMat);
      shaft.position.y = 0.44;
      const canopyMat = new THREE.MeshStandardMaterial({
        color: umbrellaColors[idx % umbrellaColors.length],
        roughness: 0.35,
        metalness: 0.08,
        side: THREE.DoubleSide,
      });
      const canopy = new THREE.Mesh(canopyGeo, canopyMat);
      canopy.position.y = 0.88;
      const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.1, 6), handleMat);
      finial.position.y = 1.05;
      umbrella.add(shaft, canopy, finial);
      umbrella.position.set(0, -0.56, 0.14);
      umbrella.rotation.x = 1.2;
      umbrella.visible = false;
      rig.leftArm.add(umbrella);

      rig.root.position.set(px, groundHeightAt(px, pz), pz);
      this.scene.add(rig.root);
      this.pedestrians.push({
        id: `ped_${idx}`,
        speaker: pedNames[idx % pedNames.length],
        rig,
        umbrella,
        x: px,
        z: pz,
        yaw: axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2,
        axis,
        dir,
        speed: 2.3 + (idx % 3) * 0.45,
        gait: idx * 1.3,
        hitFlashTimer: 0,
        fleeTimer: 0,
        physics: createCombatPhysicsState(),
      });
    });
  }

  private buildPolicePatrols(): void {
    // 4 SFPD Interceptor Cruisers patrolling SF corridors across the expanded city
    const cruiserSpecs: Array<{ id: string; x: number; z: number; axis: 'x' | 'z'; dir: 1 | -1 }> = [
      { id: 'sfpd_cruiser_1', x: 18, z: -38, axis: 'z', dir: 1 },
      { id: 'sfpd_cruiser_2', x: -18, z: 42, axis: 'z', dir: -1 },
      { id: 'sfpd_cruiser_3', x: -90, z: -26, axis: 'x', dir: 1 },
      { id: 'sfpd_cruiser_4', x: -54, z: 122, axis: 'z', dir: -1 },
    ];
    for (const cs of cruiserSpecs) {
      const rig = createPoliceCruiserRig(this.textures.contactShadowMap);
      const y = groundHeightAt(cs.x, cs.z);
      const yaw = cs.axis === 'z' ? (cs.dir > 0 ? 0 : Math.PI) : cs.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      rig.root.position.set(cs.x, y, cs.z);
      rig.root.rotation.y = yaw;
      this.scene.add(rig.root);
      this.policeCruisers.push({
        id: cs.id,
        rig,
        x: cs.x,
        y,
        z: cs.z,
        homeX: cs.x,
        homeZ: cs.z,
        yaw,
        speed: 9.5,
        wheelSpin: 0,
        pursuing: false,
        patrolAxis: cs.axis,
        patrolDir: cs.dir,
      });
    }

    // 6 Pooled SFPD Patrol & Tactical Officers dispatched dynamically based on Wanted Level (1..5)
    for (let i = 0; i < 6; i++) {
      const heavySwat = i >= 3;
      const rig = createPoliceOfficerRig(heavySwat, this.textures.contactShadowMap);
      rig.weaponMeshes[heavySwat ? 'carbine' : 'pistol'].visible = true;
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.policeOfficers.push({
        id: `sfpd_officer_${i + 1}`,
        heavySwat,
        active: false,
        rig,
        x: 18,
        y: 0,
        z: -60,
        yaw: 0,
        vx: 0,
        vz: 0,
        hp: heavySwat ? 115 : 82,
        maxHp: heavySwat ? 115 : 82,
        baseSpeed: heavySwat ? 5.6 : 6.2,
        gaitPhase: Math.random() * Math.PI * 2,
        state: 'chase',
        stateTimer: 1.0,
        hitFlashTimer: 0,
        stunTimer: 0,
        strafeSign: i % 2 === 0 ? 1 : -1,
        physics: createCombatPhysicsState(),
      });
    }
  }

  private buildParticlePool(): void {
    const geo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        color: 0xffffff,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);
  }

  private buildSkidMarkPool(): void {
    const geo = new THREE.PlaneGeometry(0.32, 0.92);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x090b0f,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(geo, mat, MAX_SKID_MARKS);
    this.skidMesh.frustumCulled = false;

    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      this.skidMarks.push({ active: false, x: 0, y: -100, z: 0, yaw: 0, alpha: 0 });
      _mat4.makeScale(0, 0, 0);
      this.skidMesh.setMatrixAt(i, _mat4);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.skidMesh);
  }

  private buildMuzzleFlashRig(): void {
    this.muzzleFlashGroup = new THREE.Group();
    this.muzzleFlashMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const bladeGeo = new THREE.PlaneGeometry(0.46, 0.22);
    const b1 = new THREE.Mesh(bladeGeo, this.muzzleFlashMat);
    const b2 = new THREE.Mesh(bladeGeo, this.muzzleFlashMat);
    b2.rotation.x = Math.PI / 2;
    const b3 = new THREE.Mesh(bladeGeo, this.muzzleFlashMat);
    b3.rotation.y = Math.PI / 2;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), this.muzzleFlashMat);

    this.muzzleLight = new THREE.PointLight(0xfbbf24, 0, 12);
    this.muzzleFlashGroup.add(b1, b2, b3, core, this.muzzleLight);
    this.muzzleFlashGroup.visible = false;
    this.scene.add(this.muzzleFlashGroup);
  }

  private stampTireSkidMarks(v: VehicleEntity, intensity: number): void {
    const effectiveYaw = v.yaw + v.driftYawOffset;
    const sinY = Math.sin(effectiveYaw);
    const cosY = Math.cos(effectiveYaw);
    // Rear axle center (~1.3m behind center, track half-width ~0.78m)
    const rearX = v.x - sinY * 1.28;
    const rearZ = v.z - cosY * 1.28;
    const rightX = cosY * 0.78;
    const rightZ = -sinY * 0.78;

    const offsets: [number, number][] = [
      [rearX - rightX, rearZ - rightZ],
      [rearX + rightX, rearZ + rightZ],
    ];
    const yScale = 0.7 + Math.min(0.6, intensity * 0.65);

    for (const [sx, sz] of offsets) {
      const slot = this.skidMarks[this.skidCursor];
      this.skidCursor = (this.skidCursor + 1) % MAX_SKID_MARKS;
      slot.active = true;
      slot.x = sx;
      slot.y = groundHeightAt(sx, sz) + 0.095;
      slot.z = sz;
      slot.yaw = effectiveYaw;
      slot.alpha = Math.max(0.35, Math.min(1, intensity));

      _quat.setFromAxisAngle(_v1.set(0, 1, 0), slot.yaw);
      _scale.set(0.9 + intensity * 0.25, 1, yScale);
      _mat4.compose(_v2.set(slot.x, slot.y, slot.z), _quat, _scale);
      const idx = (this.skidCursor + MAX_SKID_MARKS - 1) % MAX_SKID_MARKS;
      this.skidMesh.setMatrixAt(idx, _mat4);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  private clearSkidMarks(): void {
    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < MAX_SKID_MARKS; i++) {
      this.skidMarks[i].active = false;
      this.skidMesh.setMatrixAt(i, _mat4);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  private triggerMuzzleFlash(x: number, y: number, z: number, yaw: number, colorHex: number, scale = 1.0): void {
    this.muzzleFlashGroup.position.set(x, y, z);
    this.muzzleFlashGroup.rotation.set(0, yaw, Math.random() * Math.PI);
    this.muzzleFlashGroup.scale.setScalar(scale);
    this.muzzleFlashMat.color.setHex(colorHex);
    this.muzzleFlashMat.opacity = 0.96;
    this.muzzleLight.color.setHex(colorHex);
    this.muzzleLight.intensity = 4.2 * scale;
    this.muzzleFlashGroup.visible = true;
    this.muzzleFlashTimer = 0.068;
  }

  private spawnDamageNumber(
    amount: number,
    worldX: number,
    worldY: number,
    worldZ: number,
    kind: HitMarkerKind,
    isCrit: boolean,
  ): void {
    const jitterX = (Math.random() - 0.5) * 0.45;
    this.damageEvents.push({
      id: this.nextDamageId++,
      amount,
      worldX: worldX + jitterX,
      worldY,
      worldZ,
      life: 0.72,
      maxLife: 0.72,
      kind,
      isCrit,
    });
    if (this.damageEvents.length > 18) {
      this.damageEvents.shift();
    }
  }

  private buildRainSystem(): void {
    const streakGeo = new THREE.BoxGeometry(0.025, 0.85, 0.025);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbe3ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(streakGeo, this.rainMat, RAIN_COUNT);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;

    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainX[i] = (Math.random() - 0.5) * 56;
      this.rainY[i] = Math.random() * 28;
      this.rainZ[i] = (Math.random() - 0.5) * 56;
      this.rainSpeed[i] = 22 + Math.random() * 10;
    }
    this.scene.add(this.rainMesh);
  }

  private emitParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: number,
    speed: number,
    size = 1.0,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.z = z;
      const theta = Math.random() * Math.PI * 2;
      const up = 0.3 + Math.random() * 0.9;
      slot.vx = Math.cos(theta) * speed * (0.4 + Math.random() * 0.8);
      slot.vy = up * speed;
      slot.vz = Math.sin(theta) * speed * (0.4 + Math.random() * 0.8);
      slot.maxLife = 0.28 + Math.random() * 0.28;
      slot.life = slot.maxLife;
      slot.size = size * (0.7 + Math.random() * 0.6);
      slot.color = colorHex;
    }
  }

  private spawnTracer(start: THREE.Vector3, end: THREE.Vector3, colorHex: number): void {
    const dist = start.distanceTo(end);
    const geo = new THREE.CylinderGeometry(0.032, 0.032, dist, 5);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.92,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(start).lerp(end, 0.5);
    mesh.lookAt(end);
    this.scene.add(mesh);
    this.tracers.push({ mesh, life: 0.09 });
  }

  // ---- Public Control API ----

  public setPhase(phase: GamePhase): void {
    const prevPhase = this.phase;
    this.phase = phase;
    if (phase === 'playing') {
      this.keysHeld.clear();
      this.keysJustPressed.clear();
      this.mouseFireHeld = false;
      this.clearTouchInput();
      if (prevPhase === 'title') {
        const sinY = Math.sin(this.camYaw);
        const cosY = Math.cos(this.camYaw);
        this.camPos.set(
          this.px + sinY * 5.6 + cosY * 0.78,
          this.py + 2.6,
          this.pz + cosY * 5.6 - sinY * 0.78,
        );
        this.camLook.set(this.px - sinY * 14, this.py + 2.2, this.pz - cosY * 14);
        this.camera.position.copy(this.camPos);
        this.camera.lookAt(this.camLook);
      }
    }
    if (phase !== 'playing' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  public setOverlayOpen(open: boolean): void {
    this.overlayOpen = open;
    if (open) {
      this.keysHeld.clear();
      this.keysJustPressed.clear();
      this.mouseFireHeld = false;
      this.clearTouchInput();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }

  public clearTouchInput(): void {
    this.touchInput = createDefaultTouchInput();
    this.activeLookTouchId = null;
  }

  public setTouchMove(x: number, y: number, autoSprint = false): void {
    this.touchInput.moveX = THREE.MathUtils.clamp(x, -1, 1);
    this.touchInput.moveY = THREE.MathUtils.clamp(y, -1, 1);
    this.touchInput.autoSprint = autoSprint;
  }

  public setTouchAction(
    action:
      | 'sprint'
      | 'fire'
      | 'brake'
      | 'gas'
      | 'reverse'
      | 'steerLeft'
      | 'steerRight'
      | 'ascend'
      | 'descend',
    active: boolean,
  ): void {
    if (this.phase !== 'playing' || this.overlayOpen) {
      if (!active) {
        this.clearTouchInput();
      }
      return;
    }
    switch (action) {
      case 'sprint':
        this.touchInput.sprintHeld = active;
        break;
      case 'fire':
        this.touchInput.fireHeld = active;
        if (active && !this.activeVehicle && !this.droneActive && !this.photoMode.active) {
          this.triggerPlayerAttack();
        }
        break;
      case 'brake':
        this.touchInput.brakeHeld = active;
        break;
      case 'gas':
        this.touchInput.gasHeld = active;
        break;
      case 'reverse':
        this.touchInput.reverseHeld = active;
        break;
      case 'steerLeft':
        this.touchInput.steerLeftHeld = active;
        break;
      case 'steerRight':
        this.touchInput.steerRightHeld = active;
        break;
      case 'ascend':
        this.touchInput.ascendHeld = active;
        break;
      case 'descend':
        this.touchInput.descendHeld = active;
        break;
    }
  }

  public triggerTouchJump(): void {
    if (this.phase !== 'playing' || this.overlayOpen || this.activeVehicle || this.droneActive || this.photoMode.active) {
      return;
    }
    this.keysJustPressed.add('Space');
  }

  public releaseTouchJump(): void {
    if (this.pvy > 2.5 && !this.activeVehicle && !this.photoMode.active && !this.droneActive) {
      this.pvy *= 0.48;
    }
  }

  public triggerTouchInteract(): void {
    if (this.phase !== 'playing' || this.overlayOpen || this.photoMode.active) return;
    if (this.droneActive) {
      this.triggerDronePulseScan();
      return;
    }
    if (this.activeVehicle) {
      this.keysJustPressed.add('KeyF');
      return;
    }
    // Trigger the currently active contextual prompt key (campus/property [E], vehicle [F], or NPC talk [T])
    this.keysJustPressed.add('KeyE');
    this.keysJustPressed.add('KeyF');
    this.keysJustPressed.add('KeyT');
  }

  public applyTouchCameraLook(dx: number, dy: number): void {
    if (this.phase !== 'playing' || this.overlayOpen) return;
    const { dYaw, dPitch } = computeCameraLookDelta(dx, dy);
    if (this.photoMode.active) {
      this.photoCamYaw += dYaw;
      this.photoCamPitch = THREE.MathUtils.clamp(this.photoCamPitch + dPitch, -1.1, 1.1);
    } else if (this.droneActive) {
      this.droneCamYaw += dYaw;
      this.droneCamPitch = THREE.MathUtils.clamp(this.droneCamPitch + dPitch, 0.14, 1.15);
    } else {
      this.camYaw += dYaw;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dPitch, 0.08, 0.72);
    }
  }

  public syncEquippedWeaponMesh(weaponId: WeaponId): void {
    if (!this.playerRig) return;
    (Object.keys(this.playerRig.weaponMeshes) as WeaponId[]).forEach((id) => {
      this.playerRig.weaponMeshes[id].visible = id === weaponId;
    });
  }

  public syncPlayerAppearance(appearance: PlayerAppearance): void {
    if (!this.playerRig) return;
    const outfit = OUTFITS[appearance.outfitId] ?? OUTFITS.commuter_hoodie;
    const skin = SKIN_TONES[appearance.skinToneId] ?? SKIN_TONES.warm;
    const hair = HAIR_COLORS[appearance.hairColorId] ?? HAIR_COLORS.obsidian;
    applyHumanAppearanceToRig(this.playerRig, {
      jacketHex: outfit.jacketHex,
      pantsHex: outfit.pantsHex,
      skinHex: skin.hex,
      accentHex: outfit.accentHex,
      hairHex: hair.hex,
      headgearId: appearance.headgearId,
      hasCoatHem: outfit.hasCoatHem,
    });
  }

  public summonOwnedVehicle(modelId: VehicleModelId): void {
    const eco = this.callbacks.getEconomy();
    const def = eco.vehicles.find((v) => v.id === modelId);
    if (!def) return;

    // Remove previous owned vehicle (if not currently driving it)
    const oldIdx = this.vehicles.findIndex((v) => v.isPlayerOwned && v !== this.activeVehicle);
    if (oldIdx !== -1) {
      this.scene.remove(this.vehicles[oldIdx].rig.root);
      this.vehicles.splice(oldIdx, 1);
    }

    // Place safely nearby ahead-right of player
    const spawnX = this.px + Math.sin(this.pyaw + 0.5) * 5.2;
    const spawnZ = this.pz + Math.cos(this.pyaw + 0.5) * 5.2;
    const safe = resolveWorldCollisions(spawnX, spawnZ, 2.5);

    this.spawnVehicle({
      id: `veh_owned_${Date.now()}`,
      modelId: def.id,
      name: def.name,
      isPlayerOwned: true,
      isTraffic: false,
      x: safe.x,
      z: safe.z,
      yaw: this.pyaw,
      topSpeed: def.topSpeed,
      acceleration: def.acceleration,
      handling: def.handling,
      bodyHex: def.bodyHex,
      accentHex: def.accentHex,
    });
    this.emitParticles(safe.x, groundHeightAt(safe.x, safe.z) + 0.8, safe.z, 18, 0x38bdf8, 5, 1.3);
  }

  public fastTravelTo(x: number, z: number, yaw = Math.PI): void {
    if (this.droneActive) {
      this.recallReconDrone();
    }
    if (this.activeVehicle) {
      this.activeVehicle = null;
      this.playerRig.root.visible = true;
    }
    if (this.photoMode.active) {
      this.photoMode = { ...this.photoMode, active: false, hideHud: false };
      this.renderer.domElement.style.filter = 'none';
      this.camera.rotation.z = 0;
      this.camera.fov = 60;
      this.camera.updateProjectionMatrix();
    }

    const safe = resolveWorldCollisions(x, z, 0.72);
    this.px = safe.x;
    this.pz = safe.z;
    this.py = groundHeightAt(this.px, this.pz);
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pyaw = yaw;
    this.grounded = true;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw;

    this.camYaw = yaw + Math.PI;
    this.camPitch = 0.14;
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    this.camPos.set(
      this.px + sinY * 5.6 + cosY * 0.78,
      this.py + 2.6,
      this.pz + cosY * 5.6 - sinY * 0.78,
    );
    this.camLook.set(this.px - sinY * 14, this.py + 2.2, this.pz - cosY * 14);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.emitParticles(this.px, this.py + 0.9, this.pz, 16, 0x38bdf8, 5, 1.15);
    this.hudSyncAccum = 0;
    if (this.phase === 'playing') {
      this.emitHudSnapshot(null, false);
    }
    if (!this.disposed) {
      this.postFx.render();
    }
  }

  public triggerCampusAlert(companyId: CompanyId): void {
    gameAudio.playAlarm();
    const wantedLevel = Math.max(1, this.callbacks.getEconomy().wantedLevel);
    gameAudio.playWantedEscalationSiren(wantedLevel);
    this.lastObservedWantedLevel = wantedLevel;
    this.trauma = Math.min(1, this.trauma + 0.45);
    for (const g of this.guards) {
      if (g.state === 'ko') continue;
      const dist = Math.hypot(g.x - this.px, g.z - this.pz);
      if (g.companyId === companyId || dist < 48) {
        g.alerted = true;
        g.state = 'chase';
      }
    }
  }

  public setWeather(state: WeatherState, silent = false): void {
    this.weatherState = state;
    this.weatherAutoTimer = 95;
    if (!silent) {
      const profile = WEATHER_PROFILES[state];
      const note =
        state === 'foggy'
          ? 'Weather: Coastal Fog rolling in — low guard visibility'
          : state === 'rainy'
            ? 'Weather: Pacific Rain — slick roads & hurried crowds'
            : 'Weather: Clear San Francisco Golden Hour';
      this.callbacks.updateEconomy((prev) => ({
        ...prev,
        notifications: [
          ...prev.notifications.slice(-3),
          { id: Date.now(), text: `${note} (${profile.label})`, tone: 'neutral', createdAt: Date.now() },
        ],
      }));
      gameAudio.playUiClick();
    }
    // Emit immediate HUD snapshot so weather button and HUD weather layer update without delay
    this.hudSyncAccum = 0;
    if (this.phase === 'playing') {
      this.emitHudSnapshot(null, false);
    }
  }

  public cycleWeather(): WeatherState {
    const next = nextWeatherState(this.weatherState);
    this.setWeather(next);
    return next;
  }

  public getWeather(): WeatherState {
    return this.weatherState;
  }

  public togglePhotoMode(): boolean {
    if (this.phase !== 'playing') return this.photoMode.active;
    const nextActive = !this.photoMode.active;
    if (nextActive) {
      this.photoCamPos.copy(this.camera.position);
      this.photoCamYaw = this.camYaw;
      this.photoCamPitch = this.camPitch;
      this.photoMode = { ...this.photoMode, active: true };
      this.keysHeld.clear();
      this.keysJustPressed.clear();
      this.mouseFireHeld = false;
    } else {
      this.photoMode = { ...this.photoMode, active: false, hideHud: false };
      this.renderer.domElement.style.filter = 'none';
      this.camera.rotation.z = 0;
      this.camera.fov = 60;
      this.camera.updateProjectionMatrix();
    }
    this.hudSyncAccum = 0.2;
    gameAudio.playUiClick();
    return this.photoMode.active;
  }

  public updatePhotoMode(patch: Partial<PhotoModeSettings>): void {
    this.photoMode = {
      ...this.photoMode,
      ...patch,
      fov: THREE.MathUtils.clamp(patch.fov ?? this.photoMode.fov, 30, 95),
      rollDeg: THREE.MathUtils.clamp(patch.rollDeg ?? this.photoMode.rollDeg, -20, 20),
    };
    if (!this.photoMode.active) {
      this.renderer.domElement.style.filter = 'none';
    } else {
      this.renderer.domElement.style.filter = getPhotoFilterCss(this.photoMode.filter);
    }
    this.hudSyncAccum = 0.2;
  }

  public capturePhotoDataUrl(): string | null {
    try {
      this.postFx.render();
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public deployReconDrone(): { ok: boolean; error?: string } {
    if (this.phase !== 'playing') {
      return { ok: false, error: 'Deploy drone during active play.' };
    }
    let eco = this.callbacks.getEconomy();
    if (!eco.recon.owned) {
      return { ok: false, error: 'Recon drone not owned.' };
    }
    if (eco.recon.battery <= 1) {
      if (eco.recon.batteryPacks > 0) {
        const recharged = rechargeDroneBattery(eco);
        if (recharged.ok) {
          this.callbacks.updateEconomy((prev) => rechargeDroneBattery(prev).state);
          eco = recharged.state;
        }
      } else {
        this.callbacks.updateEconomy((prev) => ({
          ...prev,
          notifications: [
            ...prev.notifications.slice(-3),
            {
              id: Date.now(),
              text: 'Recon Drone battery empty — buy cells in BayPhone Armory',
              tone: 'alert',
              createdAt: Date.now(),
            },
          ],
        }));
        gameAudio.playUiClick();
        return { ok: false, error: 'Drone battery empty — buy a Battery Cell in Armory.' };
      }
    }

    if (this.photoMode.active) {
      this.photoMode = { ...this.photoMode, active: false, hideHud: false };
      this.renderer.domElement.style.filter = 'none';
      this.camera.rotation.z = 0;
      this.camera.fov = 60;
      this.camera.updateProjectionMatrix();
    }

    this.droneActive = true;
    this.droneThermalMode = false;
    this.droneX = this.px;
    this.droneZ = this.pz;
    this.droneY = groundHeightAt(this.px, this.pz) + 15;
    this.droneYaw = this.pyaw;
    this.droneCamYaw = this.camYaw;
    this.droneCamPitch = 0.56;
    this.dronePulseTimer = 0.65;
    this.droneBattery = eco.recon.battery;
    this.droneBatterySyncAccum = 0;

    this.droneRig.root.position.set(this.droneX, this.droneY, this.droneZ);
    this.droneRig.root.rotation.y = this.droneYaw;
    this.droneRig.root.visible = true;
    this.container.dataset.droneActive = '1';

    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.mouseFireHeld = false;
    this.pointerDragging = false;

    this.applyThermalVisualState();
    this.emitParticles(this.px, this.py + 2.1, this.pz, 14, 0x22d3ee, 4.5, 0.9);
    gameAudio.playDroneDeploy();
    this.updateDroneCamera(1);
    this.runDroneScan(true, false);
    this.emitHudSnapshot(null, false);
    return { ok: true };
  }

  public recallReconDrone(reason?: string): void {
    if (!this.droneActive) return;
    const batterySnapshot = Math.round(this.droneBattery * 10) / 10;
    this.droneActive = false;
    this.droneThermalMode = false;
    this.droneRig.root.visible = false;
    this.dronePulseTimer = 0;
    this.container.dataset.droneActive = '0';
    this.applyThermalVisualState();
    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.mouseFireHeld = false;
    this.pointerDragging = false;

    this.camera.fov = 60;
    this.camera.rotation.z = 0;
    this.camera.updateProjectionMatrix();
    this.updateCamera(1);

    this.callbacks.updateEconomy((prev) => ({
      ...prev,
      recon: {
        ...prev.recon,
        battery: batterySnapshot,
      },
      notifications: reason
        ? [
            ...prev.notifications.slice(-3),
            { id: Date.now(), text: reason, tone: 'alert', createdAt: Date.now() },
          ]
        : prev.notifications,
    }));

    gameAudio.playDroneRecall();
    this.emitHudSnapshot(null, false);
  }

  public toggleDroneThermalMode(): boolean {
    if (!this.droneActive) return false;
    this.droneThermalMode = !this.droneThermalMode;
    this.applyThermalVisualState();
    gameAudio.playThermalToggle(this.droneThermalMode);
    if (this.droneThermalMode) {
      this.runDroneScan(true, false);
    }
    this.hudSyncAccum = 0;
    this.emitHudSnapshot(null, false);
    return this.droneThermalMode;
  }

  private applyThermalVisualState(): void {
    const thermalOn = this.droneActive && this.droneThermalMode;
    this.container.dataset.droneThermal = thermalOn ? '1' : '0';
    this.scene.environmentIntensity = thermalOn ? 0.14 : 1.0;

    for (let i = 0; i < this.guards.length; i++) {
      const g = this.guards[i];
      if (g.rig.thermalGroup) {
        g.rig.thermalGroup.visible = thermalOn && g.state !== 'ko';
      }
    }

    for (let i = 0; i < this.laserGrids.length; i++) {
      const lg = this.laserGrids[i];
      lg.rig.root.visible = thermalOn;
      lg.rig.beamMat.depthTest = !thermalOn;
      lg.rig.beamMat.opacity = thermalOn ? 0.94 : 0.45;
      lg.rig.beamMat.color.setHex(thermalOn ? 0xff2a6d : 0xef4444);
      for (let p = 0; p < lg.rig.pylonMats.length; p++) {
        lg.rig.pylonMats[p].depthTest = !thermalOn;
        lg.rig.pylonMats[p].color.setHex(thermalOn ? 0xfb7185 : 0x991b1b);
      }
      for (let b = 0; b < lg.rig.beams.length; b++) {
        lg.rig.beams[b].renderOrder = thermalOn ? 20 : 0;
      }
      for (let p = 0; p < lg.rig.pylons.length; p++) {
        lg.rig.pylons[p].renderOrder = thermalOn ? 20 : 0;
      }
    }

    if (this.droneRig) {
      this.droneRig.scanMat.color.setHex(thermalOn ? 0xfb923c : 0x22d3ee);
      this.droneRig.beaconMat.color.setHex(thermalOn ? 0xfb923c : 0x38bdf8);
      this.droneRig.beaconMat.emissive.setHex(thermalOn ? 0xea580c : 0x0ea5e9);
    }
  }

  public triggerDronePulseScan(): boolean {
    if (!this.droneActive) return false;
    const eco = this.callbacks.getEconomy();
    const specs = getReconDroneSpecs(eco.recon);
    if (this.droneBattery < 2) {
      this.recallReconDrone('Recon Drone battery depleted — returned to operator');
      return false;
    }

    this.droneBattery = stepDroneBattery(this.droneBattery, 1, DRONE_PULSE_BATTERY_COST);
    this.dronePulseTimer = 0.95;
    this.callbacks.updateEconomy((prev) => ({
      ...prev,
      recon: {
        ...prev.recon,
        battery: Math.round(this.droneBattery * 10) / 10,
      },
    }));

    this.emitParticles(
      this.droneX,
      this.droneY - 0.5,
      this.droneZ,
      18,
      this.droneThermalMode ? 0xfb923c : 0x22d3ee,
      7.5,
      1.15,
    );
    const spottedNew = this.runDroneScan(true, true, specs.pulseScanRadius);
    gameAudio.playDronePulseScan(spottedNew);
    this.emitHudSnapshot(null, false);
    return true;
  }

  public flyDroneToCampus(companyId: CompanyId): void {
    if (!this.droneActive) return;
    const company = TECH_COMPANIES[companyId];
    if (!company) return;
    const eco = this.callbacks.getEconomy();
    const specs = getReconDroneSpecs(eco.recon);
    const targetZ = company.z + 20;
    const clamped = clampDronePosition(this.px, this.pz, company.x, targetZ, specs.maxRange);
    this.droneBattery = stepDroneBattery(this.droneBattery, 1, 4);
    this.droneX = clamped.x;
    this.droneZ = clamped.z;
    this.droneY = groundHeightAt(this.droneX, this.droneZ) + 18;
    this.droneCamYaw = Math.atan2(this.droneX - company.x, this.droneZ - company.z);
    this.droneYaw = this.droneCamYaw + Math.PI;
    this.droneCamPitch = 0.48;
    this.dronePulseTimer = 0.85;
    this.droneRig.root.position.set(this.droneX, this.droneY, this.droneZ);
    this.droneRig.root.rotation.y = this.droneYaw;
    this.updateDroneCamera(1);
    this.runDroneScan(true, true, specs.pulseScanRadius);
    gameAudio.playDronePulseScan(1);
    this.emitHudSnapshot(null, false);
  }

  private runDroneScan(
    notifyOnFind: boolean,
    isPulse: boolean,
    radiusOverride?: number,
  ): number {
    const eco = this.callbacks.getEconomy();
    const specs = getReconDroneSpecs(eco.recon);
    const scanRadius = radiusOverride ?? specs.scanRadius;
    const companies = Object.values(TECH_COMPANIES).map((c) => ({
      id: c.id,
      name: c.name,
      x: c.x,
      z: c.z,
    }));
    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;
    const guardSamples = this.guards.map((g) => ({
      id: g.id,
      companyId: g.companyId,
      archetype: g.archetype,
      x: g.x,
      z: g.z,
      hp: g.hp,
      maxHp: g.maxHp,
      alerted: g.alerted,
      ko: g.state === 'ko',
      hidden: g.hiddenBehindWall,
      occluded: isSegmentBlockedByBuildings(camX, camY, camZ, g.x, g.y + 1.5, g.z),
    }));

    const res = evaluateDroneReconScan({
      recon: eco.recon,
      droneX: this.droneX,
      droneZ: this.droneZ,
      scanRadius,
      guards: guardSamples,
      companies,
      dayNumber: eco.dayNumber,
      gameTimeMinutes: eco.gameTimeMinutes,
      isPulse,
      thermalMode: this.droneThermalMode,
    });

    if (res.changed || isPulse) {
      this.callbacks.updateEconomy((prev) => {
        const latestRes = evaluateDroneReconScan({
          recon: prev.recon,
          droneX: this.droneX,
          droneZ: this.droneZ,
          scanRadius,
          guards: guardSamples,
          companies,
          dayNumber: prev.dayNumber,
          gameTimeMinutes: prev.gameTimeMinutes,
          isPulse,
          thermalMode: this.droneThermalMode,
        });
        let notifications = prev.notifications;
        if (notifyOnFind && (latestRes.newlySpottedGuardIds.length > 0 || latestRes.newlyScoutedCompanyIds.length > 0)) {
          const campusNames = latestRes.newlyScoutedCompanyIds
            .map((id) => TECH_COMPANIES[id]?.name)
            .filter(Boolean);
          const guardCount = latestRes.newlySpottedGuardIds.length;
          const parts: string[] = [];
          if (guardCount > 0) parts.push(`Spotted ${guardCount} guard${guardCount > 1 ? 's' : ''}`);
          if (campusNames.length > 0) parts.push(`Scouted ${campusNames.join(', ')} (-35% heist heat)`);
          notifications = [
            ...notifications.slice(-3),
            {
              id: Date.now(),
              text: `Drone Recon: ${parts.join(' · ')}`,
              tone: 'secret',
              createdAt: Date.now(),
            },
          ];
        }
        return {
          ...prev,
          recon: {
            ...latestRes.recon,
            battery: Math.round(this.droneBattery * 10) / 10,
          },
          notifications,
        };
      });
    }

    return res.newlySpottedGuardIds.length;
  }

  public resetRun(): void {
    if (this.activeVehicle) {
      this.activeVehicle = null;
      this.playerRig.root.visible = true;
    }
    this.px = PLAYER_SPAWN.x;
    this.pz = PLAYER_SPAWN.z;
    this.py = groundHeightAt(this.px, this.pz);
    this.pvx = 0;
    this.pvy = 0;
    this.pvz = 0;
    this.pyaw = PLAYER_SPAWN.yaw;
    this.camYaw = 0;
    this.camPitch = 0.14;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw;

    // Revive & reset guards
    for (const g of this.guards) {
      g.hp = g.maxHp;
      g.x = g.homeX;
      g.z = g.homeZ;
      g.y = groundHeightAt(g.x, g.z);
      g.alerted = false;
      g.state = 'patrol';
      g.stateTimer = 1.5;
      resetCombatPhysicsState(g.physics);
      g.rig.root.position.set(g.x, g.y, g.z);
      g.rig.bodyGroup.rotation.set(0, 0, 0);
      if (g.rig.telegraphRing) g.rig.telegraphRing.visible = false;
    }

    for (const ped of this.pedestrians) {
      ped.hitFlashTimer = 0;
      ped.fleeTimer = 0;
      resetCombatPhysicsState(ped.physics);
      ped.rig.bodyGroup.rotation.set(0, 0, 0);
    }

    // Stand down SFPD patrols, silence siren, clear dialogue & reset cruisers
    this.lastObservedWantedLevel = 0;
    this.activeDialogue = null;
    this.activeDialogueTimer = 0;
    this.dialogueCooldown = 0.45;
    this.lastDialogueText = '';
    this.lastDialogueWantedLevel = 0;
    this.activeHitMarker = null;
    this.hitMarkerTimer = 0;
    this.damageEvents = [];
    this.fovPunch = 0;
    this.pendingDriftAccum = 0;
    this.muzzleFlashTimer = 0;
    this.muzzleFlashGroup.visible = false;
    this.clearSkidMarks();
    this.droneActive = false;
    this.droneThermalMode = false;
    this.droneRig.root.visible = false;
    this.dronePulseTimer = 0;
    this.droneBattery = 100;
    this.container.dataset.droneActive = '0';
    this.applyThermalVisualState();
    this.photoMode = { ...DEFAULT_PHOTO_MODE };
    this.renderer.domElement.style.filter = 'none';
    this.camera.rotation.z = 0;
    this.container.dataset.lastHitKind = '';
    this.container.dataset.knockedDownCount = '0';
    for (const g of this.guards) {
      if (g.rig.spottedRing) g.rig.spottedRing.visible = false;
    }
    this.postFx.reset();
    this.container.dataset.postfxActive = '0';
    this.container.dataset.postfxIntensity = '0.000';
    this.container.dataset.nearbyPolice = '0';
    gameAudio.stopPoliceSiren();
    for (const p of this.policeOfficers) {
      p.active = false;
      p.hp = p.maxHp;
      p.state = 'chase';
      p.stunTimer = 0;
      p.hitFlashTimer = 0;
      resetCombatPhysicsState(p.physics);
      p.rig.root.visible = false;
      p.rig.bodyGroup.rotation.set(0, 0, 0);
      if (p.rig.telegraphRing) p.rig.telegraphRing.visible = false;
    }
    for (const c of this.policeCruisers) {
      c.x = c.homeX;
      c.z = c.homeZ;
      c.y = groundHeightAt(c.x, c.z);
      c.pursuing = false;
      c.speed = 9.5;
      c.rig.root.position.set(c.x, c.y, c.z);
      if (c.rig.sirenRed) c.rig.sirenRed.emissiveIntensity = 0.15;
      if (c.rig.sirenBlue) c.rig.sirenBlue.emissiveIntensity = 0.15;
    }

    // Rebuild procedural San Francisco traffic cleanly around spawn
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      if (!this.vehicles[i].isPlayerOwned) {
        this.disposeVehicleRig(this.vehicles[i].rig);
        this.vehicles.splice(i, 1);
      }
    }
    this.seedProceduralTrafficFleet();
    this.syncPlayerAppearance(this.callbacks.getEconomy().appearance);
  }

  // ---- Input Binding ----

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (code === 'Tab') {
      e.preventDefault();
      if (this.phase === 'playing') {
        this.callbacks.onTogglePhone();
      }
      return;
    }
    if (code === 'Escape') {
      if (this.droneActive && !this.overlayOpen) {
        this.recallReconDrone();
        return;
      }
      if (this.photoMode.active && !this.overlayOpen) {
        this.togglePhotoMode();
        return;
      }
      if (this.overlayOpen) {
        // Close open overlay via React
        this.callbacks.onTogglePause();
      } else if (this.phase === 'playing' || this.phase === 'paused') {
        this.callbacks.onTogglePause();
      }
      return;
    }
    const target = e.target as HTMLElement | null;
    const isTyping =
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      Boolean(target?.isContentEditable);

    if (code === 'F8' && this.phase === 'playing' && !this.overlayOpen) {
      e.preventDefault();
      this.togglePhotoMode();
      return;
    }
    if (isTyping) return;
    if (code === 'KeyH' && this.phase === 'playing' && !this.overlayOpen && this.photoMode.active) {
      this.updatePhotoMode({ hideHud: !this.photoMode.hideHud });
      return;
    }
    if (code === 'KeyP' && !this.overlayOpen && (this.phase === 'playing' || this.phase === 'paused')) {
      this.callbacks.onTogglePause();
      return;
    }
    if (code === 'KeyI' && this.phase === 'playing') {
      e.preventDefault();
      this.callbacks.onToggleInventory();
      return;
    }
    if (code === 'KeyC' && this.phase === 'playing') {
      e.preventDefault();
      this.callbacks.onToggleCharacter?.();
      return;
    }
    if (code === 'KeyN' && this.phase === 'playing' && !this.overlayOpen) {
      e.preventDefault();
      const localTargets = this.getLocalNpcTargets(1);
      if (localTargets.length > 0) {
        gameAudio.playUiClick();
        this.callbacks.onOpenNpcChat(localTargets[0]);
      }
      return;
    }
    if (code === 'KeyV' && this.phase === 'playing' && !this.overlayOpen) {
      this.cycleWeather();
      return;
    }
    if (this.phase !== 'playing' || this.overlayOpen) return;

    if (!this.keysHeld.has(code)) {
      this.keysJustPressed.add(code);
    }
    this.keysHeld.add(code);

    if (this.photoMode.active || this.droneActive) return;

    // Quick weapon switch [1-5]
    const weaponKeys: Record<string, WeaponId> = {
      Digit1: 'fists',
      Digit2: 'taser',
      Digit3: 'pistol',
      Digit4: 'carbine',
      Digit5: 'emp',
    };
    const wId = weaponKeys[code];
    if (wId) {
      const eco = this.callbacks.getEconomy();
      if (eco.inventory.ownedWeapons.includes(wId)) {
        this.callbacks.updateEconomy((prev) => ({
          ...prev,
          inventory: { ...prev.inventory, equippedWeapon: wId },
        }));
        this.syncEquippedWeaponMesh(wId);
        gameAudio.playUiClick();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
    if (e.code === 'Space' && this.pvy > 2.5 && !this.activeVehicle && !this.photoMode.active && !this.droneActive) {
      // Variable jump height cut on early Space release
      this.pvy *= 0.48;
    }
  };

  private onBlur = () => {
    this.keysHeld.clear();
    this.keysJustPressed.clear();
    this.mouseFireHeld = false;
    this.pointerDragging = false;
    this.clearTouchInput();
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.overlayOpen) return;
    if (e.target !== this.renderer.domElement) return;
    if (this.photoMode.active || this.droneActive) {
      this.pointerDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      return;
    }
    if (e.button === 0) {
      this.mouseFireHeld = true;
      this.triggerPlayerAttack();
    } else if (e.button === 2) {
      this.pointerDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.mouseFireHeld = false;
    if (this.photoMode.active || this.droneActive || e.button === 2) this.pointerDragging = false;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing' || this.overlayOpen) return;
    if (this.pointerDragging) {
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      if (this.photoMode.active) {
        this.photoCamYaw -= dx * 0.0055;
        this.photoCamPitch = THREE.MathUtils.clamp(this.photoCamPitch + dy * 0.0045, -1.1, 1.1);
      } else if (this.droneActive) {
        this.droneCamYaw -= dx * 0.0055;
        this.droneCamPitch = THREE.MathUtils.clamp(this.droneCamPitch + dy * 0.0045, 0.14, 1.15);
      } else {
        this.camYaw -= dx * 0.0055;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004, 0.08, 0.72);
      }
    }
  };

  private onCanvasTouchStart = (e: TouchEvent) => {
    if (this.phase !== 'playing' || this.overlayOpen) return;
    if (e.target !== this.renderer.domElement) return;
    if (this.activeLookTouchId === null && e.changedTouches.length > 0) {
      const t = e.changedTouches[0];
      this.activeLookTouchId = t.identifier;
      this.lastLookTouchX = t.clientX;
      this.lastLookTouchY = t.clientY;
    }
  };

  private onCanvasTouchMove = (e: TouchEvent) => {
    if (this.activeLookTouchId === null || this.phase !== 'playing' || this.overlayOpen) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.activeLookTouchId) {
        e.preventDefault();
        const dx = t.clientX - this.lastLookTouchX;
        const dy = t.clientY - this.lastLookTouchY;
        this.lastLookTouchX = t.clientX;
        this.lastLookTouchY = t.clientY;
        this.applyTouchCameraLook(dx, dy);
        break;
      }
    }
  };

  private onCanvasTouchEnd = (e: TouchEvent) => {
    if (this.activeLookTouchId === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === this.activeLookTouchId) {
        this.activeLookTouchId = null;
        break;
      }
    }
  };

  private onContextMenu = (e: MouseEvent) => {
    if (e.target === this.renderer.domElement) e.preventDefault();
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postFx.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('touchstart', this.onCanvasTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onCanvasTouchMove, { passive: false });
    window.addEventListener('touchend', this.onCanvasTouchEnd, { passive: true });
    window.addEventListener('touchcancel', this.onCanvasTouchEnd, { passive: true });
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('resize', this.onResize);
  }

  // ---- Combat & Actions ----

  private triggerPlayerAttack(): void {
    if (this.activeVehicle || this.attackCooldown > 0) return;
    const eco = this.callbacks.getEconomy();
    const wId = eco.inventory.equippedWeapon;
    const weapon = WEAPONS[wId];

    if (weapon.isRanged && (eco.inventory.ammo[wId] ?? 0) <= 0) {
      this.callbacks.updateEconomy((prev) => ({
        ...prev,
        notifications: [
          ...prev.notifications.slice(-3),
          { id: Date.now(), text: `${weapon.name} out of ammo — buy more in BayPhone Armory`, tone: 'alert', createdAt: Date.now() },
        ],
      }));
      gameAudio.playUiClick();
      return;
    }

    if (eco.vitals.stamina < weapon.staminaCost) return;

    this.attackCooldown = weapon.fireRate;
    this.attackSwingTimer = 0.22;
    this.pyaw = this.camYaw + Math.PI; // Snap aim forward along camera heading

    // Deduct ammo & stamina
    this.callbacks.updateEconomy((prev) => ({
      ...prev,
      vitals: {
        ...prev.vitals,
        stamina: Math.max(0, prev.vitals.stamina - weapon.staminaCost),
        staminaDelayTimer: 0.75,
      },
      inventory: {
        ...prev.inventory,
        ammo: weapon.isRanged
          ? { ...prev.inventory.ammo, [wId]: Math.max(0, (prev.inventory.ammo[wId] ?? 0) - 1) }
          : prev.inventory.ammo,
      },
    }));

    gameAudio.playWeaponFire(wId);
    this.trauma = Math.min(1, this.trauma + (wId === 'emp' ? 0.38 : wId === 'carbine' ? 0.16 : 0.22));
    this.fovPunch = Math.max(this.fovPunch, wId === 'emp' ? 4.2 : wId === 'carbine' ? 1.8 : 2.4);

    const fwdX = Math.sin(this.pyaw);
    const fwdZ = Math.cos(this.pyaw);
    const origin = _v1.set(this.px + fwdX * 0.72, this.py + 1.38, this.pz + fwdZ * 0.72);

    // Muzzle flash burst + sparks
    if (weapon.isRanged) {
      const flashHex = wId === 'emp' ? 0x22d3ee : wId === 'taser' ? 0x38bdf8 : 0xffcf56;
      const flashScale = wId === 'emp' ? 1.55 : wId === 'carbine' ? 1.15 : 0.95;
      this.triggerMuzzleFlash(origin.x, origin.y, origin.z, this.pyaw, flashHex, flashScale);
      this.emitParticles(origin.x, origin.y, origin.z, 7, flashHex, 6.2, 0.75);
    }

    // Check guard, active SFPD police, and pedestrian hits within forward aim cone & range
    let hitGuard: GuardEntity | null = null;
    let hitPolice: PoliceOfficerEntity | null = null;
    let hitPed: PedestrianEntity | null = null;
    let bestDist = weapon.range;

    for (const g of this.guards) {
      if (g.state === 'ko') continue;
      const dx = g.x - this.px;
      const dz = g.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > weapon.range || dist < 0.01) continue;
      const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
      const minCone = weapon.isRanged ? 0.84 : 0.42;
      if (dot >= minCone && dist < bestDist) {
        bestDist = dist;
        hitGuard = g;
        hitPolice = null;
        hitPed = null;
      }
    }

    for (const p of this.policeOfficers) {
      if (!p.active || p.state === 'ko') continue;
      const dx = p.x - this.px;
      const dz = p.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > weapon.range || dist < 0.01) continue;
      const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
      const minCone = weapon.isRanged ? 0.84 : 0.42;
      if (dot >= minCone && dist < bestDist) {
        bestDist = dist;
        hitPolice = p;
        hitGuard = null;
        hitPed = null;
      }
    }

    for (const ped of this.pedestrians) {
      const dx = ped.x - this.px;
      const dz = ped.z - this.pz;
      const dist = Math.hypot(dx, dz);
      if (dist > weapon.range || dist < 0.01) continue;
      const dot = (dx / dist) * fwdX + (dz / dist) * fwdZ;
      const minCone = weapon.isRanged ? 0.84 : 0.42;
      if (dot >= minCone && dist < bestDist) {
        bestDist = dist;
        hitPed = ped;
        hitGuard = null;
        hitPolice = null;
      }
    }

    const hitTargetPos = hitGuard
      ? _v2.set(hitGuard.x, hitGuard.y + 1.25, hitGuard.z)
      : hitPolice
        ? _v2.set(hitPolice.x, hitPolice.y + 1.25, hitPolice.z)
        : hitPed
          ? _v2.set(hitPed.x, groundHeightAt(hitPed.x, hitPed.z) + 1.2, hitPed.z)
          : _v2.set(origin.x + fwdX * weapon.range, origin.y - 0.15, origin.z + fwdZ * weapon.range);

    if (weapon.isRanged) {
      const beamHex = wId === 'emp' ? 0x22d3ee : wId === 'taser' ? 0x38bdf8 : 0xfde047;
      this.spawnTracer(origin.clone(), hitTargetPos.clone(), beamHex);
    }

    // Firing a loud weapon alerts nearby corporate security and spooks bystander witnesses
    if (wId === 'pistol' || wId === 'carbine' || wId === 'emp') {
      for (const g of this.guards) {
        if (g.state !== 'ko' && Math.hypot(g.x - this.px, g.z - this.pz) < 32) {
          g.alerted = true;
          if (g.state === 'patrol') g.state = 'chase';
        }
      }
      const witnessPeds = this.pedestrians.filter(
        (ped) =>
          ped !== hitPed &&
          ped.physics.posture !== 'knocked_down' &&
          Math.hypot(ped.x - this.px, ped.z - this.pz) < 10.5,
      );
      if (witnessPeds.length > 0) {
        this.callbacks.updateEconomy((prev) => {
          let next = prev;
          for (const wp of witnessPeds) {
            next = recordNpcCombatEncounter(next, {
              npcId: wp.id,
              speaker: wp.speaker,
              role: 'civilian',
              kind: 'witness_gunfire',
            }).state;
          }
          return next;
        });
      }
    }

    if (hitGuard) {
      hitGuard.hp -= weapon.damage;
      hitGuard.hitFlashTimer = 0.09;
      hitGuard.alerted = true;
      if (wId === 'taser' || wId === 'emp') {
        hitGuard.stunTimer = wId === 'emp' ? 2.4 : 1.8;
      }

      const isKill = hitGuard.hp <= 0;
      const impactDirX = hitGuard.x - this.px || fwdX;
      const impactDirZ = hitGuard.z - this.pz || fwdZ;
      // Face incoming impact so negative bodyPitch throws guard backward away from weapon
      hitGuard.yaw = Math.atan2(-impactDirX, -impactDirZ);
      const impact = applyCombatImpact(
        hitGuard.physics,
        wId,
        impactDirX,
        impactDirZ,
        hitGuard.archetype,
        isKill,
        hitGuard.strafeSign >= 0 ? 1 : -1,
      );
      if (impact.knockedDown && hitGuard.rig.telegraphRing) {
        hitGuard.rig.telegraphRing.visible = false;
      }

      this.triggerHitMarker(impact.hitKind, weapon.damage, wId);
      this.spawnDamageNumber(
        weapon.damage,
        hitGuard.x,
        hitGuard.y + 2.05 + hitGuard.physics.airY,
        hitGuard.z,
        impact.hitKind,
        isKill || impact.knockedDown,
      );
      gameAudio.playHit(isKill || impact.knockedDown || wId === 'emp');
      this.emitParticles(
        hitGuard.x,
        hitGuard.y + 1.2 + hitGuard.physics.airY,
        hitGuard.z,
        isKill || impact.knockedDown ? 22 : 11,
        wId === 'emp' ? 0x22d3ee : 0xf59e0b,
        isKill || impact.knockedDown ? 7.8 : 5.2,
        isKill || impact.knockedDown ? 1.2 : 0.88,
      );

      if (isKill) {
        hitGuard.state = 'ko';
        hitGuard.stateTimer = 14.0; // Respawn guard patrol later
        if (hitGuard.rig.telegraphRing) hitGuard.rig.telegraphRing.visible = false;
        this.hitstopTimer = 0.068; // Crisp KO hitstop
        this.trauma = Math.min(1, this.trauma + 0.38);
        this.fovPunch = Math.max(this.fovPunch, 3.6);

        const bounty = hitGuard.archetype === 'juggernaut' ? 580 : hitGuard.archetype === 'marksman' ? 350 : 240;
        let escalated = false;
        let newWantedLevel = 0;
        this.callbacks.updateEconomy((prev) => {
          const xpState = awardCareerXp(prev, 12).state;
          const withBounty: EconomyState = {
            ...xpState,
            cash: xpState.cash + bounty,
            reputation: xpState.reputation + 15,
            guardsNeutralized: xpState.guardsNeutralized + 1,
            notifications: [
              ...xpState.notifications.slice(-3),
              { id: Date.now(), text: `Security neutralized (+$${bounty} · +12 XP · +15 Rep)`, tone: 'cash', createdAt: Date.now() },
            ],
          };
          const withNpcRep = recordNpcCombatEncounter(withBounty, {
            npcId: hitGuard.id,
            speaker: `${TECH_COMPANIES[hitGuard.companyId].name} Security`,
            role: 'guard',
            kind: 'ko',
          }).state;
          const crimeRes = applyCrimeHeat(withNpcRep, 'neutralize_guard');
          escalated = crimeRes.escalated;
          newWantedLevel = crimeRes.wantedLevel;
          return recordMissionAction(crimeRes.state, { type: 'neutralize_guard' });
        });
        if (escalated) {
          this.lastObservedWantedLevel = newWantedLevel;
          gameAudio.playWantedEscalationSiren(newWantedLevel);
        }
      } else {
        this.hitstopTimer = impact.knockedDown ? 0.052 : 0.032;
        if (impact.knockedDown) {
          this.fovPunch = Math.max(this.fovPunch, 2.5);
        }
        const guardSpeaker = `${TECH_COMPANIES[hitGuard.companyId].name} Security`;
        const hitKind = impact.knockedDown ? 'knockdown' : 'hit';
        this.callbacks.updateEconomy(
          (prev) =>
            recordNpcCombatEncounter(prev, {
              npcId: hitGuard.id,
              speaker: guardSpeaker,
              role: 'guard',
              kind: hitKind,
            }).state,
        );
      }
    } else if (hitPolice) {
      hitPolice.hp -= weapon.damage;
      hitPolice.hitFlashTimer = 0.09;
      if (wId === 'taser' || wId === 'emp') {
        hitPolice.stunTimer = wId === 'emp' ? 2.2 : 1.6;
      }

      const isKill = hitPolice.hp <= 0;
      const impactDirX = hitPolice.x - this.px || fwdX;
      const impactDirZ = hitPolice.z - this.pz || fwdZ;
      hitPolice.yaw = Math.atan2(-impactDirX, -impactDirZ);
      const impact = applyCombatImpact(
        hitPolice.physics,
        wId,
        impactDirX,
        impactDirZ,
        hitPolice.heavySwat ? 'heavy_swat' : 'police',
        isKill,
        hitPolice.strafeSign >= 0 ? 1 : -1,
      );
      if (impact.knockedDown && hitPolice.rig.telegraphRing) {
        hitPolice.rig.telegraphRing.visible = false;
      }

      this.triggerHitMarker(impact.hitKind, weapon.damage, wId);
      this.spawnDamageNumber(
        weapon.damage,
        hitPolice.x,
        hitPolice.y + 2.05 + hitPolice.physics.airY,
        hitPolice.z,
        impact.hitKind,
        isKill || impact.knockedDown,
      );
      gameAudio.playHit(isKill || impact.knockedDown || wId === 'emp');
      this.emitParticles(
        hitPolice.x,
        hitPolice.y + 1.2 + hitPolice.physics.airY,
        hitPolice.z,
        isKill || impact.knockedDown ? 22 : 11,
        0x3b82f6,
        isKill || impact.knockedDown ? 7.8 : 5.2,
        isKill || impact.knockedDown ? 1.2 : 0.88,
      );

      let escalated = false;
      let newWantedLevel = 0;
      const policeSpeaker = hitPolice.heavySwat ? 'SFPD Tactical' : 'SFPD Officer';
      if (isKill) {
        hitPolice.state = 'ko';
        hitPolice.stateTimer = 11.0;
        if (hitPolice.rig.telegraphRing) hitPolice.rig.telegraphRing.visible = false;
        this.hitstopTimer = 0.068;
        this.trauma = Math.min(1, this.trauma + 0.38);
        this.fovPunch = Math.max(this.fovPunch, 3.6);
        this.callbacks.updateEconomy((prev) => {
          const withNpcRep = recordNpcCombatEncounter(
            {
              ...prev,
              guardsNeutralized: prev.guardsNeutralized + 1,
            },
            {
              npcId: hitPolice.id,
              speaker: policeSpeaker,
              role: 'police',
              kind: 'ko',
            },
          ).state;
          const crimeRes = applyCrimeHeat(withNpcRep, 'neutralize_police');
          escalated = crimeRes.escalated;
          newWantedLevel = crimeRes.wantedLevel;
          return crimeRes.state;
        });
      } else {
        this.hitstopTimer = impact.knockedDown ? 0.052 : 0.032;
        const policeHitKind = impact.knockedDown ? 'knockdown' : 'hit';
        this.callbacks.updateEconomy((prev) => {
          const withNpcRep = recordNpcCombatEncounter(prev, {
            npcId: hitPolice.id,
            speaker: policeSpeaker,
            role: 'police',
            kind: policeHitKind,
          }).state;
          const crimeRes = applyCrimeHeat(withNpcRep, 'assault_officer');
          escalated = crimeRes.escalated;
          newWantedLevel = crimeRes.wantedLevel;
          return crimeRes.state;
        });
      }
      if (escalated) {
        this.lastObservedWantedLevel = newWantedLevel;
        gameAudio.playWantedEscalationSiren(newWantedLevel);
      }
    } else if (hitPed) {
      hitPed.hitFlashTimer = 0.09;
      hitPed.fleeTimer = 6.0;
      const impactDirX = hitPed.x - this.px || fwdX;
      const impactDirZ = hitPed.z - this.pz || fwdZ;
      hitPed.yaw = Math.atan2(-impactDirX, -impactDirZ);
      const impact = applyCombatImpact(
        hitPed.physics,
        wId,
        impactDirX,
        impactDirZ,
        'civilian',
        false,
        hitPed.dir,
      );

      this.triggerHitMarker(impact.hitKind, weapon.damage, wId);
      this.spawnDamageNumber(
        weapon.damage,
        hitPed.x,
        groundHeightAt(hitPed.x, hitPed.z) + 1.95 + hitPed.physics.airY,
        hitPed.z,
        impact.hitKind,
        impact.knockedDown,
      );
      gameAudio.playHit(impact.knockedDown || wId === 'emp');
      this.emitParticles(
        hitPed.x,
        groundHeightAt(hitPed.x, hitPed.z) + 1.15 + hitPed.physics.airY,
        hitPed.z,
        impact.knockedDown ? 14 : 8,
        wId === 'emp' ? 0x22d3ee : 0xfbbf24,
        6.0,
        0.95,
      );
      this.hitstopTimer = impact.knockedDown ? 0.044 : 0.028;

      let escalated = false;
      let newWantedLevel = 0;
      const pedHitKind = impact.knockedDown ? 'knockdown' : 'hit';
      this.callbacks.updateEconomy((prev) => {
        const withNpcRep = recordNpcCombatEncounter(prev, {
          npcId: hitPed.id,
          speaker: hitPed.speaker,
          role: 'civilian',
          kind: pedHitKind,
        }).state;
        const crimeRes = applyCrimeHeat(withNpcRep, 'assault_civilian');
        escalated = crimeRes.escalated;
        newWantedLevel = crimeRes.wantedLevel;
        return crimeRes.state;
      });
      if (escalated) {
        this.lastObservedWantedLevel = newWantedLevel;
        gameAudio.playWantedEscalationSiren(newWantedLevel);
      }
    }
  }

  private triggerHitMarker(kind: HitMarkerKind, damage: number, weaponId: WeaponId): void {
    const duration = kind === 'hit' ? 0.28 : 0.44;
    this.hitMarkerDuration = duration;
    this.hitMarkerTimer = duration;
    this.activeHitMarker = {
      id: this.nextHitMarkerId++,
      kind,
      damage,
      weaponId,
      intensity: 1,
    };
    this.container.dataset.lastHitKind = kind;
    this.hudSyncAccum = 0.2;
  }

  private applyCombatLimbPose(
    rig: ArticulatedHumanRig,
    physics: CombatPhysicsState,
    isDownOrAirborne: boolean,
  ): void {
    if (!isDownOrAirborne) return;
    const pitchNorm = Math.min(1, Math.abs(physics.bodyPitch) / (Math.PI * 0.45));
    const flail = physics.airY > 0.08 ? Math.sin(this.elapsed * 22) * 0.35 : 0;
    rig.leftArm.rotation.x = -1.1 * pitchNorm + flail;
    rig.rightArm.rotation.x = -1.25 * pitchNorm - flail;
    rig.leftLeg.rotation.x = 0.38 * pitchNorm - flail * 0.5;
    rig.rightLeg.rotation.x = -0.22 * pitchNorm + flail * 0.5;
  }

  private handleInteractions(): InteractPrompt | null {
    const economy = this.callbacks.getEconomy();

    // 1. Check nearby vehicle to Enter/Exit [F]
    if (this.activeVehicle) {
      if (this.keysJustPressed.has('KeyF')) {
        const v = this.activeVehicle;
        this.activeVehicle = null;
        this.px = v.x - Math.cos(v.yaw) * 2.4;
        this.pz = v.z + Math.sin(v.yaw) * 2.4;
        const safe = resolveWorldCollisions(this.px, this.pz, 0.55);
        this.px = safe.x;
        this.pz = safe.z;
        this.py = groundHeightAt(this.px, this.pz);
        this.playerRig.root.visible = true;
        this.playerRig.root.position.set(this.px, this.py, this.pz);
        gameAudio.playCarDoor();
      }
      return null;
    }

    let nearestVehicle: VehicleEntity | null = null;
    let bestVehDist = 4.8;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.px, v.z - this.pz);
      if (d < bestVehDist) {
        bestVehDist = d;
        nearestVehicle = v;
      }
    }

    if (nearestVehicle && this.keysJustPressed.has('KeyF')) {
      this.activeVehicle = nearestVehicle;
      nearestVehicle.isTraffic = false; // Player takes command
      this.playerRig.root.visible = false;
      gameAudio.playCarDoor();
      return null;
    }

    // 2. Check nearby Tech Campus entrance [E]
    let nearestCampus: CompanyId | null = null;
    let bestCampusDist = 15.5;
    for (const b of SF_BUILDINGS) {
      if (!b.companyId) continue;
      const doorX = b.x;
      const doorZ = b.z + b.depth * 0.5 + 2.4;
      const d = Math.hypot(doorX - this.px, doorZ - this.pz);
      if (d < bestCampusDist) {
        bestCampusDist = d;
        nearestCampus = b.companyId;
      }
    }

    if (nearestCampus && this.keysJustPressed.has('KeyE')) {
      gameAudio.playUiClick();
      this.callbacks.onOpenCampus(nearestCampus);
      return null;
    }

    // 3. Check nearby owned Real Estate Safe House [E]
    for (const prop of economy.properties) {
      if (!prop.owned) continue;
      const d = Math.hypot(prop.x - this.px, prop.z + 10.5 - this.pz);
      if (d < 9.5) {
        if (this.keysJustPressed.has('KeyE')) {
          gameAudio.playCash();
          this.callbacks.onRestAtProperty();
          return null;
        }
        return {
          type: 'property',
          id: prop.id,
          label: `Rest at ${prop.name}`,
          sublabel: 'Restore 100% Health, Stamina & Clear Wanted Heat',
          key: 'E',
        };
      }
    }

    if (nearestCampus) {
      const comp = TECH_COMPANIES[nearestCampus];
      return {
        type: 'campus',
        id: comp.id,
        label: `Enter ${comp.name} HQ`,
        sublabel: 'Work Tech Shift or Steal Trade Secrets',
        key: 'E',
      };
    }

    if (nearestVehicle) {
      return {
        type: 'vehicle',
        id: nearestVehicle.id,
        label: `Drive ${nearestVehicle.name}`,
        sublabel: nearestVehicle.isPlayerOwned ? 'Personal Vehicle' : 'Street Vehicle',
        key: 'F',
      };
    }

    // 4. Nearby pedestrian talk & AI chat interaction [T] when calm
    if (economy.wantedLevel === 0) {
      let nearestPed: PedestrianEntity | null = null;
      let bestPedDist = 7.8;
      for (const ped of this.pedestrians) {
        const d = Math.hypot(ped.x - this.px, ped.z - this.pz);
        if (d < bestPedDist) {
          bestPedDist = d;
          nearestPed = ped;
        }
      }
      if (nearestPed) {
        const pedDistrict = getDistrictName(nearestPed.x, nearestPed.z);
        if (this.keysJustPressed.has('KeyT')) {
          nearestPed.yaw = Math.atan2(this.px - nearestPed.x, this.pz - nearestPed.z);
          this.triggerNpcDialogue(
            {
              id: nearestPed.id,
              speaker: nearestPed.speaker,
              role: 'civilian',
              x: nearestPed.x,
              z: nearestPed.z,
              active: true,
            },
            economy.wantedLevel,
            pedDistrict,
          );
          this.callbacks.onOpenNpcChat({
            id: nearestPed.id,
            speaker: nearestPed.speaker,
            role: 'civilian',
            district: pedDistrict,
            distance: bestPedDist,
          });
          return null;
        }
        return {
          type: 'npc',
          id: nearestPed.id,
          label: `Talk to ${nearestPed.speaker}`,
          sublabel: `${pedDistrict} · Open Local NPC AI Chat`,
          key: 'T',
        };
      }
    }

    return null;
  }

  public getLocalNpcTargets(limit = 5): NpcChatTarget[] {
    const candidates: NpcChatTarget[] = [];

    for (const ped of this.pedestrians) {
      if (ped.physics.posture === 'knocked_down') continue;
      const distance = Math.hypot(ped.x - this.px, ped.z - this.pz);
      candidates.push({
        id: ped.id,
        speaker: ped.speaker,
        role: 'civilian',
        district: getDistrictName(ped.x, ped.z),
        distance,
      });
    }

    for (const g of this.guards) {
      if (g.state === 'ko') continue;
      const distance = Math.hypot(g.x - this.px, g.z - this.pz);
      candidates.push({
        id: g.id,
        speaker: `${TECH_COMPANIES[g.companyId].name} Security`,
        role: 'guard',
        district: getDistrictName(g.x, g.z),
        distance,
      });
    }

    candidates.sort((a, b) => a.distance - b.distance);
    return candidates.slice(0, limit);
  }

  private triggerNpcDialogue(candidate: DialogueCandidate, wantedLevel: number, district: string): void {
    const eco = this.callbacks.getEconomy();
    const newsImpact = computeCityNewsImpact(eco.newsFeed);
    const line = selectContextualNpcDialogue({
      npcId: candidate.id,
      speaker: candidate.speaker,
      role: candidate.role,
      district,
      wantedLevel,
      weather: this.weatherState,
      newsMood: newsImpact.npcMood,
      npcReputation: eco.npcReputations[candidate.id],
      lastLineText: this.lastDialogueText,
    });
    this.activeDialogue = line;
    this.lastDialogueText = line.text;
    this.activeDialogueTimer = wantedLevel > 0 ? 4.2 : 5.0;
    this.dialogueCooldown = wantedLevel > 0 ? 4.4 : 7.2;
    this.hudSyncAccum = 0.2;
    gameAudio.playDialogueChirp(line.tone);
  }

  private updateNpcDialogue(dt: number, wantedLevel: number, currentDistrict: string): void {
    if (this.activeDialogueTimer > 0) {
      this.activeDialogueTimer -= dt;
      if (this.activeDialogueTimer <= 0) {
        this.activeDialogue = null;
        this.hudSyncAccum = 0.2;
      }
    }

    // Immediate reaction window whenever Wanted Level escalates
    if (wantedLevel > this.lastDialogueWantedLevel) {
      this.dialogueCooldown = Math.min(this.dialogueCooldown, 0.35);
    }
    this.lastDialogueWantedLevel = wantedLevel;

    if (this.dialogueCooldown > 0) {
      this.dialogueCooldown -= dt;
      return;
    }

    // Reuse scratch candidate array to avoid per-frame allocations
    this.dialogueCandidates.length = 0;
    for (let i = 0; i < this.pedestrians.length; i++) {
      const p = this.pedestrians[i];
      this.dialogueCandidates.push({
        id: p.id,
        speaker: p.speaker,
        role: 'civilian',
        x: p.x,
        z: p.z,
        active: true,
      });
    }
    for (let i = 0; i < this.guards.length; i++) {
      const g = this.guards[i];
      const compName = TECH_COMPANIES[g.companyId]?.name ?? 'Corporate';
      this.dialogueCandidates.push({
        id: g.id,
        speaker: `${compName} Security`,
        role: 'guard',
        x: g.x,
        z: g.z,
        active: g.state !== 'ko',
      });
    }
    for (let i = 0; i < this.policeOfficers.length; i++) {
      const p = this.policeOfficers[i];
      this.dialogueCandidates.push({
        id: p.id,
        speaker: p.heavySwat ? 'SFPD Tactical' : 'SFPD Officer',
        role: 'police',
        x: p.x,
        z: p.z,
        active: p.active && p.state !== 'ko',
      });
    }
    for (let i = 0; i < this.policeCruisers.length; i++) {
      const c = this.policeCruisers[i];
      this.dialogueCandidates.push({
        id: c.id,
        speaker: 'SFPD Dispatch Cruiser',
        role: 'police',
        x: c.x,
        z: c.z,
        active: c.pursuing,
      });
    }

    const nearest = findNearestDialogueNpc(this.px, this.pz, this.dialogueCandidates, wantedLevel);
    if (!nearest) return;

    const npcDistrict = getDistrictName(nearest.x, nearest.z) || currentDistrict;
    this.triggerNpcDialogue(nearest, wantedLevel, npcDistrict);
  }

  // ---- Main Simulation Tick ----

  private updateWeather(dt: number): void {
    // Natural weather cycle during active play if left untouched
    if (this.phase === 'playing' && !this.overlayOpen) {
      this.weatherAutoTimer -= dt;
      if (this.weatherAutoTimer <= 0) {
        this.setWeather(nextWeatherState(this.weatherState), true);
      }
    }

    blendWeatherInPlace(this.blendedWeather, this.weatherState, dt, 2.8);
    const bw = this.blendedWeather;

    // 1. Fog, background, and dynamic sky gradient
    const fog = this.scene.fog as THREE.FogExp2;
    fog.density = bw.fogDensity;
    fog.color.setRGB(bw.fogColor.r, bw.fogColor.g, bw.fogColor.b);
    (this.scene.background as THREE.Color).setRGB(bw.fogColor.r, bw.fogColor.g, bw.fogColor.b);
    this.skyMat.uniforms.uTopColor.value.setRGB(bw.skyTopColor.r, bw.skyTopColor.g, bw.skyTopColor.b);
    this.skyMat.uniforms.uHorizonColor.value.setRGB(bw.skyHorizonColor.r, bw.skyHorizonColor.g, bw.skyHorizonColor.b);
    this.skyMat.uniforms.uFogColor.value.setRGB(bw.fogColor.r, bw.fogColor.g, bw.fogColor.b);

    // 2. Key sun, hemisphere fill, rim light & tone mapping exposure (overridden cleanly in Drone FLIR Thermal Mode)
    if (this.droneActive && this.droneThermalMode) {
      fog.density = 0.0034;
      fog.color.setHex(0x030916);
      (this.scene.background as THREE.Color).setHex(0x030916);
      this.skyMat.uniforms.uTopColor.value.setHex(0x020610);
      this.skyMat.uniforms.uHorizonColor.value.setHex(0x071836);
      this.skyMat.uniforms.uFogColor.value.setHex(0x030916);
      this.sunLight.intensity = 0.55;
      this.sunLight.color.setHex(0x1e40af);
      this.hemiLight.intensity = 0.48;
      this.hemiLight.color.setHex(0x1e3a8a);
      this.hemiLight.groundColor.setHex(0x071329);
      this.rimLight.intensity = 0.35;
      this.scene.environmentIntensity = 0.14;
      this.renderer.toneMappingExposure = 0.78;
      const pulse = 0.84 + Math.sin(this.elapsed * 5.2) * 0.12;
      for (let i = 0; i < this.laserGrids.length; i++) {
        this.laserGrids[i].rig.beamMat.opacity = pulse;
      }
    } else {
      this.sunLight.intensity = bw.sunIntensity;
      this.sunLight.color.setRGB(bw.sunColor.r, bw.sunColor.g, bw.sunColor.b);
      this.hemiLight.intensity = bw.hemiIntensity;
      this.hemiLight.color.setRGB(bw.hemiSkyColor.r, bw.hemiSkyColor.g, bw.hemiSkyColor.b);
      this.hemiLight.groundColor.setRGB(bw.hemiGroundColor.r, bw.hemiGroundColor.g, bw.hemiGroundColor.b);
      this.rimLight.intensity = bw.rimIntensity;
      this.scene.environmentIntensity = 1.0;
      this.renderer.toneMappingExposure = bw.exposure;
    }

    // 3. Wet road surface specular response, street lamps & vehicle headlights
    for (let i = 0; i < this.roadMaterials.length; i++) {
      this.roadMaterials[i].roughness = bw.asphaltRoughness;
      this.roadMaterials[i].metalness = bw.asphaltMetalness;
    }
    this.lampBulbMat.emissiveIntensity = bw.lampEmissiveIntensity;
    for (let i = 0; i < this.vehicles.length; i++) {
      this.vehicles[i].rig.headlights.emissiveIntensity = bw.headlightIntensity;
    }

    // 4. Dynamic procedural Web Audio weather & district/time-of-day soundscapes
    const ambientProfile = computeWeatherAmbientAudioProfile(
      this.weatherState,
      bw.rainIntensity,
      this.phase === 'playing',
    );
    gameAudio.updateWeatherAmbience(ambientProfile, dt);
    this.container.dataset.ambientTrack = gameAudio.getActiveWeatherTrack();

    const currentDistrict = getDistrictName(this.px, this.pz);
    const currentMinutes = this.callbacks.getEconomy().gameTimeMinutes;
    const soundscapeProfile = computeDistrictSoundscapeProfile(
      currentDistrict,
      currentMinutes,
      this.weatherState,
      this.phase === 'playing',
    );
    gameAudio.updateDistrictSoundscape(soundscapeProfile, this.weatherState, dt);
    this.container.dataset.soundscapeDistrict = gameAudio.getActiveSoundscapeDistrict();
    this.container.dataset.soundscapePeriod = gameAudio.getActiveSoundscapePeriod();
    this.container.dataset.soundscapeLabel = soundscapeProfile.soundscapeLabel;

    // 5. Instanced 3D wind-slanted rain streaks centered on camera/player
    if (bw.rainIntensity > 0.03) {
      this.rainMesh.visible = true;
      this.rainMat.opacity = bw.rainIntensity * 0.62;
      const centerX = this.phase === 'title' ? this.camera.position.x : this.px;
      const centerY = this.phase === 'title' ? this.camera.position.y - 8 : this.py;
      const centerZ = this.phase === 'title' ? this.camera.position.z : this.pz;
      _quat.setFromAxisAngle(_v1.set(0, 0, 1), 0.14); // Pacific crosswind slant
      _scale.set(1, 0.7 + bw.rainIntensity * 0.75, 1);

      for (let i = 0; i < RAIN_COUNT; i++) {
        this.rainY[i] -= this.rainSpeed[i] * dt;
        this.rainX[i] -= 2.8 * dt;
        if (this.rainY[i] < -2) {
          this.rainY[i] = 24 + Math.random() * 6;
          this.rainX[i] = (Math.random() - 0.5) * 56;
          this.rainZ[i] = (Math.random() - 0.5) * 56;
        }
        _mat4.compose(
          _v2.set(centerX + this.rainX[i], centerY + this.rainY[i], centerZ + this.rainZ[i]),
          _quat,
          _scale,
        );
        this.rainMesh.setMatrixAt(i, _mat4);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    } else if (this.rainMesh.visible) {
      this.rainMesh.visible = false;
    }
  }

  private updatePhotoCamera(dt: number): void {
    const boost = this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight') ? 2.4 : 1.0;
    const speed = 15 * boost * dt;

    let fwd = this.touchInput.moveY;
    let strafe = this.touchInput.moveX;
    let vert = (this.touchInput.ascendHeld ? 1 : 0) - (this.touchInput.descendHeld ? 1 : 0);
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) fwd += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) fwd -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) strafe += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) strafe -= 1;
    if (this.keysHeld.has('KeyE') || this.keysHeld.has('Space')) vert += 1;
    if (this.keysHeld.has('KeyQ') || this.keysHeld.has('KeyZ')) vert -= 1;
    fwd = THREE.MathUtils.clamp(fwd, -1, 1);
    strafe = THREE.MathUtils.clamp(strafe, -1, 1);
    vert = THREE.MathUtils.clamp(vert, -1, 1);

    const sinY = Math.sin(this.photoCamYaw);
    const cosY = Math.cos(this.photoCamYaw);
    const cosP = Math.cos(this.photoCamPitch);
    const sinP = Math.sin(this.photoCamPitch);

    // Camera looks toward (-sinY * cosP, -sinP, -cosY * cosP)
    this.photoCamPos.x += (-sinY * cosP * fwd + cosY * strafe) * speed;
    this.photoCamPos.y += (-sinP * fwd + vert) * speed;
    this.photoCamPos.z += (-cosY * cosP * fwd - sinY * strafe) * speed;

    const focusX = this.phase === 'title' ? 0 : this.droneActive ? this.droneX : this.px;
    const focusZ = this.phase === 'title' ? -10 : this.droneActive ? this.droneZ : this.pz;
    const snapX = Math.round(focusX * 0.5) * 2;
    const snapZ = Math.round(focusZ * 0.5) * 2;
    this.sunLight.position.set(snapX - 95, 115, snapZ + 70);
    this.sunLight.target.position.set(snapX, 0, snapZ);
    this.sunLight.target.updateMatrixWorld();

    const minFloor = groundHeightAt(this.photoCamPos.x, this.photoCamPos.z) + 0.55;
    this.photoCamPos.y = THREE.MathUtils.clamp(this.photoCamPos.y, minFloor, 115);
    this.photoCamPos.x = THREE.MathUtils.clamp(this.photoCamPos.x, CITY_MIN_X - 24, BAY_WATERLINE_X + 44);
    this.photoCamPos.z = THREE.MathUtils.clamp(this.photoCamPos.z, NORTH_BAY_WATERLINE_Z - 32, CITY_MAX_Z + 24);

    this.camera.position.copy(this.photoCamPos);
    _v1.set(
      this.photoCamPos.x - sinY * cosP * 14,
      this.photoCamPos.y - sinP * 14,
      this.photoCamPos.z - cosY * cosP * 14,
    );
    this.camera.lookAt(_v1);
    if (Math.abs(this.camera.fov - this.photoMode.fov) > 0.05) {
      this.camera.fov = this.photoMode.fov;
      this.camera.updateProjectionMatrix();
    }
    this.camera.rotateZ(THREE.MathUtils.degToRad(this.photoMode.rollDeg));
    this.renderer.domElement.style.filter = getPhotoFilterCss(this.photoMode.filter);
  }

  private updateSimulation(dt: number): void {
    this.elapsed += dt;

    // Fade dynamic muzzle flash & light smoothly even during pause/hitstop
    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
      if (this.muzzleFlashTimer <= 0) {
        this.muzzleFlashGroup.visible = false;
        this.muzzleLight.intensity = 0;
      } else {
        const ratio = this.muzzleFlashTimer / 0.068;
        this.muzzleFlashMat.opacity = ratio;
        this.muzzleLight.intensity = 4.2 * ratio;
      }
    }

    // Freeze active simulation when Photo Mode is toggled on during play
    if (this.phase === 'playing' && !this.overlayOpen && this.photoMode.active) {
      this.updateWeather(0);
      this.updatePhotoCamera(dt);
      this.hudSyncAccum += dt;
      if (this.hudSyncAccum >= 0.065) {
        this.hudSyncAccum = 0;
        this.emitHudSnapshot(null, false);
      }
      this.keysJustPressed.clear();
      return;
    }

    // Smoothly advance San Francisco procedural weather (lighting, fog, wet roads, rain) & track directional shadow frustum
    this.updateWeather(dt);
    if (!this.isSoftwareGl) {
      const focusX = this.phase === 'title' ? 0 : this.droneActive ? this.droneX : this.px;
      const focusZ = this.phase === 'title' ? -10 : this.droneActive ? this.droneZ : this.pz;
      const snapX = Math.round(focusX * 0.5) * 2;
      const snapZ = Math.round(focusZ * 0.5) * 2;
      this.sunLight.position.set(snapX - 95, 115, snapZ + 70);
      this.sunLight.target.position.set(snapX, 0, snapZ);
      this.sunLight.target.updateMatrixWorld();
    }

    // Gentle bay water animation & pulsing entrance beacons
    this.waterMesh.position.y = -0.75 + Math.sin(this.elapsed * 1.1) * 0.08;
    for (let i = 0; i < this.beaconMeshes.length; i++) {
      const m = this.beaconMeshes[i];
      const s = 1 + Math.sin(this.elapsed * 3.2 + i) * 0.1;
      m.scale.set(s, s, 1);
    }

    // Update ambient traffic cars even on Title Screen for a living SF world
    this.updateTrafficVehicles(dt);
    this.updatePedestrians(dt);

    if (this.phase === 'title') {
      gameAudio.stopPoliceSiren();
      this.postFx.update(dt, this.elapsed, INACTIVE_WANTED_POST_FX);
      this.container.dataset.postfxActive = this.postFx.isEffectActive() ? '1' : '0';
      this.container.dataset.postfxIntensity = this.postFx.getActiveIntensity().toFixed(3);
      this.titleAngle += dt * 0.085;
      // Wide Bayfront vista placing calm Bay water/sky on the left third and SF skyline + Golden Gate on the right two-thirds
      const sweep = Math.sin(this.titleAngle) * 26;
      this.camera.position.set(108 + Math.cos(this.titleAngle) * 14, 34 + Math.sin(this.titleAngle * 1.4) * 3, -6 + sweep);
      this.camera.lookAt(8, 20, -48);
      return;
    }

    if (this.phase !== 'playing' || this.overlayOpen) {
      gameAudio.stopPoliceSiren();
      this.postFx.update(dt, this.elapsed, INACTIVE_WANTED_POST_FX);
      this.container.dataset.postfxActive = this.postFx.isEffectActive() ? '1' : '0';
      this.container.dataset.postfxIntensity = this.postFx.getActiveIntensity().toFixed(3);
      this.keysJustPressed.clear();
      return;
    }

    // Always decay camera trauma, FOV punch, hit-marker flash, damage popups & particle tracers in real dt (even during hitstop)
    this.trauma = Math.max(0, this.trauma - dt * 1.85);
    this.fovPunch = Math.max(0, this.fovPunch - dt * 16);
    this.damageEvents = stepWorldDamageEvents(this.damageEvents, dt);
    this.updateParticlesAndTracers(dt);
    if (this.hitMarkerTimer > 0 && this.activeHitMarker) {
      this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
      if (this.hitMarkerTimer <= 0) {
        this.activeHitMarker = null;
        this.hudSyncAccum = 0.2;
      } else {
        this.activeHitMarker = {
          ...this.activeHitMarker,
          intensity: Math.max(0, Math.min(1, this.hitMarkerTimer / Math.max(0.05, this.hitMarkerDuration))),
        };
      }
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.updateCamera(dt);
      this.keysJustPressed.clear();
      return;
    }

    let prompt: InteractPrompt | null = null;
    let isMoving = false;
    let isSprinting = false;

    if (this.droneActive) {
      this.updateReconDrone(dt);
    } else {
      // Camera keyboard orbit (Q) + mouse drag
      if (this.keysHeld.has('KeyQ')) this.camYaw += 2.1 * dt;

      prompt = this.handleInteractions();

      // Update Player Movement (Vehicle vs On-Foot)
      if (this.activeVehicle) {
        this.updatePlayerDriving(dt);
        isMoving = Math.abs(this.activeVehicle.speed) > 0.5;
      } else {
        const res = this.updatePlayerOnFoot(dt);
        isMoving = res.isMoving;
        isSprinting = res.isSprinting;
      }

      // Auto-fire for rapid carbine or held J key (prevents dropped shots during cooldown/hitstop)
      this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      if (this.attackSwingTimer > 0) this.attackSwingTimer = Math.max(0, this.attackSwingTimer - dt);
      if (
        this.keysJustPressed.has('KeyJ') ||
        this.keysHeld.has('KeyJ') ||
        ((this.mouseFireHeld || this.touchInput.fireHeld) &&
          this.callbacks.getEconomy().inventory.equippedWeapon === 'carbine')
      ) {
        this.triggerPlayerAttack();
      }
    }

    // Update Security Guards & SFPD Police AI Patrols
    this.updateGuards(dt);
    this.updatePolicePatrols(dt);

    // Update Vitals (Health/Stamina Regen), Wanted Heat Decay, Day Clock & Daily Missions
    this.stockTickAccum += dt;
    this.rentTickAccum += dt;
    this.missionCheckAccum += dt;
    const shouldTickStock = this.stockTickAccum >= 4.0;
    if (shouldTickStock) this.stockTickAccum = 0;
    const shouldCheckMissions = this.missionCheckAccum >= 0.45;
    if (shouldCheckMissions) this.missionCheckAccum = 0;
    const currentDistrict = getDistrictName(this.px, this.pz);
    let missionJustCompleted = false;

    let nearestPoliceDist = Infinity;
    let nearbyPoliceCount = 0;
    for (let i = 0; i < this.policeCruisers.length; i++) {
      const c = this.policeCruisers[i];
      if (!c.pursuing) continue;
      const d = Math.hypot(c.x - this.px, c.z - this.pz);
      if (d < nearestPoliceDist) nearestPoliceDist = d;
      if (d <= 48) nearbyPoliceCount++;
    }
    for (let i = 0; i < this.policeOfficers.length; i++) {
      const p = this.policeOfficers[i];
      if (!p.active || p.state === 'ko') continue;
      const d = Math.hypot(p.x - this.px, p.z - this.pz);
      if (d < nearestPoliceDist) nearestPoliceDist = d;
      if (d <= 44) nearbyPoliceCount++;
    }

    const liveEconomy = this.callbacks.getEconomy();
    const liveOutfitFx = computeOutfitWeatherEffects(liveEconomy.appearance.outfitId, this.weatherState);
    const visionMult = this.blendedWeather.guardVisionMultiplier * liveOutfitFx.stealthVisibilityMultiplier;
    const liveWantedTier = getWantedTier(liveEconomy.wantedLevel);
    const livePoliceSight = Math.max(24, liveWantedTier.detectionRange * 0.55) * visionMult;
    const nearAlertGuard = this.guards.some(
      (g) => g.alerted && g.state !== 'ko' && Math.hypot(g.x - this.px, g.z - this.pz) < 26 * visionMult,
    );
    const nearPolice =
      this.policeOfficers.some(
        (p) => p.active && p.state !== 'ko' && Math.hypot(p.x - this.px, p.z - this.pz) < livePoliceSight,
      ) ||
      this.policeCruisers.some(
        (c) => c.pursuing && Math.hypot(c.x - this.px, c.z - this.pz) < 34 * visionMult,
      );
    const pursuedClose = nearAlertGuard || nearPolice;

    let sirenWantedLevel = liveEconomy.wantedLevel;
    let sirenWantedHeat = liveEconomy.wantedHeat;
    let sirenPursuedClose = pursuedClose;

    this.callbacks.updateEconomy((prev) => {
      let next = prev;
      const outfitFx = computeOutfitWeatherEffects(prev.appearance.outfitId, this.weatherState);
      const nextVitals = tickVitals(prev.vitals, dt, isSprinting, isMoving, {
        staminaDrainMultiplier: outfitFx.staminaDrainMultiplier,
        staminaRegenMultiplier: outfitFx.staminaRegenMultiplier,
      });
      // Wanted Heat holds while pursued closely by SFPD patrols or alert guards; decays once evaded
      const decayRes = tickWantedDecay(
        prev.wantedHeat,
        prev.wantedLevel,
        dt,
        pursuedClose,
      );
      sirenWantedLevel = decayRes.wantedLevel;
      sirenWantedHeat = decayRes.wantedHeat;
      sirenPursuedClose = pursuedClose;
      const rawMinutes = prev.gameTimeMinutes + dt * 1.2;
      const crossedMidnight = rawMinutes >= 1440;
      const driftFlush = this.pendingDriftAccum >= 1.0 ? this.pendingDriftAccum : 0;
      if (driftFlush > 0) {
        this.pendingDriftAccum = 0;
      }
      next = {
        ...next,
        vitals: nextVitals,
        wantedHeat: decayRes.wantedHeat,
        wantedLevel: decayRes.wantedLevel,
        driftSecondsTotal: next.driftSecondsTotal + driftFlush,
        gameTimeMinutes: rawMinutes % 1440,
      };
      if (decayRes.cleared) {
        next = {
          ...next,
          notifications: [
            ...next.notifications.slice(-3),
            {
              id: Date.now(),
              text: 'Wanted Level cleared — SFPD patrols standing down',
              tone: 'neutral',
              createdAt: Date.now(),
            },
          ],
        };
      }
      if (crossedMidnight) {
        next = advanceToNextDayMissions(next);
      }
      if (shouldCheckMissions) {
        const res = checkSpatialMissionProgress(next, this.px, this.pz, currentDistrict);
        if (res.completedCount > 0) {
          missionJustCompleted = true;
          next = res.state;
        }
      }
      if (this.rentTickAccum >= 2.0) {
        next = accrueRentalIncome(next, this.rentTickAccum);
      }
      if (shouldTickStock) {
        next = tickStockMarket(next);
      }
      return next;
    });
    if (missionJustCompleted) {
      gameAudio.playCash();
    }

    // Trigger escalation stinger if Wanted Level climbed from any source, and smoothly drive continuous SFPD siren
    if (sirenWantedLevel > this.lastObservedWantedLevel) {
      gameAudio.playWantedEscalationSiren(sirenWantedLevel);
    }
    this.lastObservedWantedLevel = sirenWantedLevel;
    this.updateNpcDialogue(dt, sirenWantedLevel, currentDistrict);
    const postFxTarget = computeWantedPostFxState({
      wantedLevel: sirenWantedLevel,
      nearbyPoliceCount,
      nearestPoliceDist,
      isActive: this.phase === 'playing' && !this.overlayOpen,
    });
    this.postFx.update(dt, this.elapsed, postFxTarget);
    this.container.dataset.postfxActive = this.postFx.isEffectActive() ? '1' : '0';
    this.container.dataset.postfxIntensity = this.postFx.getActiveIntensity().toFixed(3);
    this.container.dataset.nearbyPolice = String(nearbyPoliceCount);
    gameAudio.updatePoliceSiren(
      computePoliceSirenProfile({
        wantedLevel: sirenWantedLevel,
        wantedHeat: sirenWantedHeat,
        nearestPoliceDist,
        isPursuedClose: sirenPursuedClose,
        isActive: this.phase === 'playing' && !this.overlayOpen,
      }),
    );
    if (this.rentTickAccum >= 2.0) this.rentTickAccum = 0;

    // Position 3D tracked daily mission beacon if active & spatial
    const trackedEco = this.callbacks.getEconomy();
    const trackedMission = trackedEco.dailyMissions.find(
      (m) => m.id === trackedEco.trackedMissionId && m.status === 'active' && m.targetX !== undefined && m.targetZ !== undefined,
    );
    if (trackedMission && trackedMission.targetX !== undefined && trackedMission.targetZ !== undefined) {
      this.missionBeacon.visible = true;
      const by = groundHeightAt(trackedMission.targetX, trackedMission.targetZ);
      this.missionBeacon.position.set(trackedMission.targetX, by, trackedMission.targetZ);
      const pulse = 1 + Math.sin(this.elapsed * 3.8) * 0.14;
      this.missionBeacon.scale.set(pulse, 1, pulse);
    } else {
      this.missionBeacon.visible = false;
    }

    // Update Camera Rig
    if (this.droneActive) {
      this.updateDroneCamera(dt);
    } else {
      this.updateCamera(dt);
    }

    // Sync HUD snapshot at ~10Hz
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.095) {
      this.hudSyncAccum = 0;
      this.emitHudSnapshot(prompt, isSprinting);
    }

    this.keysJustPressed.clear();
  }

  private updateReconDrone(dt: number): void {
    const eco = this.callbacks.getEconomy();
    const specs = getReconDroneSpecs(eco.recon);

    this.droneBattery = stepDroneBattery(this.droneBattery, dt, specs.batteryDrainPerSec);
    if (this.droneBattery <= 0) {
      this.recallReconDrone('Recon Drone battery depleted — returned to operator');
      return;
    }

    if (this.keysJustPressed.has('KeyF')) {
      this.triggerDronePulseScan();
    }
    if (this.keysJustPressed.has('KeyT')) {
      this.toggleDroneThermalMode();
    }

    let fwd = this.touchInput.moveY;
    let strafe = this.touchInput.moveX;
    let vert = (this.touchInput.ascendHeld ? 1 : 0) - (this.touchInput.descendHeld ? 1 : 0);
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) fwd += 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) fwd -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) strafe += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) strafe -= 1;
    if (this.keysHeld.has('KeyE') || this.keysHeld.has('Space')) vert += 1;
    if (this.keysHeld.has('KeyQ') || this.keysHeld.has('KeyZ')) vert -= 1;
    vert = THREE.MathUtils.clamp(vert, -1, 1);

    const mag = Math.hypot(fwd, strafe);
    if (mag > 0.01) {
      const clampMag = Math.min(1, mag);
      fwd = (fwd / mag) * clampMag;
      strafe = (strafe / mag) * clampMag;
      const sinY = Math.sin(this.droneCamYaw);
      const cosY = Math.cos(this.droneCamYaw);
      const step = specs.flightSpeed * dt;
      const targetX = this.droneX + (-sinY * fwd + cosY * strafe) * step;
      const targetZ = this.droneZ + (-cosY * fwd - sinY * strafe) * step;
      const clamped = clampDronePosition(this.px, this.pz, targetX, targetZ, specs.maxRange);
      this.droneX = THREE.MathUtils.clamp(clamped.x, -110, 110);
      this.droneZ = THREE.MathUtils.clamp(clamped.z, -120, 110);
      this.droneYaw = Math.atan2(-sinY * fwd + cosY * strafe, -cosY * fwd - sinY * strafe);
    }

    const groundY = groundHeightAt(this.droneX, this.droneZ);
    this.droneY = THREE.MathUtils.clamp(
      this.droneY + vert * specs.verticalSpeed * dt,
      groundY + specs.minAltitude,
      groundY + specs.maxAltitude,
    );

    const hoverY = this.droneY + Math.sin(this.elapsed * 3.8) * 0.14;
    this.droneRig.root.position.set(this.droneX, hoverY, this.droneZ);
    this.droneRig.root.rotation.y = this.droneYaw;
    this.droneRig.bodyGroup.rotation.x = fwd * 0.18;
    this.droneRig.bodyGroup.rotation.z = -strafe * 0.18;

    for (let i = 0; i < this.droneRig.rotors.length; i++) {
      this.droneRig.rotors[i].rotation.z += dt * (i % 2 === 0 ? 34 : -34);
    }

    if (this.dronePulseTimer > 0) {
      this.dronePulseTimer = Math.max(0, this.dronePulseTimer - dt);
      const p = 1 - this.dronePulseTimer / 0.95;
      const ringScale = 1 + p * 8.5;
      this.droneRig.scanRing.scale.set(ringScale, ringScale, 1);
      this.droneRig.scanMat.opacity = 0.55 * (1 - p);
    } else {
      const idleScale = 1 + Math.sin(this.elapsed * 2.8) * 0.14;
      this.droneRig.scanRing.scale.set(idleScale, idleScale, 1);
      this.droneRig.scanMat.opacity = 0.22;
    }

    // Continuous passive scan + 2Hz battery state sync
    this.runDroneScan(true, false);
    this.droneBatterySyncAccum += dt;
    if (this.droneBatterySyncAccum >= 0.45) {
      this.droneBatterySyncAccum = 0;
      const roundedBat = Math.round(this.droneBattery * 10) / 10;
      this.callbacks.updateEconomy((prev) => {
        if (Math.abs(prev.recon.battery - roundedBat) < 0.2) return prev;
        return {
          ...prev,
          recon: { ...prev.recon, battery: roundedBat },
        };
      });
    }
  }

  private updateDroneCamera(dt: number): void {
    const sinY = Math.sin(this.droneCamYaw);
    const cosY = Math.cos(this.droneCamYaw);
    const cosP = Math.cos(this.droneCamPitch);
    const sinP = Math.sin(this.droneCamPitch);

    const chaseDist = 5.4;
    const desiredX = this.droneX + sinY * chaseDist * cosP;
    const desiredY = this.droneY + 1.6 + sinP * chaseDist * 0.85;
    const desiredZ = this.droneZ + cosY * chaseDist * cosP;

    const targetLookX = this.droneX - sinY * 16;
    const targetLookY = Math.max(groundHeightAt(this.droneX, this.droneZ) + 1.0, this.droneY - 11.5);
    const targetLookZ = this.droneZ - cosY * 16;

    const damp = dt >= 1 ? 1 : 1 - Math.exp(-9 * dt);
    this.camPos.lerp(_v3.set(desiredX, desiredY, desiredZ), damp);
    this.camLook.lerp(_v1.set(targetLookX, targetLookY, targetLookZ), damp);

    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    if (Math.abs(this.camera.fov - 66) > 0.05) {
      this.camera.fov += (66 - this.camera.fov) * damp;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
  }

  private updatePlayerOnFoot(dt: number): { isMoving: boolean; isSprinting: boolean } {
    let inputX = this.touchInput.moveX;
    let inputZ = -this.touchInput.moveY;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) inputZ -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) inputZ += 1;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) inputX -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) inputX += 1;

    const eco = this.callbacks.getEconomy();
    const outfitFx = computeOutfitWeatherEffects(eco.appearance.outfitId, this.weatherState);
    const rawMag = Math.hypot(inputX, inputZ);
    const isMoving = rawMag > 0.02;
    const wantsSprint =
      (this.keysHeld.has('ShiftLeft') ||
        this.keysHeld.has('ShiftRight') ||
        this.touchInput.sprintHeld ||
        this.touchInput.autoSprint) &&
      isMoving &&
      eco.vitals.stamina > 2;

    const analogScale = Math.min(1, rawMag);
    const maxSpeed = (wantsSprint ? 12.6 : 7.0) * outfitFx.moveSpeedMultiplier * analogScale;

    if (isMoving) {
      inputX /= rawMag;
      inputZ /= rawMag;
      // Rotate movement vector by camera yaw
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const worldX = inputX * cosY + inputZ * sinY;
      const worldZ = -inputX * sinY + inputZ * cosY;

      const damp = 1 - Math.exp(-22 * dt);
      this.pvx += (worldX * maxSpeed - this.pvx) * damp;
      this.pvz += (worldZ * maxSpeed - this.pvz) * damp;

      // Snappily turn protagonist toward movement direction
      const targetYaw = Math.atan2(worldX, worldZ);
      let deltaYaw = targetYaw - this.pyaw;
      while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
      while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
      this.pyaw += deltaYaw * (1 - Math.exp(-20 * dt));
    } else {
      const friction = 1 - Math.exp(-22 * dt);
      this.pvx *= 1 - friction;
      this.pvz *= 1 - friction;
    }

    // Jump input buffering + Coyote time
    if (this.keysJustPressed.has('Space')) {
      this.jumpBufferTimer = 0.14;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.grounded) {
      this.coyoteTimer = 0.12;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && eco.vitals.stamina >= 8) {
      this.pvy = 9.0;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.squashX = 0.85;
      this.squashY = 1.18;
      gameAudio.playFootstep(true);
    }

    this.pvy -= 25.0 * dt;
    const prevX = this.px;
    const prevZ = this.pz;
    this.px += this.pvx * dt;
    this.pz += this.pvz * dt;
    this.py += this.pvy * dt;

    const resolved = resolveWorldCollisions(this.px, this.pz, 0.58);
    this.px = resolved.x;
    this.pz = resolved.z;

    const groundY = groundHeightAt(this.px, this.pz);
    if (this.py <= groundY) {
      if (!this.grounded && this.pvy < -4) {
        this.squashX = 1.22;
        this.squashY = 0.78;
        gameAudio.playFootstep(false);
      }
      this.py = groundY;
      this.pvy = 0;
      this.grounded = true;
    }

    // Exponentially damp squash & stretch back to 1.0
    const sDamp = 1 - Math.exp(-14 * dt);
    this.squashX += (1 - this.squashX) * sDamp;
    this.squashY += (1 - this.squashY) * sDamp;

    // Sync walk/run animation strictly to real distance traveled (never skates)
    const stepDist = Math.hypot(this.px - prevX, this.pz - prevZ);
    if (stepDist > 0.002 && this.grounded) {
      this.pgait += stepDist * 2.4;
      this.stepDistAccum += stepDist;
      if (this.stepDistAccum > (wantsSprint ? 2.6 : 2.1)) {
        this.stepDistAccum = 0;
        gameAudio.playFootstep(wantsSprint);
      }
    }

    const swing = this.grounded ? Math.sin(this.pgait) * Math.min(1, stepDist / (dt * 4 + 0.001)) : 0.3;
    this.playerRig.leftLeg.rotation.x = swing * 0.72;
    this.playerRig.rightLeg.rotation.x = -swing * 0.72;
    this.playerRig.leftArm.rotation.x = -swing * 0.6;

    // Right arm aims weapon or swings punch
    const equipped = eco.inventory.equippedWeapon;
    if (this.attackSwingTimer > 0) {
      this.playerRig.rightArm.rotation.x = -1.45 - Math.sin(this.attackSwingTimer * 20) * 0.35;
    } else if (WEAPONS[equipped].isRanged) {
      this.playerRig.rightArm.rotation.x = -1.15;
    } else {
      this.playerRig.rightArm.rotation.x = swing * 0.6;
    }

    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw;
    this.playerRig.bodyGroup.scale.set(this.squashX, this.squashY, this.squashX);

    // Hit flash feedback on protagonist
    if (this.playerHitFlash > 0) {
      this.playerHitFlash = Math.max(0, this.playerHitFlash - dt);
      const em = this.playerHitFlash > 0 ? 0xef4444 : 0x000000;
      for (const m of this.playerRig.hitFlashMaterials) {
        m.emissive.setHex(em);
        m.emissiveIntensity = this.playerHitFlash > 0 ? 0.9 : 0;
      }
    }

    return { isMoving, isSprinting: wantsSprint };
  }

  private updatePlayerDriving(dt: number): void {
    const v = this.activeVehicle!;
    const kbThrottle =
      (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp') ? 1 : 0) -
      (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown') ? 1 : 0);
    const touchThrottle =
      (this.touchInput.gasHeld ? 1 : 0) - (this.touchInput.reverseHeld ? 1 : 0) + this.touchInput.moveY;
    const throttle = THREE.MathUtils.clamp(kbThrottle + touchThrottle, -1, 1);

    const kbSteer =
      (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft') ? 1 : 0) -
      (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight') ? 1 : 0);
    const touchSteer =
      (this.touchInput.steerLeftHeld ? 1 : 0) - (this.touchInput.steerRightHeld ? 1 : 0) - this.touchInput.moveX;
    const steer = THREE.MathUtils.clamp(kbSteer + touchSteer, -1, 1);

    const braking = this.keysHeld.has('Space') || this.touchInput.brakeHeld;

    const grip = this.blendedWeather.vehicleGripMultiplier;
    if (braking) {
      v.speed *= Math.max(0, 1 - 5.4 * grip * dt);
      v.rig.taillights.emissiveIntensity = 2.6;
    } else {
      v.rig.taillights.emissiveIntensity = throttle < 0 ? 1.8 : 0.85;
      if (throttle !== 0) {
        // Low-end electric/muscle launch torque makes takeoff feel crisp
        const launchBoost = Math.abs(v.speed) < v.topSpeed * 0.35 ? 1.38 : 1.0;
        v.speed += throttle * v.acceleration * launchBoost * (0.72 + 0.28 * grip) * dt;
      } else {
        v.speed *= Math.max(0, 1 - 2.1 * dt);
      }
    }

    v.speed = THREE.MathUtils.clamp(v.speed, -v.topSpeed * 0.42, v.topSpeed);

    if (Math.abs(v.speed) > 0.35) {
      const dirSign = v.speed >= 0 ? 1 : -1;
      const steerFactor = Math.min(1, Math.abs(v.speed) / 5.5);
      const driftTurnBoost = braking ? 1.32 : 1.0;
      v.yaw += steer * v.handling * grip * steerFactor * driftTurnBoost * dirSign * dt;
    }

    const drift = stepVehicleDrift({
      speed: v.speed,
      topSpeed: v.topSpeed,
      steer,
      braking,
      grip,
      lateralVel: v.lateralVel,
      driftYawOffset: v.driftYawOffset,
      dt,
    });
    v.lateralVel = drift.lateralVel;
    v.driftYawOffset = drift.driftYawOffset;
    v.driftIntensity = drift.driftIntensity;

    const sinY = Math.sin(v.yaw);
    const cosY = Math.cos(v.yaw);
    const rightX = cosY;
    const rightZ = -sinY;

    const nextX = v.x + (sinY * v.speed + rightX * v.lateralVel * 0.55) * dt;
    const nextZ = v.z + (cosY * v.speed + rightZ * v.lateralVel * 0.55) * dt;
    const resolved = resolveWorldCollisions(nextX, nextZ, 2.05);
    if (resolved.collided) {
      if (Math.abs(v.speed) > 10) {
        gameAudio.playHit(true);
        this.trauma = Math.min(1, this.trauma + 0.38);
        this.fovPunch = Math.max(this.fovPunch, 3.0);
        this.emitParticles(v.x, v.y + 0.7, v.z, 12, 0xfbbf24, 6);
      }
      v.speed *= -0.25;
      v.lateralVel *= -0.25;
    }
    const prevVx = v.x;
    const prevVz = v.z;
    v.x = resolved.x;
    v.z = resolved.z;
    v.y = groundHeightAt(v.x, v.z) + 0.06;

    // Stamp twin rear tire skid marks & subtle tire smoke during drift or hard braking
    if (drift.isDrifting) {
      this.pendingDriftAccum += dt;
      const stepDist = Math.hypot(v.x - prevVx, v.z - prevVz);
      v.skidDistanceAccum += stepDist;
      if (v.skidDistanceAccum >= 0.48) {
        v.skidDistanceAccum = 0;
        this.stampTireSkidMarks(v, drift.driftIntensity);
        const effYaw = v.yaw + v.driftYawOffset;
        this.emitParticles(
          v.x - Math.sin(effYaw) * 1.4,
          v.y + 0.2,
          v.z - Math.cos(effYaw) * 1.4,
          2,
          0xdbeafe,
          2.2,
          0.95,
        );
      }
    } else {
      v.skidDistanceAccum = 0.5;
    }

    // Spin wheels proportionally to speed
    v.wheelSpin += (v.speed * dt) / 0.38;
    for (const w of v.rig.wheels) {
      w.rotation.x = v.wheelSpin;
    }

    v.rig.root.position.set(v.x, v.y, v.z);
    v.rig.root.rotation.y = v.yaw + v.driftYawOffset;
    // Dynamic chassis body roll & brake/accel pitch transfer
    v.rig.bodyGroup.rotation.z = THREE.MathUtils.lerp(
      v.rig.bodyGroup.rotation.z,
      drift.chassisRoll,
      1 - Math.exp(-10 * dt),
    );
    v.rig.bodyGroup.rotation.x = THREE.MathUtils.lerp(
      v.rig.bodyGroup.rotation.x,
      drift.chassisPitch,
      1 - Math.exp(-10 * dt),
    );

    // Sync player coordinates to driven vehicle
    this.px = v.x;
    this.py = v.y;
    this.pz = v.z;
    this.pyaw = v.yaw + v.driftYawOffset;

    // Gently follow behind vehicle direction when not dragging mouse or touch-looking
    if (!this.pointerDragging && this.activeLookTouchId === null && Math.abs(v.speed) > 2) {
      const targetCamYaw = v.yaw + Math.PI;
      let diff = targetCamYaw - this.camYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.camYaw += diff * (1 - Math.exp(-3.8 * dt));
    }

    // Vehicle-vs-vehicle bumper deflection against SF traffic & SFPD cruisers
    for (const other of this.vehicles) {
      if (other === v) continue;
      const dx = v.x - other.x;
      const dz = v.z - other.z;
      const dist = Math.hypot(dx, dz);
      const minSep = 3.1;
      if (dist < minSep && dist > 0.001) {
        const push = (minSep - dist) * 0.65;
        const nx = dx / dist;
        const nz = dz / dist;
        v.x += nx * push;
        v.z += nz * push;
        if (Math.abs(v.speed) > 7) {
          gameAudio.playHit(false);
          this.trauma = Math.min(1, this.trauma + 0.22);
          this.emitParticles((v.x + other.x) * 0.5, v.y + 0.7, (v.z + other.z) * 0.5, 8, 0xfbbf24, 5.5);
        }
        v.speed *= 0.45;
        other.speed *= 0.25;
        other.isBraking = true;
      }
    }

    // Ramming hostile guards at speed
    if (Math.abs(v.speed) > 10) {
      for (const g of this.guards) {
        if (g.state === 'ko') continue;
        if (Math.hypot(g.x - v.x, g.z - v.z) < 2.6) {
          g.hp = 0;
          g.state = 'ko';
          g.stateTimer = 14;
          if (g.rig.telegraphRing) g.rig.telegraphRing.visible = false;
          gameAudio.playHit(true);
          this.hitstopTimer = 0.04;
          this.trauma = Math.min(1, this.trauma + 0.25);
          this.emitParticles(g.x, g.y + 1, g.z, 16, 0xef4444, 7);
          const guardSpeaker = `${TECH_COMPANIES[g.companyId].name} Security`;
          this.callbacks.updateEconomy(
            (prev) =>
              recordNpcCombatEncounter(prev, {
                npcId: g.id,
                speaker: guardSpeaker,
                role: 'guard',
                kind: 'ko',
              }).state,
          );
        }
      }
    }
  }

  private updateTrafficVehicles(dt: number): void {
    const trafficMult = this.blendedWeather.trafficSpeedMultiplier;
    const obstacles = this.trafficObstacles;
    obstacles.length = 0;

    // Collect dynamic road obstacles (vehicles, SFPD cruisers, and player on foot)
    for (let i = 0; i < this.vehicles.length; i++) {
      const ov = this.vehicles[i];
      obstacles.push({ id: ov.id, x: ov.x, z: ov.z, radius: 2.35 });
    }
    for (let i = 0; i < this.policeCruisers.length; i++) {
      const pc = this.policeCruisers[i];
      obstacles.push({ x: pc.x, z: pc.z, radius: 2.4 });
    }
    if (this.phase === 'playing' && !this.activeVehicle) {
      obstacles.push({ x: this.px, z: this.pz, radius: 1.5, isPlayer: true });
    }

    let activeTrafficCount = 0;
    const toRemoveIndices: number[] = [];

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      if (!v.isTraffic || v === this.activeVehicle) continue;
      activeTrafficCount++;

      const agent = {
        id: v.id,
        laneIndex: v.laneIndex,
        axis: v.trafficAxis ?? 'z',
        dir: v.trafficDir ?? 1,
        laneCoord: v.laneCoord,
        x: v.x,
        z: v.z,
        yaw: v.yaw,
        speed: v.speed,
        cruiseSpeed: v.cruiseSpeed,
        isBraking: v.isBraking,
        lastIntersectionKey: v.lastIntersectionKey,
        turnCooldown: v.turnCooldown,
      };

      const { targetSpeed, isBraking } = computeTrafficTargetSpeed(agent, obstacles, trafficMult);
      const stepRes = stepTrafficVehicle(agent, dt, targetSpeed, isBraking);

      v.laneIndex = agent.laneIndex;
      v.trafficAxis = agent.axis;
      v.trafficDir = agent.dir;
      v.laneCoord = agent.laneCoord;
      v.x = agent.x;
      v.z = agent.z;
      v.yaw = agent.yaw;
      v.speed = agent.speed;
      v.isBraking = agent.isBraking;
      v.lastIntersectionKey = agent.lastIntersectionKey;
      v.turnCooldown = agent.turnCooldown;

      const distFromPlayer = Math.hypot(v.x - this.px, v.z - this.pz);
      if (stepRes.needsRespawn || (this.phase === 'playing' && distFromPlayer > TRAFFIC_CONFIG.DESPAWN_RADIUS)) {
        toRemoveIndices.push(i);
        continue;
      }

      v.y = groundHeightAt(v.x, v.z) + 0.06;
      v.wheelSpin += stepRes.movedDistance / 0.38;
      for (const w of v.rig.wheels) w.rotation.x = v.wheelSpin;
      if (v.rig.lidarSpinner) {
        v.rig.lidarSpinner.rotation.y += dt * 4.5;
      }
      v.rig.taillights.emissiveIntensity = v.isBraking ? 2.4 : 0.75;
      v.rig.root.position.set(v.x, v.y, v.z);
      v.rig.root.rotation.y = v.yaw;
    }

    // Recycle out-of-bounds / distant traffic vehicles cleanly
    for (let j = toRemoveIndices.length - 1; j >= 0; j--) {
      const idx = toRemoveIndices[j];
      this.disposeVehicleRig(this.vehicles[idx].rig);
      this.vehicles.splice(idx, 1);
      activeTrafficCount--;
    }

    // Dynamically replenish procedural traffic on SF main roads (throttled to keep frame times flat)
    if (this.trafficSpawnCooldown > 0) {
      this.trafficSpawnCooldown = Math.max(0, this.trafficSpawnCooldown - dt);
    }
    if (activeTrafficCount < TRAFFIC_CONFIG.TARGET_TRAFFIC_COUNT && this.trafficSpawnCooldown <= 0) {
      const occupied: Array<{ x: number; z: number }> = [];
      for (const ov of this.vehicles) occupied.push({ x: ov.x, z: ov.z });
      for (const pc of this.policeCruisers) occupied.push({ x: pc.x, z: pc.z });
      const placement = pickProceduralTrafficSpawn(this.px, this.pz, occupied);
      if (placement) {
        this.spawnProceduralTrafficVehicle(placement);
      }
      this.trafficSpawnCooldown = 0.45;
    }
  }

  private updatePedestrians(dt: number): void {
    const pedSpeedMult = this.blendedWeather.pedSpeedMultiplier;
    const useUmbrella = this.blendedWeather.rainIntensity > 0.25;
    for (const p of this.pedestrians) {
      if (p.hitFlashTimer > 0) {
        p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
        const flashOn = p.hitFlashTimer > 0;
        for (const m of p.rig.hitFlashMaterials) {
          m.emissive.setHex(flashOn ? 0xffffff : 0x000000);
          m.emissiveIntensity = flashOn ? 0.95 : 0;
        }
      }

      const physStep = stepCombatPhysics(
        p.physics,
        p.x,
        p.z,
        dt,
        false,
        'civilian',
        (nx, nz) => resolveWorldCollisions(nx, nz, 0.55),
      );
      p.x = physStep.x;
      p.z = physStep.z;

      if (p.fleeTimer > 0) {
        p.fleeTimer = Math.max(0, p.fleeTimer - dt);
      }

      if (!physStep.isImmobile) {
        const fleeMult = p.fleeTimer > 0 ? 1.85 : 1.0;
        const move = p.speed * pedSpeedMult * fleeMult * dt;
        if (p.axis === 'z') {
          p.z += p.dir * move;
          if (p.z > CITY_MAX_Z - 14 || p.z < NORTH_BAY_WATERLINE_Z + 14) {
            p.dir = (p.dir * -1) as 1 | -1;
          }
          p.yaw = p.dir > 0 ? 0 : Math.PI;
        } else {
          p.x += p.dir * move;
          if (p.x > BAY_WATERLINE_X - 12 || p.x < CITY_MIN_X + 12) {
            p.dir = (p.dir * -1) as 1 | -1;
          }
          p.yaw = p.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        p.gait += move * 2.4;
      }

      const y = groundHeightAt(p.x, p.z);
      const downDrop = -0.34 * Math.min(1, Math.abs(p.physics.bodyPitch) / 1.35);
      p.umbrella.visible = useUmbrella && !physStep.isImmobile;

      if (physStep.isImmobile) {
        this.applyCombatLimbPose(p.rig, p.physics, true);
      } else {
        const sw = Math.sin(p.gait) * 0.58;
        p.rig.leftLeg.rotation.x = sw;
        p.rig.rightLeg.rotation.x = -sw;
        p.rig.leftArm.rotation.x = useUmbrella ? -1.25 : -sw * 0.7;
        p.rig.rightArm.rotation.x = sw * 0.7;
      }
      p.rig.bodyGroup.rotation.x = physStep.isImmobile || p.physics.posture === 'staggered'
        ? p.physics.bodyPitch
        : useUmbrella
          ? 0.1
          : p.physics.bodyPitch;
      p.rig.bodyGroup.rotation.z = p.physics.bodyRoll;
      p.rig.root.position.set(p.x, y + p.physics.airY + downDrop, p.z);
      p.rig.root.rotation.y = p.yaw;
    }
  }

  private updateGuards(dt: number): void {
    const economy = this.callbacks.getEconomy();
    let activeAttackers = 0;
    for (const g of this.guards) {
      if (g.state === 'windup' || g.state === 'attack') activeAttackers++;
    }
    this.attackTokenCount = activeAttackers;

    for (const g of this.guards) {
      // Hit flash decay
      if (g.hitFlashTimer > 0) {
        g.hitFlashTimer = Math.max(0, g.hitFlashTimer - dt);
        const flashOn = g.hitFlashTimer > 0;
        for (const m of g.rig.hitFlashMaterials) {
          m.emissive.setHex(flashOn ? 0xffffff : 0x000000);
          m.emissiveIntensity = flashOn ? 0.95 : 0;
        }
      }

      const isKo = g.state === 'ko';
      const physStep = stepCombatPhysics(
        g.physics,
        g.x,
        g.z,
        dt,
        isKo,
        g.archetype,
        (nx, nz) => resolveWorldCollisions(nx, nz, 0.6),
      );
      g.x = physStep.x;
      g.z = physStep.z;
      g.vx = g.physics.vx;
      g.vz = g.physics.vz;

      if (isKo) {
        g.y = groundHeightAt(g.x, g.z);
        const downDrop = -0.34 * Math.min(1, Math.abs(g.physics.bodyPitch) / 1.35);
        g.rig.bodyGroup.rotation.x = g.physics.bodyPitch;
        g.rig.bodyGroup.rotation.z = g.physics.bodyRoll;
        this.applyCombatLimbPose(g.rig, g.physics, true);
        g.rig.root.position.set(g.x, g.y + g.physics.airY + downDrop, g.z);
        g.rig.root.rotation.y = g.yaw;
        if (g.rig.thermalGroup) g.rig.thermalGroup.visible = false;

        g.stateTimer -= dt;
        if (g.stateTimer <= 0) {
          // Respawn back at campus post
          g.hp = g.maxHp;
          g.x = g.homeX;
          g.z = g.homeZ;
          g.y = groundHeightAt(g.x, g.z);
          g.alerted = false;
          g.state = 'patrol';
          resetCombatPhysicsState(g.physics);
          g.rig.bodyGroup.rotation.set(0, 0, 0);
          g.rig.root.position.set(g.x, g.y, g.z);
          if (g.rig.thermalGroup) g.rig.thermalGroup.visible = this.droneActive && this.droneThermalMode;
        }
        continue;
      }

      if (physStep.isImmobile) {
        g.y = groundHeightAt(g.x, g.z);
        const downDrop = -0.34 * Math.min(1, Math.abs(g.physics.bodyPitch) / 1.35);
        g.rig.bodyGroup.rotation.x = g.physics.bodyPitch;
        g.rig.bodyGroup.rotation.z = g.physics.bodyRoll;
        this.applyCombatLimbPose(g.rig, g.physics, true);
        g.rig.root.position.set(g.x, g.y + g.physics.airY + downDrop, g.z);
        g.rig.root.rotation.y = g.yaw;
        if (g.rig.telegraphRing) g.rig.telegraphRing.visible = false;
        if (g.rig.spottedRing) g.rig.spottedRing.visible = false;
        if (g.rig.thermalGroup) g.rig.thermalGroup.visible = this.droneActive && this.droneThermalMode;
        continue;
      }

      if (g.rig.spottedRing) {
        const isSpotted = Boolean(economy.recon.spottedGuards[g.id]);
        g.rig.spottedRing.visible = isSpotted;
        if (isSpotted) {
          g.rig.spottedRing.rotation.z += dt * 2.4;
        }
      }
      if (g.rig.thermalGroup) {
        g.rig.thermalGroup.visible = this.droneActive && this.droneThermalMode;
      }

      if (g.stunTimer > 0) {
        g.stunTimer = Math.max(0, g.stunTimer - dt);
        g.y = groundHeightAt(g.x, g.z);
        g.rig.bodyGroup.rotation.x = g.physics.bodyPitch;
        g.rig.bodyGroup.rotation.z = g.physics.bodyRoll + Math.sin(this.elapsed * 32) * 0.12;
        g.rig.root.position.set(g.x, g.y + g.physics.airY, g.z);
        continue;
      }
      g.rig.bodyGroup.rotation.x = g.physics.bodyPitch;
      g.rig.bodyGroup.rotation.z = g.physics.bodyRoll;

      const dx = this.px - g.x;
      const dz = this.pz - g.z;
      const distToPlayer = Math.hypot(dx, dz);

      const outfitFx = computeOutfitWeatherEffects(economy.appearance.outfitId, this.weatherState);
      const visionMult = this.blendedWeather.guardVisionMultiplier * outfitFx.stealthVisibilityMultiplier;
      const guardSpeedMult = this.blendedWeather.guardSpeedMultiplier;
      const newsSuspicion = computeCityNewsImpact(economy.newsFeed).guardSuspicionMultiplier;
      const alertRange = 26 * visionMult * newsSuspicion;
      const disengageRange = 36 * visionMult * newsSuspicion;

      // Alert if player has high Wanted level and enters weather-adjusted visibility range
      if (economy.wantedLevel >= 1 && distToPlayer < alertRange) {
        g.alerted = true;
      } else if (economy.wantedLevel === 0 && distToPlayer > disengageRange) {
        g.alerted = false;
        g.state = 'patrol';
      }

      if (!g.alerted) {
        // Calm campus patrol loop (hidden guards keep tighter rear-wing patrol so they stay behind cover)
        const patrolAmp = g.hiddenBehindWall ? 1.0 : 4.5;
        const patrolX = g.homeX + Math.sin(this.elapsed * 0.65 + g.homeZ) * patrolAmp;
        const pdx = patrolX - g.x;
        const step = Math.sign(pdx) * Math.min(Math.abs(pdx), 1.8 * guardSpeedMult * dt);
        g.x += step;
        g.yaw = pdx >= 0 ? Math.PI / 2 : -Math.PI / 2;
        g.gaitPhase += Math.abs(step) * 2.5;
        if (g.rig.telegraphRing) g.rig.telegraphRing.visible = false;
      } else {
        // 3 Distinct Archetype Policies
        g.yaw = Math.atan2(dx, dz);

        if (g.state === 'patrol' || g.state === 'chase') {
          if (g.rig.telegraphRing) g.rig.telegraphRing.visible = false;

          if (g.archetype === 'enforcer') {
            // Policy 1: Direct fast melee/taser chaser
            if (distToPlayer > 3.2) {
              const mv = g.speed * guardSpeedMult * dt;
              g.x += (dx / distToPlayer) * mv;
              g.z += (dz / distToPlayer) * mv;
              g.gaitPhase += mv * 2.5;
            } else if (this.attackTokenCount < 3) {
              g.state = 'windup';
              g.stateTimer = 0.45;
              this.attackTokenCount++;
              gameAudio.playTelegraph();
            }
          } else if (g.archetype === 'marksman') {
            // Policy 2: Mid-range kiter/strafer (maintains weather-adjusted spacing)
            const idealMin = 10 * visionMult + 2;
            const idealMax = 18 * visionMult + 3;
            let moveX = 0;
            let moveZ = 0;
            if (distToPlayer > idealMax) {
              moveX = dx / distToPlayer;
              moveZ = dz / distToPlayer;
            } else if (distToPlayer < idealMin) {
              moveX = -dx / distToPlayer;
              moveZ = -dz / distToPlayer;
            }
            // Perpendicular tactical strafe
            moveX += (-dz / Math.max(1, distToPlayer)) * g.strafeSign * 0.65;
            moveZ += (dx / Math.max(1, distToPlayer)) * g.strafeSign * 0.65;
            const mLen = Math.hypot(moveX, moveZ) || 1;
            const mv = g.speed * 0.85 * guardSpeedMult * dt;
            g.x += (moveX / mLen) * mv;
            g.z += (moveZ / mLen) * mv;
            g.gaitPhase += mv * 2.3;

            g.stateTimer -= dt;
            if (distToPlayer < Math.max(14, 26 * visionMult) && g.stateTimer <= 0 && this.attackTokenCount < 3) {
              g.state = 'windup';
              g.stateTimer = 0.58;
              this.attackTokenCount++;
              gameAudio.playTelegraph();
            }
          } else {
            // Policy 3: Juggernaut line-of-sight heavy charger
            if (distToPlayer > 14 * visionMult) {
              const mv = g.speed * guardSpeedMult * dt;
              g.x += (dx / distToPlayer) * mv;
              g.z += (dz / distToPlayer) * mv;
              g.gaitPhase += mv * 2.1;
            } else if (this.attackTokenCount < 3) {
              g.state = 'windup';
              g.stateTimer = 0.68;
              g.chargeDirX = dx / Math.max(0.1, distToPlayer);
              g.chargeDirZ = dz / Math.max(0.1, distToPlayer);
              this.attackTokenCount++;
              gameAudio.playTelegraph();
            }
          }
        } else if (g.state === 'windup') {
          // Visible ground ring windup telegraph
          if (g.rig.telegraphRing) {
            g.rig.telegraphRing.visible = true;
            const pulse = 1 + Math.sin(this.elapsed * 26) * 0.2;
            g.rig.telegraphRing.scale.set(pulse, pulse, 1);
          }
          g.stateTimer -= dt;
          if (g.stateTimer <= 0) {
            g.state = 'attack';
            g.stateTimer = g.archetype === 'juggernaut' ? 0.55 : 0.16;

            if (g.archetype === 'marksman') {
              // Fire visible ranged bolt + muzzle flash toward player
              const start = new THREE.Vector3(g.x, g.y + 1.35, g.z);
              const end = new THREE.Vector3(this.px, this.py + 1.15, this.pz);
              this.triggerMuzzleFlash(g.x + Math.sin(g.yaw) * 0.55, g.y + 1.35, g.z + Math.cos(g.yaw) * 0.55, g.yaw, 0x38bdf8, 0.85);
              this.spawnTracer(start, end, 0x38bdf8);
              gameAudio.playWeaponFire('pistol');
              if (distToPlayer < 25) {
                this.damagePlayer(14);
              }
            } else if (g.archetype === 'enforcer') {
              gameAudio.playWeaponFire('taser');
              if (distToPlayer < 4.1) {
                this.damagePlayer(16);
              }
            }
          }
        } else if (g.state === 'attack') {
          if (g.archetype === 'juggernaut') {
            // High-speed bull rush along locked charge vector
            const rush = 15.5 * dt;
            g.x += g.chargeDirX * rush;
            g.z += g.chargeDirZ * rush;
            g.gaitPhase += rush * 2.6;
            if (distToPlayer < 2.2) {
              this.damagePlayer(24);
              g.state = 'recover';
              g.stateTimer = 1.25;
            }
          }
          g.stateTimer -= dt;
          if (g.stateTimer <= 0) {
            g.state = 'recover';
            g.stateTimer = g.archetype === 'marksman' ? 1.65 : 1.05;
            if (g.rig.telegraphRing) g.rig.telegraphRing.visible = false;
          }
        } else if (g.state === 'recover') {
          if (g.rig.telegraphRing) g.rig.telegraphRing.visible = false;
          g.stateTimer -= dt;
          if (g.stateTimer <= 0) {
            g.state = 'chase';
            g.stateTimer = 1.1;
          }
        }
      }

      const resolved = resolveWorldCollisions(g.x, g.z, 0.6);
      g.x = resolved.x;
      g.z = resolved.z;
      g.y = groundHeightAt(g.x, g.z);

      const sw = Math.sin(g.gaitPhase) * 0.62;
      g.rig.leftLeg.rotation.x = sw;
      g.rig.rightLeg.rotation.x = -sw;
      g.rig.leftArm.rotation.x = -sw * 0.6;
      g.rig.rightArm.rotation.x = g.alerted ? -1.15 : sw * 0.6;
      g.rig.root.position.set(g.x, g.y + g.physics.airY, g.z);
      g.rig.root.rotation.y = g.yaw;
    }
  }

  private findPoliceDispatchPoint(slotIndex: number): { x: number; z: number } {
    const intersections: [number, number][] = [
      [18, -26],
      [18, 10],
      [18, 46],
      [-18, -26],
      [-18, 10],
      [-18, 46],
      [54, -26],
      [54, 10],
      [54, 46],
      [-54, 10],
      [-54, 46],
    ];
    // Pick a street intersection ~22-46m from player so patrols visibly converge without popping on top of player
    let best = intersections[slotIndex % intersections.length];
    let bestScore = Infinity;
    for (let i = 0; i < intersections.length; i++) {
      const [ix, iz] = intersections[(i + slotIndex) % intersections.length];
      const d = Math.hypot(ix - this.px, iz - this.pz);
      if (d < 18) continue;
      const score = Math.abs(d - 30);
      if (score < bestScore) {
        bestScore = score;
        best = [ix, iz];
      }
    }
    const safe = resolveWorldCollisions(best[0], best[1], 0.8);
    return { x: safe.x, z: safe.z };
  }

  private updatePolicePatrols(dt: number): void {
    const economy = this.callbacks.getEconomy();
    const wantedLevel = economy.wantedLevel;
    const tier = getWantedTier(wantedLevel);
    const outfitFx = computeOutfitWeatherEffects(economy.appearance.outfitId, this.weatherState);
    const visionMult = this.blendedWeather.guardVisionMultiplier * outfitFx.stealthVisibilityMultiplier;
    const speedWeatherMult = this.blendedWeather.guardSpeedMultiplier;
    const trafficWeatherMult = this.blendedWeather.trafficSpeedMultiplier;

    this.policeSirenCooldown = Math.max(0, this.policeSirenCooldown - dt);

    // 1. Dispatch or stand down pooled SFPD foot officers according to current Wanted Level
    if (wantedLevel === 0) {
      for (const p of this.policeOfficers) {
        if (p.active) {
          p.active = false;
          p.rig.root.visible = false;
          if (p.rig.telegraphRing) p.rig.telegraphRing.visible = false;
        }
      }
    } else {
      let activeCount = 0;
      for (const p of this.policeOfficers) {
        if (p.active && p.state !== 'ko') activeCount++;
      }

      if (activeCount < tier.targetOfficers) {
        for (let i = 0; i < this.policeOfficers.length && activeCount < tier.targetOfficers; i++) {
          const p = this.policeOfficers[i];
          if (p.active) continue;
          // Hold heavy tactical units for Wanted Level 3+
          if (p.heavySwat && wantedLevel < 3) continue;
          const pt = this.findPoliceDispatchPoint(i);
          p.active = true;
          p.hp = p.maxHp;
          p.x = pt.x + (i % 2 === 0 ? -1.4 : 1.4);
          p.z = pt.z;
          p.y = groundHeightAt(p.x, p.z);
          p.vx = 0;
          p.vz = 0;
          p.state = 'chase';
          p.stateTimer = 0.8;
          p.stunTimer = 0;
          p.hitFlashTimer = 0;
          resetCombatPhysicsState(p.physics);
          p.rig.bodyGroup.rotation.set(0, 0, 0);
          p.rig.root.position.set(p.x, p.y, p.z);
          p.rig.root.visible = true;
          p.rig.weaponMeshes.pistol.visible = !tier.heavyWeapon && !p.heavySwat;
          p.rig.weaponMeshes.carbine.visible = tier.heavyWeapon || p.heavySwat;
          activeCount++;
        }
      }
    }

    // 2. Update active SFPD Officers pursuit AI
    for (let i = 0; i < this.policeOfficers.length; i++) {
      const p = this.policeOfficers[i];
      if (!p.active) continue;

      if (p.hitFlashTimer > 0) {
        p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
        const flashOn = p.hitFlashTimer > 0;
        for (const m of p.rig.hitFlashMaterials) {
          m.emissive.setHex(flashOn ? 0xffffff : 0x000000);
          m.emissiveIntensity = flashOn ? 0.95 : 0;
        }
      }

      const isKo = p.state === 'ko';
      const physStep = stepCombatPhysics(
        p.physics,
        p.x,
        p.z,
        dt,
        isKo,
        p.heavySwat ? 'heavy_swat' : 'police',
        (nx, nz) => resolveWorldCollisions(nx, nz, 0.6),
      );
      p.x = physStep.x;
      p.z = physStep.z;
      p.vx = p.physics.vx;
      p.vz = p.physics.vz;

      if (isKo) {
        p.y = groundHeightAt(p.x, p.z);
        const downDrop = -0.34 * Math.min(1, Math.abs(p.physics.bodyPitch) / 1.35);
        p.rig.bodyGroup.rotation.x = p.physics.bodyPitch;
        p.rig.bodyGroup.rotation.z = p.physics.bodyRoll;
        this.applyCombatLimbPose(p.rig, p.physics, true);
        p.rig.root.position.set(p.x, p.y + p.physics.airY + downDrop, p.z);
        p.rig.root.rotation.y = p.yaw;

        p.stateTimer -= dt;
        if (p.stateTimer <= 0) {
          p.active = false;
          p.rig.root.visible = false;
          resetCombatPhysicsState(p.physics);
          p.rig.bodyGroup.rotation.set(0, 0, 0);
        }
        continue;
      }

      if (physStep.isImmobile) {
        p.y = groundHeightAt(p.x, p.z);
        const downDrop = -0.34 * Math.min(1, Math.abs(p.physics.bodyPitch) / 1.35);
        p.rig.bodyGroup.rotation.x = p.physics.bodyPitch;
        p.rig.bodyGroup.rotation.z = p.physics.bodyRoll;
        this.applyCombatLimbPose(p.rig, p.physics, true);
        p.rig.root.position.set(p.x, p.y + p.physics.airY + downDrop, p.z);
        p.rig.root.rotation.y = p.yaw;
        if (p.rig.telegraphRing) p.rig.telegraphRing.visible = false;
        continue;
      }

      if (p.stunTimer > 0) {
        p.stunTimer = Math.max(0, p.stunTimer - dt);
        p.y = groundHeightAt(p.x, p.z);
        p.rig.bodyGroup.rotation.x = p.physics.bodyPitch;
        p.rig.bodyGroup.rotation.z = p.physics.bodyRoll + Math.sin(this.elapsed * 32) * 0.12;
        p.rig.root.position.set(p.x, p.y + p.physics.airY, p.z);
        continue;
      }
      p.rig.bodyGroup.rotation.x = p.physics.bodyPitch;
      p.rig.bodyGroup.rotation.z = p.physics.bodyRoll;

      const dx = this.px - p.x;
      const dz = this.pz - p.z;
      const dist = Math.hypot(dx, dz) || 0.01;
      p.yaw = Math.atan2(dx, dz);

      const effectiveSpeed = p.baseSpeed * tier.chaseSpeedMult * speedWeatherMult;
      const fireRange = Math.max(15, 25 * visionMult);

      if (p.state === 'chase') {
        if (p.rig.telegraphRing) p.rig.telegraphRing.visible = false;
        let moveX = 0;
        let moveZ = 0;
        if (dist > 13.5) {
          moveX = dx / dist;
          moveZ = dz / dist;
        } else if (dist < 7.5) {
          moveX = -dx / dist;
          moveZ = -dz / dist;
        }
        // Tactical flanking offset so officers fan out instead of stacking single-file
        moveX += (-dz / dist) * p.strafeSign * 0.48;
        moveZ += (dx / dist) * p.strafeSign * 0.48;
        const mLen = Math.hypot(moveX, moveZ) || 1;
        const mv = effectiveSpeed * dt;
        p.x += (moveX / mLen) * mv;
        p.z += (moveZ / mLen) * mv;
        p.gaitPhase += mv * 2.5;

        p.stateTimer -= dt;
        if (dist < fireRange && p.stateTimer <= 0 && this.attackTokenCount < 3) {
          p.state = 'windup';
          p.stateTimer = 0.56;
          this.attackTokenCount++;
          gameAudio.playTelegraph();
        }
      } else if (p.state === 'windup') {
        if (p.rig.telegraphRing) {
          p.rig.telegraphRing.visible = true;
          const pulse = 1 + Math.sin(this.elapsed * 28) * 0.22;
          p.rig.telegraphRing.scale.set(pulse, pulse, 1);
        }
        p.stateTimer -= dt;
        if (p.stateTimer <= 0) {
          p.state = 'attack';
          p.stateTimer = 0.16;
          const start = new THREE.Vector3(p.x, p.y + 1.35, p.z);
          const end = new THREE.Vector3(this.px, this.py + 1.15, this.pz);
          this.triggerMuzzleFlash(p.x + Math.sin(p.yaw) * 0.55, p.y + 1.35, p.z + Math.cos(p.yaw) * 0.55, p.yaw, 0x60a5fa, 0.9);
          this.spawnTracer(start, end, 0x60a5fa);
          gameAudio.playWeaponFire(tier.heavyWeapon || p.heavySwat ? 'carbine' : 'pistol');
          if (dist < fireRange + 2) {
            this.damagePlayer(tier.attackDamage);
          }
        }
      } else if (p.state === 'attack') {
        p.stateTimer -= dt;
        if (p.stateTimer <= 0) {
          p.state = 'recover';
          p.stateTimer = Math.max(0.95, 1.7 - wantedLevel * 0.12);
          if (p.rig.telegraphRing) p.rig.telegraphRing.visible = false;
        }
      } else if (p.state === 'recover') {
        if (p.rig.telegraphRing) p.rig.telegraphRing.visible = false;
        p.stateTimer -= dt;
        if (p.stateTimer <= 0) {
          p.state = 'chase';
          p.stateTimer = 1.0;
        }
      }

      const resolved = resolveWorldCollisions(p.x, p.z, 0.6);
      p.x = resolved.x;
      p.z = resolved.z;
      p.y = groundHeightAt(p.x, p.z);

      const sw = Math.sin(p.gaitPhase) * 0.62;
      p.rig.leftLeg.rotation.x = sw;
      p.rig.rightLeg.rotation.x = -sw;
      p.rig.leftArm.rotation.x = -sw * 0.6;
      p.rig.rightArm.rotation.x = -1.15;
      p.rig.root.position.set(p.x, p.y + p.physics.airY, p.z);
      p.rig.root.rotation.y = p.yaw;
    }

    // 3. Update SFPD Patrol Cruisers (routine city patrol at Wanted 0, flashing pursuit at Wanted 1+)
    const flashPhase = Math.floor(this.elapsed * 7.5) % 2 === 0;
    for (let i = 0; i < this.policeCruisers.length; i++) {
      const c = this.policeCruisers[i];
      const shouldPursue = wantedLevel > 0 && i < tier.targetCruisers;
      c.pursuing = shouldPursue;

      if (c.rig.sirenRed && c.rig.sirenBlue) {
        if (shouldPursue) {
          c.rig.sirenRed.emissiveIntensity = flashPhase ? 2.8 : 0.15;
          c.rig.sirenBlue.emissiveIntensity = flashPhase ? 0.15 : 2.8;
        } else {
          c.rig.sirenRed.emissiveIntensity = 0.15;
          c.rig.sirenBlue.emissiveIntensity = 0.15;
        }
      }

      if (!shouldPursue) {
        // Calm San Francisco corridor patrol
        const cruiseSpeed = 8.8 * trafficWeatherMult;
        if (c.patrolAxis === 'z') {
          c.z += c.patrolDir * cruiseSpeed * dt;
          if (c.z > CITY_MAX_Z - 14) c.patrolDir = -1;
          if (c.z < NORTH_BAY_WATERLINE_Z + 16) c.patrolDir = 1;
          c.yaw = c.patrolDir > 0 ? 0 : Math.PI;
        } else {
          c.x += c.patrolDir * cruiseSpeed * dt;
          if (c.x > BAY_WATERLINE_X - 14) c.patrolDir = -1;
          if (c.x < CITY_MIN_X + 16) c.patrolDir = 1;
          c.yaw = c.patrolDir > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        c.speed = cruiseSpeed;
      } else {
        // Active SFPD pursuit intercept steering
        const dx = this.px - c.x;
        const dz = this.pz - c.z;
        const dist = Math.hypot(dx, dz) || 0.01;
        const desiredYaw = Math.atan2(dx, dz);
        let angleDiff = desiredYaw - c.yaw;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        c.yaw += Math.max(-2.6 * dt, Math.min(2.6 * dt, angleDiff));

        const targetSpeed = dist > 14 ? 14.5 * tier.chaseSpeedMult * trafficWeatherMult : dist > 10 ? 5.5 : 0;
        c.speed = THREE.MathUtils.lerp(c.speed, targetSpeed, 1 - Math.exp(-3.5 * dt));

        const nextX = c.x + Math.sin(c.yaw) * c.speed * dt;
        const nextZ = c.z + Math.cos(c.yaw) * c.speed * dt;
        const col = resolveWorldCollisions(nextX, nextZ, 2.2);
        c.x = col.x;
        c.z = col.z;
        if (col.collided) {
          c.speed *= 0.35;
          c.yaw += 0.9 * dt;
        }

        if (dist < 32 && this.policeSirenCooldown <= 0) {
          gameAudio.playPoliceSirenPulse();
          this.policeSirenCooldown = 5.5;
        }
      }

      c.y = groundHeightAt(c.x, c.z);
      c.wheelSpin += c.speed * dt * 2.2;
      for (const w of c.rig.wheels) w.rotation.x = c.wheelSpin;
      c.rig.root.position.set(c.x, c.y, c.z);
      c.rig.root.rotation.y = c.yaw;
    }
  }

  private damagePlayer(amount: number): void {
    // Vehicle chassis mitigates half damage while driving; outfit weather protection scales incoming hits
    const eco = this.callbacks.getEconomy();
    const outfitFx = computeOutfitWeatherEffects(eco.appearance.outfitId, this.weatherState);
    const finalDmg = (this.activeVehicle ? amount * 0.45 : amount) * outfitFx.damageTakenMultiplier;
    this.playerHitFlash = 0.14;
    this.trauma = Math.min(1, this.trauma + 0.42);
    gameAudio.playHit(true);
    this.emitParticles(this.px, this.py + 1.2, this.pz, 10, 0xef4444, 5.5);

    let defeated = false;
    this.callbacks.updateEconomy((prev) => {
      const nextVitals = applyDamage(prev.vitals, finalDmg, 1);
      if (nextVitals.hp <= 0) defeated = true;
      return {
        ...prev,
        vitals: nextVitals,
      };
    });

    if (defeated) {
      this.callbacks.onPlayerDefeated();
    }
  }

  private updateParticlesAndTracers(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      const s = p.size * ratio;
      _quat.identity();
      _scale.set(s, s, s);
      _mat4.compose(_v1.set(p.x, p.y, p.z), _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(p.color));
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        t.mesh.geometry.dispose();
        (t.mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private updateCamera(dt: number): void {
    const inCar = this.activeVehicle !== null;
    const dist = inCar ? 9.4 : 5.6;
    const height = inCar ? 2.15 : 1.15;
    const shoulder = inCar ? 0 : 0.78;

    const anchorX = this.px;
    const anchorY = this.py + (inCar ? 1.3 : 1.52);
    const anchorZ = this.pz;

    // Over-the-shoulder GTA chase camera behind player (camYaw=0 -> camera at +Z looking -Z north)
    const sinY = Math.sin(this.camYaw);
    const cosY = Math.cos(this.camYaw);
    const rightX = cosY * shoulder;
    const rightZ = -sinY * shoulder;

    const desiredX = anchorX + sinY * dist * Math.cos(this.camPitch) + rightX;
    const desiredY = anchorY + height + Math.sin(this.camPitch) * dist * 0.6;
    const desiredZ = anchorZ + cosY * dist * Math.cos(this.camPitch) + rightZ;

    // Pull camera forward if a building stands between anchor and desired offset
    _v1.set(anchorX, anchorY, anchorZ);
    _v2.set(desiredX - anchorX, desiredY - anchorY, desiredZ - anchorZ);
    const desiredDist = _v2.length();
    _v2.normalize();

    let finalDist = desiredDist;
    this.raycaster.set(_v1, _v2);
    this.raycaster.far = desiredDist;
    const hits = this.raycaster.intersectObjects(this.buildingMeshes, true);
    if (hits.length > 0 && hits[0].distance < desiredDist) {
      finalDist = Math.max(2.0, hits[0].distance - 0.65);
    }

    const clampedX = anchorX + _v2.x * finalDist;
    const clampedY = Math.max(groundHeightAt(clampedX, anchorZ + _v2.z * finalDist) + 0.9, anchorY + _v2.y * finalDist);
    const clampedZ = anchorZ + _v2.z * finalDist;

    // Aim horizon look point ahead of protagonist so skyscrapers & Golden Gate fill the sky
    const lookAhead = inCar ? 18 : 14;
    const targetLookX = anchorX - sinY * lookAhead + rightX * 0.5;
    const targetLookY = anchorY + (inCar ? 1.35 : 0.95) - Math.sin(this.camPitch) * 2.2;
    const targetLookZ = anchorZ - cosY * lookAhead + rightZ * 0.5;

    const damp = 1 - Math.exp(-10 * dt);
    this.camPos.lerp(_v3.set(clampedX, clampedY, clampedZ), damp);
    this.camLook.lerp(_v1.set(targetLookX, targetLookY, targetLookZ), damp);

    // Snappy speed FOV widening + combat FOV punch
    const speedRatio = inCar
      ? Math.min(1, Math.abs(this.activeVehicle!.speed) / 34)
      : this.keysHeld.has('ShiftLeft') || this.keysHeld.has('ShiftRight')
        ? 0.42
        : 0;
    const targetFov = 60 + speedRatio * 12 + this.fovPunch;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Decaying trauma^2 positional + rotational camera shake
    const shake = this.trauma * this.trauma * 0.55;
    const sx = (Math.random() * 2 - 1) * shake;
    const sy = (Math.random() * 2 - 1) * shake;
    const sz = (Math.random() * 2 - 1) * shake * 0.5;
    const shakeRoll = (Math.random() * 2 - 1) * this.trauma * this.trauma * 0.045;

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z + sz);
    this.camera.lookAt(this.camLook.x, this.camLook.y, this.camLook.z);
    if (Math.abs(shakeRoll) > 0.0005) {
      this.camera.rotateZ(shakeRoll);
    }
  }

  private emitHudSnapshot(prompt: InteractPrompt | null, isSprinting: boolean): void {
    const economy = this.callbacks.getEconomy();
    const actors: MinimapActor[] = [];

    for (const c of Object.values(TECH_COMPANIES)) {
      actors.push({ x: c.x, z: c.z, kind: 'campus', color: c.color });
    }
    for (const p of economy.properties) {
      actors.push({
        x: p.x,
        z: p.z,
        kind: 'property',
        color: p.owned ? '#10b981' : '#94a3b8',
      });
    }
    for (const v of this.vehicles) {
      if (v === this.activeVehicle) continue;
      if (!v.isPlayerOwned && Math.hypot(v.x - this.px, v.z - this.pz) > 95) continue;
      actors.push({
        x: v.x,
        z: v.z,
        kind: 'car',
        color: v.isPlayerOwned ? '#38bdf8' : '#94a3b8',
      });
    }
    for (const g of this.guards) {
      if (g.state === 'ko') continue;
      actors.push({
        x: g.x,
        z: g.z,
        kind: 'guard',
        color: g.alerted ? '#ef4444' : economy.recon.spottedGuards[g.id] ? '#22d3ee' : '#f59e0b',
        alerted: g.alerted,
        spotted: Boolean(economy.recon.spottedGuards[g.id]),
      });
    }
    let activePoliceCount = 0;
    for (const p of this.policeOfficers) {
      if (!p.active || p.state === 'ko') continue;
      activePoliceCount++;
      actors.push({
        x: p.x,
        z: p.z,
        kind: 'police',
        color: '#3b82f6',
        alerted: true,
      });
    }
    for (const c of this.policeCruisers) {
      if (c.pursuing) activePoliceCount++;
      actors.push({
        x: c.x,
        z: c.z,
        kind: 'police',
        color: '#3b82f6',
        alerted: c.pursuing,
      });
    }
    const tracked = economy.dailyMissions.find(
      (m) => m.id === economy.trackedMissionId && m.status === 'active' && m.targetX !== undefined && m.targetZ !== undefined,
    );
    if (tracked && tracked.targetX !== undefined && tracked.targetZ !== undefined) {
      actors.push({
        x: tracked.targetX,
        z: tracked.targetZ,
        kind: 'mission',
        color: '#facc15',
      });
    }

    let knockedDownCount = 0;
    for (const g of this.guards) {
      if (g.state === 'ko' || g.physics.posture === 'knocked_down') knockedDownCount++;
    }
    for (const p of this.policeOfficers) {
      if (p.active && (p.state === 'ko' || p.physics.posture === 'knocked_down')) knockedDownCount++;
    }
    for (const ped of this.pedestrians) {
      if (ped.physics.posture === 'knocked_down') knockedDownCount++;
    }
    this.container.dataset.knockedDownCount = String(knockedDownCount);

    this.camera.updateMatrixWorld();

    const projectedDamageNumbers: FloatingDamageNumber[] = [];
    for (let i = 0; i < this.damageEvents.length; i++) {
      const ev = this.damageEvents[i];
      _projVec.set(ev.worldX, ev.worldY, ev.worldZ).project(this.camera);
      const hudNum = buildHudDamageNumber(ev, _projVec.x, _projVec.y, _projVec.z);
      if (hudNum) {
        projectedDamageNumbers.push(hudNum);
      }
    }

    // Project Drone Recon Threat Markers & Security Laser Grids onto screen when Drone Feed is live
    const droneGuardMarkers: DroneGuardMarker[] = [];
    const droneLaserMarkers: DroneLaserGridMarker[] = [];
    const droneSpecs = getReconDroneSpecs(economy.recon);
    let nearestCampusId: CompanyId | null = null;
    let nearestCampusName: string | null = null;
    let nearestCampusDistance: number | null = null;

    if (this.droneActive) {
      for (const c of Object.values(TECH_COMPANIES)) {
        const cd = Math.hypot(c.x - this.droneX, c.z - this.droneZ);
        if (nearestCampusDistance === null || cd < nearestCampusDistance) {
          nearestCampusDistance = Math.round(cd);
          nearestCampusId = c.id;
          nearestCampusName = c.name;
        }
      }

      const camX = this.camera.position.x;
      const camY = this.camera.position.y;
      const camZ = this.camera.position.z;

      for (let i = 0; i < this.guards.length; i++) {
        const g = this.guards[i];
        if (g.state === 'ko') continue;
        const dist = Math.hypot(g.x - this.droneX, g.z - this.droneZ);
        if (dist > 38) continue;
        const occluded = isSegmentBlockedByBuildings(camX, camY, camZ, g.x, g.y + 1.5, g.z);
        if (!this.droneThermalMode && occluded) continue;

        _projVec.set(g.x, g.y + (g.hiddenBehindWall ? 0.85 : 2.35), g.z).project(this.camera);
        const marker = projectGuardMarkerToHud({
          id: g.id,
          companyId: g.companyId,
          archetype: g.archetype,
          label: `${TECH_COMPANIES[g.companyId].ticker} ${formatGuardRoleLabel(g.archetype)}`,
          hp: g.hp,
          maxHp: g.maxHp,
          alerted: g.alerted,
          spotted: Boolean(economy.recon.spottedGuards[g.id]),
          distanceMeters: dist,
          ndcX: _projVec.x,
          ndcY: _projVec.y,
          ndcZ: _projVec.z,
          occluded,
          hidden: g.hiddenBehindWall,
        });
        if (marker) {
          droneGuardMarkers.push(marker);
        }
      }

      for (let i = 0; i < this.laserGrids.length; i++) {
        const lg = this.laserGrids[i];
        const dist = Math.hypot(lg.spec.x - this.droneX, lg.spec.z - this.droneZ);
        if (dist > 38) continue;
        const targetY = lg.y + lg.spec.yOffset;
        const occluded =
          lg.spec.interior ||
          isSegmentBlockedByBuildings(camX, camY, camZ, lg.spec.x, targetY, lg.spec.z);
        if (!this.droneThermalMode && occluded) continue;

        _projVec.set(lg.spec.x, lg.y + lg.spec.height + 0.35, lg.spec.z).project(this.camera);
        const laserMarker = projectLaserGridMarkerToHud({
          id: lg.spec.id,
          companyId: lg.spec.companyId,
          label: lg.spec.label,
          beamCount: lg.spec.beamCount,
          distanceMeters: dist,
          occluded,
          ndcX: _projVec.x,
          ndcY: _projVec.y,
          ndcZ: _projVec.z,
        });
        if (laserMarker) {
          droneLaserMarkers.push(laserMarker);
        }
      }
    }

    const driftIntensity = this.activeVehicle?.driftIntensity ?? 0;
    const isDrifting = driftIntensity > 0.24 && Math.abs(this.activeVehicle?.speed ?? 0) > 6.5;
    const speedLinesIntensity = computeSpeedLinesIntensity({
      inVehicle: this.activeVehicle !== null,
      speed: this.activeVehicle?.speed ?? 0,
      topSpeed: this.activeVehicle?.topSpeed ?? 30,
      driftIntensity,
      isSprinting,
    });

    this.callbacks.onHudUpdate({
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.droneActive ? this.droneCamYaw : this.camYaw,
      district: getDistrictName(this.droneActive ? this.droneX : this.px, this.droneActive ? this.droneZ : this.pz),
      weather: this.weatherState,
      inVehicle: this.activeVehicle !== null,
      vehicleName: this.activeVehicle?.name ?? '',
      speedMph: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 2.4) : 0,
      isSprinting,
      isDrifting,
      speedLinesIntensity,
      activePoliceCount,
      prompt,
      activeDialogue: this.activeDialogue,
      hitMarker: this.activeHitMarker,
      damageNumbers: projectedDamageNumbers,
      photoMode: { ...this.photoMode },
      droneMode: {
        active: this.droneActive,
        thermalMode: this.droneThermalMode,
        battery: Math.round(this.droneActive ? this.droneBattery : economy.recon.battery),
        batteryPacks: economy.recon.batteryPacks,
        upgradedOptics: economy.recon.upgradedOptics,
        altitudeMeters: Math.max(1, Math.round(this.droneY - groundHeightAt(this.droneX, this.droneZ))),
        scanRadiusMeters: droneSpecs.scanRadius,
        distanceFromPlayerMeters: Math.round(Math.hypot(this.droneX - this.px, this.droneZ - this.pz)),
        maxRangeMeters: droneSpecs.maxRange,
        droneX: this.droneX,
        droneZ: this.droneZ,
        pulseActive: this.dronePulseTimer > 0,
        laserGridsDetected: droneLaserMarkers.length,
        nearestCampusId,
        nearestCampusName,
        nearestCampusDistance,
      },
      droneGuardMarkers,
      droneLaserMarkers,
      minimapActors: actors,
      nearbyNpcs: this.getLocalNpcTargets(5),
    });
  }

  // ---- Software-WebGL Safe Render Loop ----

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateSimulation(dt);
    this.postFx.render();

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('touchstart', this.onCanvasTouchStart);
    window.removeEventListener('touchmove', this.onCanvasTouchMove);
    window.removeEventListener('touchend', this.onCanvasTouchEnd);
    window.removeEventListener('touchcancel', this.onCanvasTouchEnd);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('resize', this.onResize);

    gameAudio.stopWeatherAmbience();
    gameAudio.stopDistrictSoundscape();
    gameAudio.stopPoliceSiren();
    this.renderer.domElement.style.filter = 'none';
    this.postFx.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}
