import * as THREE from 'three';
import type { ScenePreset } from '../types/portfolio';

const ASCII_SHADER_VERTEX = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vPositionView;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    vPositionView = mvPosition.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const ASCII_SHADER_FRAGMENT = /* glsl */ `
  uniform float uAccent;
  uniform float uBoost;
  varying vec3 vNormalView;
  varying vec3 vPositionView;

  void main() {
    vec3 normalDir = normalize(vNormalView);
    vec3 viewDir = normalize(-vPositionView);

    vec3 keyLight = normalize(vec3(0.55, 0.72, 0.85));
    vec3 fillLight = normalize(vec3(-0.65, -0.35, 0.45));

    float diffKey = max(dot(normalDir, keyLight), 0.0);
    float diffFill = max(dot(normalDir, fillLight), 0.0) * 0.38;
    float fresnel = pow(1.0 - max(dot(normalDir, viewDir), 0.0), 2.1) * 0.65;

    float lum = clamp(0.16 + diffKey * 0.78 + diffFill + fresnel + uBoost, 0.0, 1.0);
    gl_FragColor = vec4(lum, 0.0, uAccent, 1.0);
  }
`;

function createAsciiMaterial(accent: number, boost = 0, wireframe = false): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: ASCII_SHADER_VERTEX,
    fragmentShader: ASCII_SHADER_FRAGMENT,
    uniforms: {
      uAccent: { value: accent },
      uBoost: { value: boost },
    },
    wireframe,
  });
}

function buildCapitalCore(): THREE.Group {
  const group = new THREE.Group();
  const silverMat = createAsciiMaterial(0.0, 0.04);
  const silverWire = createAsciiMaterial(0.0, 0.14, true);
  const amberMat = createAsciiMaterial(1.0, 0.15);

  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.18, 1), silverMat);
  const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.42, 0), silverWire);

  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.085, 14, 72), amberMat);
  outerRing.rotation.x = Math.PI * 0.36;
  outerRing.rotation.y = Math.PI * 0.14;

  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.06, 12, 64), amberMat);
  innerRing.rotation.x = -Math.PI * 0.28;
  innerRing.rotation.z = Math.PI * 0.24;

  // Orbital telemetry nodes
  const nodeGeo = new THREE.OctahedronGeometry(0.16, 0);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const node = new THREE.Mesh(nodeGeo, i % 2 === 0 ? amberMat : silverMat);
    node.position.set(Math.cos(angle) * 2.15, Math.sin(angle * 2) * 0.45, Math.sin(angle) * 2.15);
    group.add(node);
  }

  group.add(core, cage, outerRing, innerRing);
  return group;
}

export interface AsciiScene {
  group: THREE.Group;
  update?: (time: number, age: number) => void;
}

// Two staggered rings and a hub. The same nodes drive the canvas fallback.
export function networkNodes() {
  const nodes = [new THREE.Vector3()];
  for (let i = 0; i < 14; i++) {
    const angle = i * Math.PI / 7;
    nodes.push(new THREE.Vector3(Math.cos(angle) * 1.6, i % 2 ? 0.9 : -0.9, Math.sin(angle) * 1.6));
  }
  return nodes;
}

