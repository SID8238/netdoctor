import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  CubeTransparentIcon,
  EyeIcon,
  ArrowPathIcon,
  BoltIcon,
  SparklesIcon,
  ShieldCheckIcon,
  InformationCircleIcon,
  ArrowsPointingOutIcon,
  ArrowsPointingInIcon,
  CheckCircleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';

// Department zone coordinate anchors in 3D space
const ZONE_ANCHORS = {
  core: { x: 0, y: 6, z: 0, label: 'Data Center Core Spine', color: '#06b6d4' },
  cardiology: { x: -38, y: 10, z: -25, label: 'Cardiology & ICU Wing', color: '#10b981' },
  icu: { x: -38, y: 10, z: -25, label: 'Cardiology & ICU Wing', color: '#10b981' },
  radiology: { x: 38, y: 8, z: -25, label: 'Radiology & PACS Pavilion', color: '#8b5cf6' },
  laboratory: { x: 38, y: 8, z: -25, label: 'Laboratory & Diagnostics', color: '#8b5cf6' },
  emergency: { x: -36, y: -4, z: 30, label: 'Emergency & Trauma Bay', color: '#f59e0b' },
  er: { x: -36, y: -4, z: 30, label: 'Emergency & Trauma Bay', color: '#f59e0b' },
  pharmacy: { x: 36, y: -4, z: 30, label: 'Pharmacy & Surgical Suites', color: '#ec4899' },
  general: { x: 0, y: 12, z: 40, label: 'Administration & Staff Campus', color: '#3b82f6' },
  outpatient: { x: 0, y: 12, z: 40, label: 'Administration & Staff Campus', color: '#3b82f6' },
};

function getDepartmentAnchor(dept, type) {
  const d = (dept || '').toLowerCase();
  const t = (type || '').toLowerCase();

  // Core Data Center & Spine
  if (t === 'router' || t === 'firewall' || d.includes('server') || d.includes('core') || d.includes('spine')) {
    return ZONE_ANCHORS.core;
  }
  // ICU & Cardiology & Critical Monitors
  if (d.includes('icu') || d.includes('cardio') || t === 'medical_device') {
    return ZONE_ANCHORS.cardiology;
  }
  // Emergency & Trauma Bay
  if (d.includes('emerg') || d.includes('er') || d.includes('trauma')) {
    return ZONE_ANCHORS.emergency;
  }
  // Laboratory, Diagnostics & Radiology PACS
  if (d.includes('lab') || d.includes('radio') || d.includes('pacs') || d.includes('diag')) {
    return ZONE_ANCHORS.laboratory;
  }
  // Pharmacy & Dispensing
  if (d.includes('pharm') || d.includes('surg') || d.includes('dispens')) {
    return ZONE_ANCHORS.pharmacy;
  }
  // Administration, Workstations & General Staff Wi-Fi
  return ZONE_ANCHORS.general;
}

