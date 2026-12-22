export type CameraPresetId = 'top' | 'bird' | 'blokN' | 'dewan' | 'inside';

export type LightingMode = 'day' | 'evening';

export interface GazeboSpec {
  id: number;
  label: string;
  row: number;
  col: number;
  x: number;
  z: number;
  /** Side index (0..7) left open for entrance facing the nearest walkway */
  entranceSideIndex: number;
  /** World-space angle (radians) pointing outward from gazebo center through the entrance */
  entranceAngle: number;
}

export interface CameraTargetState {
  position: [number, number, number];
  target: [number, number, number];
}

export interface ProjectedLabel {
  id: 'blokN' | 'dewan';
  text: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface LightingPalette {
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  fillColor: number;
  fillIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  exposure: number;
  envIntensity: number;
}

/** Exact courtyard and building coordinates in metres (y = up) */
export const LAYOUT = {
  courtyardWidth: 27,
  courtyardLength: 40,
  courtWidth: 21.6,
  courtLength: 19,
  courtCenter: { x: 0, z: -7 },

  blokN: {
    xMin: -26,
    xMax: -13,
    zMin: -22,
    zMax: 22,
    eavesHeight: 3.2,
    ridgeHeight: 5.5,
    verandahWidth: 2.3,
  },

  dewan: {
    xMin: 13,
    xMax: 33,
    zMin: -22,
    zMax: 22,
    eavesHeight: 6.6,
    ridgeHeight: 10.6,
    porchDepth: 2.1,
  },

  walkwayBackZ: -20.6,
  walkwayFrontZ: 20.9,
  pavilion: { x: -11.3, z: -20.8, size: 3.1, eavesHeight: 2.45, ridgeHeight: 3.7 },
  sportsFieldStartZ: -25,
} as const;

export const GAZEBO_X_POSITIONS = [-7.2, 0, 7.2] as const;
export const GAZEBO_Z_POSITIONS = [13, 5, -3, -11] as const;

export const GAZEBO_DIMS = {
  /** Radius to octagon vertices (~4.0 m across flats -> vertex radius 2.16 m) */
  postRadius: 1.98,
  padRadius: 2.38,
  padHeight: 0.055,
  postSize: 0.145,
  eavesHeight: 2.32,
  roofRadius: 2.42,
  apexHeight: 3.52,
  railingHeight: 0.92,
} as const;

/**
 * Generates all 12 gazebos in ONE loop over X and Z positions,
 * numbered G1–G12 from front-to-back (z = 13 → -11), left-to-right (x = -7.2 → 7.2).
 */
export function buildGazeboSpecs(): GazeboSpec[] {
  const list: GazeboSpec[] = [];
  let index = 1;

  for (let zi = 0; zi < GAZEBO_Z_POSITIONS.length; zi++) {
    const z = GAZEBO_Z_POSITIONS[zi];
    for (let xi = 0; xi < GAZEBO_X_POSITIONS.length; xi++) {
      const x = GAZEBO_X_POSITIONS[xi];
      // Side normals for an octagon whose vertices sit at k * 45° + 22.5°:
      // side k spans vertex k to vertex (k+1), outward normal is at (k+1) * 45°:
      // k=0 -> 45°, k=1 -> 90° (+Z front), k=2 -> 135°, k=3 -> 180° (-X left),
      // k=4 -> 225°, k=5 -> 270° (-Z back), k=6 -> 315°, k=7 -> 0° (+X right)
      // Open entrance faces the central courtyard paths (left col faces +X, mid faces +Z, right col faces -X)
      const entranceSideIndex = xi === 0 ? 7 : xi === 2 ? 3 : 1;
      const entranceAngle = ((entranceSideIndex + 1) * Math.PI) / 4;

      list.push({
        id: index,
        label: `Gazebo ${index}`,
        row: zi + 1,
        col: xi + 1,
        x,
        z,
        entranceSideIndex,
        entranceAngle,
      });
      index++;
    }
  }

  return list;
}

export const GAZEBOS: readonly GazeboSpec[] = buildGazeboSpecs();

export const CAMERA_PRESETS: Record<Exclude<CameraPresetId, 'inside'>, CameraTargetState> = {
  top: {
    position: [0, 56, 0.8],
    target: [0, 0, 0],
  },
  bird: {
    position: [-14.5, 19.5, 31],
    target: [0.6, 1.1, -2.5],
  },
  blokN: {
    position: [-11.5, 2.35, 9.2],
    target: [6.5, 1.65, -2.5],
  },
  dewan: {
    position: [12.0, 2.55, 8.8],
    target: [-6.0, 1.55, -2.0],
  },
};

export function getInsideGazeboCamera(gazebo: GazeboSpec): CameraTargetState {
  // Position camera just inside/at the open entrance looking across the table & chairs
  const dirX = Math.cos(gazebo.entranceAngle);
  const dirZ = Math.sin(gazebo.entranceAngle);
  const camDist = 2.05;
  return {
    position: [gazebo.x + dirX * camDist, 1.62, gazebo.z + dirZ * camDist],
    target: [gazebo.x - dirX * 0.45, 0.96, gazebo.z - dirZ * 0.45],
  };
}

export const LIGHTING_PALETTES: Record<LightingMode, LightingPalette> = {
  day: {
    skyTop: 0x3b86d6,
    skyMid: 0x7cb9eb,
    skyHorizon: 0xd8ebfa,
    fogColor: 0xcce2f4,
    fogNear: 58,
    fogFar: 165,
    sunColor: 0xfff5e0,
    sunIntensity: 2.65,
    sunPosition: [-28, 38, 22],
    fillColor: 0x9ec4f0,
    fillIntensity: 0.72,
    hemiSky: 0x8bc2f5,
    hemiGround: 0x5c7246,
    hemiIntensity: 1.0,
    exposure: 1.06,
    envIntensity: 0.65,
  },
  evening: {
    skyTop: 0x243b6b,
    skyMid: 0x8c6882,
    skyHorizon: 0xf4a261,
    fogColor: 0xd89572,
    fogNear: 50,
    fogFar: 150,
    sunColor: 0xffb36c,
    sunIntensity: 2.15,
    sunPosition: [-42, 13.5, 16],
    fillColor: 0x7c93c9,
    fillIntensity: 0.58,
    hemiSky: 0xf0a67a,
    hemiGround: 0x3a3d2e,
    hemiIntensity: 0.68,
    exposure: 0.98,
    envIntensity: 0.45,
  },
};

export const BUILDING_LABEL_ANCHORS = {
  blokN: [-19.5, 7.1, 0] as [number, number, number],
  dewan: [21.5, 11.4, 0] as [number, number, number],
};