function buildAgentLattice(): AsciiScene {
  const group = new THREE.Group();
  const silver = createAsciiMaterial(0, 0.02);
  const amber = createAsciiMaterial(1, 0.24);
  const nodes = networkNodes();
  const nodeGeo = new THREE.IcosahedronGeometry(0.16, 1);
  const pulseGeo = new THREE.SphereGeometry(0.085, 8, 6);
  const pulses: THREE.Mesh[] = [];
  const axis = new THREE.Vector3(0, 1, 0);
  const linkGeo = new THREE.CylinderGeometry(0.024, 0.024, 1, 6);
  const connect = (a: THREE.Vector3, b: THREE.Vector3) => {
    const link = new THREE.Mesh(linkGeo, silver);
    link.position.lerpVectors(a, b, 0.5);
    const direction = b.clone().sub(a);
    link.scale.y = direction.length();
    link.quaternion.setFromUnitVectors(axis, direction.normalize());
    group.add(link);
  };
  nodes.forEach((position, i) => {
    const node = new THREE.Mesh(nodeGeo, i % 3 ? silver : amber);
    node.position.copy(position);
    group.add(node);
    if (!i) {
      node.scale.setScalar(2.1);
      return;
    }
    connect(position, nodes[0]);
    connect(position, nodes[1 + (i % 14)]);
    connect(position, nodes[1 + ((i + 1) % 14)]);
    const pulse = new THREE.Mesh(pulseGeo, amber);
    group.add(pulse);
    pulses.push(pulse);
  });
  return {
    group,
    update(time) {
      pulses.forEach((pulse, i) => {
        const phase = (time * 0.36 + i * 0.382) % 1;
        pulse.position.lerpVectors(nodes[0], nodes[i + 1], i % 2 ? phase : 1 - phase);
      });
    },
  };
}

function buildSkylineSpire(): AsciiScene {
  const group = new THREE.Group();
  const silverMat = createAsciiMaterial(0.0, 0.05);
  const amberMat = createAsciiMaterial(1.0, 0.18);

  const pillars: Array<{ x: number; z: number; w: number; d: number; h: number; goldTop: boolean }> = [
    { x: 0, z: 0, w: 0.72, d: 0.72, h: 3.1, goldTop: true },
    { x: -0.95, z: 0.35, w: 0.62, d: 0.62, h: 2.3, goldTop: true },
    { x: 0.92, z: -0.25, w: 0.58, d: 0.58, h: 2.55, goldTop: true },
    { x: -0.45, z: -0.9, w: 0.52, d: 0.52, h: 1.75, goldTop: false },
    { x: 0.52, z: 0.88, w: 0.54, d: 0.54, h: 1.9, goldTop: false },
    { x: -1.55, z: -0.45, w: 0.44, d: 0.44, h: 1.3, goldTop: false },
    { x: 1.55, z: 0.45, w: 0.44, d: 0.44, h: 1.45, goldTop: false },
  ];

  const towers = pillars.map((p) => {
    const tower = new THREE.Group();
    tower.position.set(p.x, -1.45, p.z);
    group.add(tower);
    const body = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), silverMat);
    body.position.y = p.h / 2;
    tower.add(body);

    if (p.goldTop) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(p.w * 1.06, 0.16, p.d * 1.06), amberMat);
      cap.position.y = p.h + 0.07;
      tower.add(cap);
    }
    return tower;
  });

  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.25, 0.1, 8), amberMat);
  basePlate.position.y = -1.5;
  group.add(basePlate);

  return {
    group,
    update(_time, age) {
      towers.forEach((tower, i) => {
        const rise = THREE.MathUtils.smoothstep(age - i * 0.075, 0, 0.85);
        tower.scale.y = 0.05 + 0.95 * rise;
      });
    },
  };
}

function buildApexBeacon(): THREE.Group {
  const group = new THREE.Group();
  const silver = createAsciiMaterial(0);
  const gold = createAsciiMaterial(1, 0.18);
  // Flat triangular facets, a broad crown, and an amber girdle.
  const profile = [
    new THREE.Vector2(0, -1.85),
    new THREE.Vector2(1.58, 0.38),
    new THREE.Vector2(1.58, 0.46),
    new THREE.Vector2(0.83, 1.22),
    new THREE.Vector2(0, 1.22),
  ];
  const cut = new THREE.LatheGeometry(profile, 8);
  const facets = cut.toNonIndexed();
  cut.dispose();
  facets.computeVertexNormals();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.61, 1.61, 0.1, 8, 1, true), gold);
  rim.position.y = 0.42;
  group.add(new THREE.Mesh(facets, silver), rim);
  return group;
}

export function createPresetSceneGroups(): Record<ScenePreset, AsciiScene> {
  return {
    'capital-core': { group: buildCapitalCore() },
    'agent-lattice': buildAgentLattice(),
    'skyline-spire': buildSkylineSpire(),
    'apex-beacon': { group: buildApexBeacon() },
  };
}