export default function HospitalNetwork3D({
  nodes = [],
  links = [],
  onNodeSelect,
  className = '',
}) {
  const containerRef = useRef(null);
  const [selectedNode, setSelectedNode] = useState(null);
  const [hoveredNode, setHoveredNode] = useState(null);
  const [autoRotate, setAutoRotate] = useState(true);
  const [activeZone, setActiveZone] = useState('all');
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [simulatedSeveredLink, setSimulatedSeveredLink] = useState(null);

  // References to Three.js objects
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const rendererRef = useRef(null);
  const controlsRef = useRef(null);
  const nodesMapRef = useRef(new Map());
  const linkObjectsRef = useRef([]);
  const packetsRef = useRef([]);
  const animationFrameRef = useRef(null);
  const targetCameraPosRef = useRef(null);

  // Derive stable 3D coordinates for all nodes (supports 2D canvas coordinates from NetworkBuilder)
  const nodePositions = useMemo(() => {
    const map = new Map();
    const zoneCounts = {};

    nodes.forEach((node, index) => {
      const anchor = getDepartmentAnchor(node.department, node.type);
      const zoneKey = anchor.label;
      const count = zoneCounts[zoneKey] || 0;
      zoneCounts[zoneKey] = count + 1;

      let x, y, z;

      // If node has 2D canvas coordinates from NetworkBuilder, blend them with department depth!
      if (
        node.position &&
        typeof node.position.x === 'number' &&
        typeof node.position.y === 'number' &&
        (node.position.x !== 0 || node.position.y !== 0)
      ) {
        // Map 2D canvas (x: 100..950, y: 100..1000) to 3D space (x: -50..50, z: -45..45)
        const canvasX = (node.position.x - 500) * 0.11;
        const canvasZ = (node.position.y - 450) * 0.10;

        // Height layer based on device tier
        const tierY =
          node.type === 'firewall'
            ? 14
            : node.type === 'router'
            ? 10
            : node.type === 'switch'
            ? 2
            : node.type === 'server'
            ? -4
            : node.type === 'medical_device'
            ? -2
            : -6;

        // Blend 65% canvas layout with 35% department cluster anchor
        x = canvasX * 0.65 + anchor.x * 0.35;
        z = canvasZ * 0.65 + anchor.z * 0.35;
        y = tierY + anchor.y * 0.3;
      } else {
        // Fallback radial dispersion around anchor
        const radius = anchor === ZONE_ANCHORS.core ? (count === 0 ? 0 : 8 + count * 4.5) : 7 + count * 5;
        const angle = count * 1.4 + index * 0.3;
        x = anchor.x + Math.cos(angle) * radius;
        y = anchor.y + Math.sin(angle * 2) * 2;
        z = anchor.z + Math.sin(angle) * radius;
      }

      const vec = new THREE.Vector3(x, y, z);
      map.set(node.id, vec);
      if (node._id) map.set(node._id, vec);
      // Map without hyphens as fallback
      if (typeof node.id === 'string') {
        map.set(node.id.toLowerCase().trim(), vec);
      }
    });

    return map;
  }, [nodes]);

  // Helper to reliably find node 3D vector for any source/target format
  const getNodePos = useCallback(
    (nodeOrId) => {
      if (!nodeOrId) return null;
      const rawId = typeof nodeOrId === 'object' ? nodeOrId.id || nodeOrId._id || nodeOrId.key : nodeOrId;
      if (!rawId) return null;

      // Exact match
      if (nodePositions.has(rawId)) return nodePositions.get(rawId);

      // Normalized match
      const norm = String(rawId).toLowerCase().trim();
      if (nodePositions.has(norm)) return nodePositions.get(norm);

      // Find in nodes array
      const matchedNode = nodes.find(
        (n) =>
          n.id === rawId ||
          n._id === rawId ||
          String(n.id).toLowerCase() === norm ||
          String(n.label || '').toLowerCase() === norm
      );
      if (matchedNode && nodePositions.has(matchedNode.id)) {
        return nodePositions.get(matchedNode.id);
      }

      // Safe fallback center position
      return new THREE.Vector3(0, 0, 0);
    },
    [nodePositions, nodes]
  );

  // Initialize Three.js scene
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 550;

    // 1. Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060913); // Deep cinematic midnight slate
    scene.fog = new THREE.FogExp2(0x060913, 0.0018); // Gentle fog to prevent line clipping
    sceneRef.current = scene;

    // 2. Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 1, 1000);
    camera.position.set(0, 75, 125);
    cameraRef.current = camera;

    // 3. Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // 4. Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxDistance = 250;
    controls.minDistance = 20;
    controls.maxPolarAngle = Math.PI / 2 + 0.05; // Prevent camera going underneath ground
    controlsRef.current = controls;

    // 5. Ambient & Point Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0x06b6d4, 1.4);
    dirLight.position.set(30, 80, 50);
    scene.add(dirLight);

    const purpleLight = new THREE.PointLight(0x8b5cf6, 2.5, 250);
    purpleLight.position.set(-50, 40, -40);
    scene.add(purpleLight);

    const cyanLight = new THREE.PointLight(0x06b6d4, 2.5, 250);
    cyanLight.position.set(50, 40, 40);
    scene.add(cyanLight);

    // 6. Holographic Campus Ground Grid
    const gridHelper = new THREE.GridHelper(180, 45, 0x1e293b, 0x0f172a);
    gridHelper.position.y = -18;
    scene.add(gridHelper);

    // Hospital Wing Floor Rings
    const uniqueZones = [
      ZONE_ANCHORS.core,
      ZONE_ANCHORS.cardiology,
      ZONE_ANCHORS.radiology,
      ZONE_ANCHORS.emergency,
      ZONE_ANCHORS.pharmacy,
      ZONE_ANCHORS.general,
    ];

    uniqueZones.forEach((zone) => {
      const ringGeo = new THREE.RingGeometry(14, 14.8, 32);
      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(zone.color),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.25,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.position.set(zone.x, -17.8, zone.z);
      scene.add(ringMesh);
    });

    // Handle Window Resize
    const handleResize = () => {
      if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
    };
  }, []);

  // Build & Update 3D Nodes & Volumetric Fiber Links when data changes
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;

    // Clear old nodes, links, and packets
    nodesMapRef.current.forEach((mesh) => scene.remove(mesh));
    nodesMapRef.current.clear();

    linkObjectsRef.current.forEach((obj) => scene.remove(obj));
    linkObjectsRef.current = [];

    packetsRef.current.forEach((p) => scene.remove(p.mesh));
    packetsRef.current = [];

    // 1. Create 3D Nodes
    nodes.forEach((node) => {
      const pos = getNodePos(node.id) || new THREE.Vector3(0, 0, 0);
      const isFailed = node.status === 'failed' || node.status === 'critical';
      const isWarning = node.status === 'warning' || node.status === 'degraded';
      const nodeColor = isFailed
        ? 0xf43f5e
        : isWarning
        ? 0xf59e0b
        : node.type === 'server'
        ? 0x8b5cf6
        : node.type === 'router'
        ? 0x06b6d4
        : node.type === 'switch'
        ? 0x14b8a6
        : node.type === 'firewall'
        ? 0xf59e0b
        : node.type === 'medical_device'
        ? 0xf43f5e
        : 0x38bdf8;

      const group = new THREE.Group();
      group.position.copy(pos);
      group.userData = { node };

      // Core Shape based on type
      let geometry;
      if (node.type === 'router') {
        geometry = new THREE.SphereGeometry(2.4, 24, 24);
        // Spinning orbital ring
        const orbitGeo = new THREE.TorusGeometry(3.8, 0.18, 12, 32);
        const orbitMat = new THREE.MeshBasicMaterial({ color: nodeColor, transparent: true, opacity: 0.75 });
        const ring = new THREE.Mesh(orbitGeo, orbitMat);
        ring.name = 'orbitalRing';
        ring.rotation.x = Math.PI / 3;
        group.add(ring);
      } else if (node.type === 'server') {
        geometry = new THREE.CylinderGeometry(2.2, 2.2, 5, 16);
      } else if (node.type === 'switch') {
        geometry = new THREE.BoxGeometry(3.6, 2.0, 3.6);
      } else if (node.type === 'firewall') {
        geometry = new THREE.ConeGeometry(2.6, 4.5, 4);
        geometry.rotateY(Math.PI / 4);
      } else if (node.type === 'medical_device') {
        geometry = new THREE.OctahedronGeometry(2.6, 0);
        // Heartbeat beacon ring
        const beaconGeo = new THREE.RingGeometry(3.6, 4.2, 24);
        const beaconMat = new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.5,
        });
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        beacon.rotation.x = Math.PI / 2;
        beacon.name = 'beaconRing';
        group.add(beacon);
      } else {
        geometry = new THREE.BoxGeometry(3.0, 3.0, 3.0);
      }

      const material = new THREE.MeshStandardMaterial({
        color: nodeColor,
        roughness: 0.2,
        metalness: 0.8,
        emissive: nodeColor,
        emissiveIntensity: isFailed ? 0.95 : 0.45,
      });

      const coreMesh = new THREE.Mesh(geometry, material);
      coreMesh.castShadow = true;
      group.add(coreMesh);

      // Glow Halo
      const haloGeo = new THREE.SphereGeometry(3.8, 16, 16);
      const haloMat = new THREE.MeshBasicMaterial({
        color: nodeColor,
        transparent: true,
        opacity: isFailed ? 0.35 : 0.18,
        wireframe: true,
      });
      const haloMesh = new THREE.Mesh(haloGeo, haloMat);
      haloMesh.name = 'halo';
      group.add(haloMesh);

      scene.add(group);
      nodesMapRef.current.set(node.id, group);
    });

    // 2. Create 3D Volumetric Fiber Optic Tubes & Traveling Packets
    const packets = [];
    links.forEach((link, idx) => {
      const sourceId = typeof link.source === 'object' ? link.source?.id : link.source;
      const targetId = typeof link.target === 'object' ? link.target?.id : link.target;
      const startPos = getNodePos(sourceId);
      const endPos = getNodePos(targetId);

      if (!startPos || !endPos) {
        return;
      }

      const isSevered = simulatedSeveredLink === link.id || link.status === 'failed';
      const linkColor = isSevered
        ? 0xf43f5e
        : link.latency > 5
        ? 0xf59e0b
        : link.status === 'degraded'
        ? 0xf59e0b
        : 0x06b6d4;

      // Organic staggered 3D curve height so overlapping lines don't collide
      const mid = new THREE.Vector3().addVectors(startPos, endPos).multiplyScalar(0.5);
      const dist = startPos.distanceTo(endPos);
      mid.y += Math.min(24, 6 + dist * 0.22 + (idx % 4) * 2.5);
      mid.x += (idx % 2 === 0 ? 1 : -1) * 1.5;

      const curve = new THREE.QuadraticBezierCurve3(startPos, mid, endPos);

      // REAL VOLUMETRIC TUBE GEOMETRY (Fixed 1-pixel WebGL line limitation)
      const tubeRadius = isSevered ? 0.25 : 0.42;
      const tubeGeo = new THREE.TubeGeometry(curve, 28, tubeRadius, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: linkColor,
        emissive: linkColor,
        emissiveIntensity: isSevered ? 0.25 : 0.75,
        roughness: 0.3,
        metalness: 0.5,
        transparent: true,
        opacity: isSevered ? 0.35 : 0.85,
      });

      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.userData = { link, curve, isSevered };
      scene.add(tubeMesh);
      linkObjectsRef.current.push(tubeMesh);

      // Add 3 glowing packet particles per active link with staggered progression
      if (!isSevered) {
        for (let pIdx = 0; pIdx < 3; pIdx++) {
          const packetGeo = new THREE.SphereGeometry(0.9, 12, 12);
          const packetMat = new THREE.MeshBasicMaterial({
            color: link.latency > 5 ? 0xf59e0b : 0x38bdf8,
          });
          const packetMesh = new THREE.Mesh(packetGeo, packetMat);
          scene.add(packetMesh);

          packets.push({
            mesh: packetMesh,
            curve,
            progress: (pIdx * 0.33 + idx * 0.08) % 1,
            speed: 0.004 + (link.bandwidth ? link.bandwidth / 400000 : 0.0025),
          });
        }
      }
    });

    packetsRef.current = packets;
  }, [nodes, links, nodePositions, getNodePos, simulatedSeveredLink]);

  // Raycasting for interactive hover and click
  useEffect(() => {
    const container = containerRef.current;
    const camera = cameraRef.current;
    if (!container || !camera) return;

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const handleMouseMove = (e) => {
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const meshes = [];
      nodesMapRef.current.forEach((grp) => meshes.push(...grp.children));

      const intersects = raycaster.intersectObjects(meshes, false);
      if (intersects.length > 0) {
        const parent = intersects[0].object.parent;
        if (parent && parent.userData?.node) {
          setHoveredNode(parent.userData.node);
          container.style.cursor = 'pointer';
          return;
        }
      }
      setHoveredNode(null);
      container.style.cursor = 'grab';
    };

    const handleClick = (e) => {
      const rect = container.getBoundingClientRect();
      mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(mouse, camera);
      const meshes = [];
      nodesMapRef.current.forEach((grp) => meshes.push(...grp.children));

      const intersects = raycaster.intersectObjects(meshes, false);
      if (intersects.length > 0) {
        const parent = intersects[0].object.parent;
        if (parent && parent.userData?.node) {
          const clicked = parent.userData.node;
          setSelectedNode(clicked);
          if (onNodeSelect) onNodeSelect(clicked);

          // Animate camera smoothly towards clicked node
          const pos = getNodePos(clicked.id);
          if (pos && controlsRef.current) {
            controlsRef.current.target.set(pos.x, pos.y, pos.z);
            targetCameraPosRef.current = new THREE.Vector3(pos.x, pos.y + 15, pos.z + 30);
          }
        }
      }
    };

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('click', handleClick);

    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('click', handleClick);
    };
  }, [nodePositions, getNodePos, onNodeSelect]);

  // Main Animation Render Loop
  useEffect(() => {
    let clock = new THREE.Clock();

    const animate = () => {
      animationFrameRef.current = requestAnimationFrame(animate);
      const elapsedTime = clock.getElapsedTime();

      // Controls update
      if (controlsRef.current) {
        if (autoRotate && !selectedNode) {
          controlsRef.current.autoRotate = true;
          controlsRef.current.autoRotateSpeed = 0.7;
        } else {
          controlsRef.current.autoRotate = false;
        }
        controlsRef.current.update();
      }

      // Smooth camera interpolation if targeting a node
      if (targetCameraPosRef.current && cameraRef.current) {
        cameraRef.current.position.lerp(targetCameraPosRef.current, 0.05);
        if (cameraRef.current.position.distanceTo(targetCameraPosRef.current) < 0.5) {
          targetCameraPosRef.current = null;
        }
      }

      // Animate node internal objects (orbital rings, heartbeat pulses)
      nodesMapRef.current.forEach((group) => {
        const ring = group.getObjectByName('orbitalRing');
        if (ring) {
          ring.rotation.z += 0.02;
          ring.rotation.y += 0.01;
        }
        const beacon = group.getObjectByName('beaconRing');
        if (beacon) {
          const scale = 1 + Math.sin(elapsedTime * 4) * 0.25;
          beacon.scale.set(scale, scale, scale);
        }
        const halo = group.getObjectByName('halo');
        if (halo) {
          halo.rotation.y += 0.005;
        }
      });

      // Advance packet particles along link curves
      packetsRef.current.forEach((p) => {
        p.progress = (p.progress + p.speed) % 1;
        const pt = p.curve.getPointAt(p.progress);
        if (pt) p.mesh.position.copy(pt);
      });

      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };

    animate();

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [autoRotate, selectedNode]);

  // Zone Navigation Camera Presets
  const focusZone = useCallback((zoneKey) => {
    setActiveZone(zoneKey);
    setSelectedNode(null);
    if (!controlsRef.current || !cameraRef.current) return;

    if (zoneKey === 'all') {
      controlsRef.current.target.set(0, 0, 0);
      targetCameraPosRef.current = new THREE.Vector3(0, 75, 125);
      return;
    }

    const anchor = ZONE_ANCHORS[zoneKey];
    if (anchor) {
      controlsRef.current.target.set(anchor.x, anchor.y, anchor.z);
      targetCameraPosRef.current = new THREE.Vector3(anchor.x, anchor.y + 22, anchor.z + 40);
    }
  }, []);

  // Quick 3D Fault Simulation (Cut / Restore Link)
  const toggleLinkCutSimulation = () => {
    if (simulatedSeveredLink) {
      setSimulatedSeveredLink(null);
    } else if (links.length > 0) {
      // Pick a core spine link with redundant failover path if available
      const coreLink =
        links.find((l) => l.id.includes('core1-core2') || l.id.includes('core') || l.id.includes('spine')) ||
        links[0];
      setSimulatedSeveredLink(coreLink?.id || 'link-1');
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-slate-950 border border-slate-800 shadow-2xl transition-all duration-300 ${
        isFullScreen ? 'fixed inset-4 z-50 rounded-2xl border-cyan-500/50 shadow-glow' : 'w-full h-[580px]'
      } ${className}`}
    >
      {/* 3D WebGL Canvas Container */}
      <div ref={containerRef} className="w-full h-full select-none cursor-grab active:cursor-grabbing" />

      {/* Top HUD Floating Banner */}
      <div className="absolute top-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3 pointer-events-none z-10">
        <div className="flex items-center gap-2.5 bg-slate-900/85 backdrop-blur-xl border border-slate-700/80 px-4 py-2 rounded-xl shadow-lg pointer-events-auto">
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400 border border-cyan-500/40">
            <CubeTransparentIcon className="h-5 w-5 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white tracking-wide">3D Hospital Digital Twin</span>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                THREE.JS WEBGL
              </span>
            </div>
            <span className="text-[11px] text-slate-400 block font-normal">
              {nodes.length} Nodes · {links.length} Volumetric Fiber Conduits · Live Traffic Packets
            </span>
          </div>
        </div>

        {/* Action Controls Toolbar */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {/* Simulate Link Failure Drill in 3D */}
          <button
            onClick={toggleLinkCutSimulation}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md cursor-pointer ${
              simulatedSeveredLink
                ? 'bg-rose-500 text-white animate-pulse border border-rose-400'
                : 'bg-slate-900/85 hover:bg-slate-800 text-slate-200 border border-slate-700'
            }`}
            title="Simulate a fiber trunk cut to observe autonomous OSPF rerouting"
          >
            <BoltIcon className={`h-4 w-4 ${simulatedSeveredLink ? 'text-white' : 'text-amber-400'}`} />
            <span>{simulatedSeveredLink ? 'Trunk Severed (Click to Heal)' : 'Simulate Trunk Cut'}</span>
          </button>

          {/* Auto Rotate Toggle */}
          <button
            onClick={() => setAutoRotate(!autoRotate)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all shadow-md border ${
              autoRotate
                ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
                : 'bg-slate-900/85 border-slate-700 text-slate-400'
            }`}
            title="Toggle autonomous cinematic camera rotation"
          >
            <ArrowPathIcon className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
            <span>Orbit</span>
          </button>

          {/* Fullscreen Expand Button */}
          <button
            onClick={() => setIsFullScreen(!isFullScreen)}
            className="p-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 shadow-md transition-all"
            title={isFullScreen ? 'Exit Fullscreen' : 'Expand 3D Canvas'}
          >
            {isFullScreen ? (
              <ArrowsPointingInIcon className="h-4 w-4" />
            ) : (
              <ArrowsPointingOutIcon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Bottom Floating Hospital Wing Selector */}
      <div className="absolute bottom-4 left-4 right-4 flex flex-wrap items-center justify-between gap-3 pointer-events-none z-10">
        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-900/90 backdrop-blur-xl border border-slate-700 shadow-xl pointer-events-auto">
          <button
            onClick={() => focusZone('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeZone === 'all'
                ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🌐 Campus
          </button>
          <button
            onClick={() => focusZone('core')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeZone === 'core'
                ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/40 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🏢 Spine Vault
          </button>
          <button
            onClick={() => focusZone('cardiology')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeZone === 'cardiology'
                ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/40 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            💓 ICU & Cardiac
          </button>
          <button
            onClick={() => focusZone('emergency')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeZone === 'emergency'
                ? 'bg-amber-500/25 text-amber-300 border border-amber-500/40 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🚨 Emergency ER
          </button>
          <button
            onClick={() => focusZone('laboratory')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeZone === 'laboratory'
                ? 'bg-purple-500/25 text-purple-300 border border-purple-500/40 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            🔬 Labs & Diagnostics
          </button>
          <button
            onClick={() => focusZone('pharmacy')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeZone === 'pharmacy'
                ? 'bg-pink-500/25 text-pink-300 border border-pink-500/40 font-bold'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            💊 Pharmacy & Dispensing
          </button>
        </div>

        {/* Interactive Selected/Hovered Node Inspector HUD Card */}
        {(selectedNode || hoveredNode) && (
          <div className="bg-slate-900/95 backdrop-blur-2xl border border-cyan-500/40 p-3.5 rounded-xl shadow-2xl pointer-events-auto min-w-[280px] max-w-sm">
            {(() => {
              const node = selectedNode || hoveredNode;
              const isSel = !!selectedNode;
              return (
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-700/80">
                    <div className="flex items-center gap-2">
                      <div
                        className={`h-2.5 w-2.5 rounded-full ${
                          node.status === 'failed'
                            ? 'bg-rose-500 animate-ping'
                            : node.status === 'warning'
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                        }`}
                      />
                      <span className="text-xs font-bold text-white truncate max-w-[170px]">
                        {node.label || node.name || node.id}
                      </span>
                    </div>
                    {isSel && (
                      <button
                        onClick={() => setSelectedNode(null)}
                        className="text-[10px] text-slate-400 hover:text-white"
                      >
                        ✕ Close
                      </button>
                    )}
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400 block text-[10px]">Department</span>
                      <span className="text-slate-200 font-medium truncate block">
                        {node.department || 'Hospital Core'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">IP / Subnet</span>
                      <span className="text-cyan-400 font-mono font-semibold block">
                        {node.ip || '10.0.1.24'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Device Type</span>
                      <span className="text-slate-300 uppercase font-mono text-[10px] block">
                        {node.type || 'Switch'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">Telemetry Status</span>
                      <span
                        className={`font-semibold capitalize text-[10px] ${
                          node.status === 'failed' ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {node.status || 'Active'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>

      {/* Severed Link Warning Toast */}
      {simulatedSeveredLink && (
        <div className="absolute top-16 left-1/2 transform -translate-x-1/2 bg-rose-600/95 backdrop-blur-xl text-white px-4 py-2.5 rounded-2xl text-xs font-semibold shadow-2xl border border-rose-400/80 flex flex-wrap items-center justify-between gap-3 z-30 animate-bounce max-w-xl">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white" />
            </span>
            <span className="font-mono text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-black/30 border border-white/20">
              Simulation Drill
            </span>
            <span className="leading-tight">
              Fiber Trunk Cut ({simulatedSeveredLink}): Autonomous OSPF failover active on redundant spine!
            </span>
          </div>
          <button
            onClick={() => setSimulatedSeveredLink(null)}
            className="px-2.5 py-1 rounded-xl bg-white/20 hover:bg-white/35 text-white text-[11px] font-bold border border-white/40 shadow-sm transition-all cursor-pointer whitespace-nowrap ml-auto"
          >
            ✕ Heal Trunk
          </button>
        </div>
      )}
    </div>
  );
}
