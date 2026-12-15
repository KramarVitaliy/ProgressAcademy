import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RotateCw, Crosshair, Lightbulb } from 'lucide-react';
import CarIllustration from './CarIllustration';
import { PAINT_OPTIONS, WHEEL_OPTIONS, NEON_OPTIONS } from './carsData';

// Профілі 8 моделей авто для 3D-екструзії (X: від задньої частини -L/2 до переду +L/2, Y: висота над землею)
const CAR_3D_SPECS = {
  // Культовий японський 4-дверний спорт-седан 90-х (Самурай MK-II)
  'samurai-mk2': {
    width: 1.72,
    lowerProfile: [
      [-2.22, 0.34], [-2.26, 0.56], [-2.14, 0.80], [-1.36, 0.84],
      [-0.86, 0.88], [0.96, 0.88], [2.10, 0.78], [2.26, 0.64],
      [2.28, 0.36], [2.16, 0.28], [-2.12, 0.28],
    ],
    cabinProfile: [
      [-1.34, 0.82], [-0.88, 1.32], [0.46, 1.32], [1.06, 0.84],
    ],
    cabinWidthRatio: 0.82,
    wheelPositions: { frontX: 1.36, rearX: -1.34, r: 0.36, w: 0.28, y: 0.36 },
    spoilerPos: { x: -2.06, y: 0.82 },
    headlightPos: { x: 2.25, y: 0.66, z: 0.58, w: 0.44, h: 0.14 },
    taillightStyle: 'bar',
    taillightPos: { x: -2.25, y: 0.68 },
    mirrorX: 0.68,
    exhaust: 'twin',
    sideSkirts: true,
    hoodStripeRange: [1.08, 2.08, 0.86],
    roofStripeRange: [-0.82, 0.42, 1.35],
    trunkStripeRange: [-2.08, -1.38, 0.85],
    decalY: 0.58,
  },
  // Міський компактний хетчбек
  'city-spark': {
    width: 1.62,
    lowerProfile: [
      [-1.68, 0.32], [-1.72, 0.60], [-1.62, 0.84], [0.85, 0.88],
      [1.62, 0.76], [1.74, 0.58], [1.74, 0.34], [1.62, 0.28], [-1.58, 0.28],
    ],
    cabinProfile: [
      [-1.56, 0.82], [-1.32, 1.38], [0.24, 1.40], [0.88, 0.86],
    ],
    cabinWidthRatio: 0.84,
    wheelPositions: { frontX: 1.08, rearX: -1.06, r: 0.34, w: 0.25, y: 0.34 },
    spoilerPos: { x: -1.42, y: 1.38 },
    headlightPos: { x: 1.72, y: 0.64, z: 0.54, w: 0.34, h: 0.16 },
    taillightStyle: 'dual',
    taillightPos: { x: -1.72, y: 0.68 },
    mirrorX: 0.54,
    exhaust: 'single',
    hoodStripeRange: [0.92, 1.56, 0.84],
    roofStripeRange: [-1.24, 0.20, 1.42],
    trunkStripeRange: null,
    decalY: 0.58,
  },
  // Ралійний седан із повітрозабірником
  'rally-subi': {
    width: 1.74,
    lowerProfile: [
      [-2.12, 0.34], [-2.16, 0.62], [-2.04, 0.84], [-1.32, 0.86],
      [0.95, 0.88], [2.02, 0.80], [2.16, 0.64], [2.16, 0.36],
      [2.04, 0.30], [-2.02, 0.30],
    ],
    cabinProfile: [
      [-1.30, 0.84], [-0.84, 1.36], [0.40, 1.36], [1.00, 0.86],
    ],
    cabinWidthRatio: 0.83,
    wheelPositions: { frontX: 1.30, rearX: -1.28, r: 0.37, w: 0.29, y: 0.37 },
    spoilerPos: { x: -1.96, y: 0.86 },
    headlightPos: { x: 2.15, y: 0.68, z: 0.58, w: 0.38, h: 0.15 },
    taillightStyle: 'dual',
    taillightPos: { x: -2.16, y: 0.70 },
    mirrorX: 0.62,
    hoodScoop: { x: 1.42, y: 0.88, w: 0.56, h: 0.12, l: 0.44 },
    rallyFogs: true,
    exhaust: 'single',
    hoodStripeRange: [1.04, 1.98, 0.86],
    roofStripeRange: [-0.78, 0.36, 1.39],
    trunkStripeRange: [-1.98, -1.34, 0.88],
    decalY: 0.60,
  },
  // Спорткупе з 4 круглими ліхтарями
  'horizon-gt': {
    width: 1.80,
    lowerProfile: [
      [-2.18, 0.32], [-2.22, 0.58], [-2.10, 0.84], [-1.26, 0.86],
      [0.98, 0.86], [2.12, 0.76], [2.26, 0.60], [2.26, 0.32],
      [2.16, 0.26], [-2.08, 0.26],
    ],
    cabinProfile: [
      [-1.24, 0.84], [-0.74, 1.30], [0.42, 1.30], [1.04, 0.84],
    ],
    cabinWidthRatio: 0.80,
    wheelPositions: { frontX: 1.36, rearX: -1.32, r: 0.37, w: 0.31, y: 0.37 },
    spoilerPos: { x: -2.02, y: 0.85 },
    headlightPos: { x: 2.24, y: 0.64, z: 0.62, w: 0.44, h: 0.13 },
    taillightStyle: 'quad-round',
    taillightPos: { x: -2.23, y: 0.68 },
    mirrorX: 0.64,
    exhaust: 'twin',
    sideSkirts: true,
    hoodStripeRange: [1.08, 2.08, 0.84],
    roofStripeRange: [-0.70, 0.38, 1.33],
    trunkStripeRange: [-2.04, -1.30, 0.87],
    decalY: 0.56,
  },
  // Класичний фастбек масл-кар
  'thunder-v8': {
    width: 1.84,
    lowerProfile: [
      [-2.26, 0.34], [-2.30, 0.64], [-2.16, 0.86], [-1.30, 0.90],
      [0.92, 0.90], [2.18, 0.86], [2.30, 0.68], [2.28, 0.34],
      [2.16, 0.28], [-2.16, 0.28],
    ],
    cabinProfile: [
      [-1.56, 0.88], [-0.76, 1.34], [0.34, 1.34], [0.96, 0.88],
    ],
    cabinWidthRatio: 0.80,
    wheelPositions: { frontX: 1.38, rearX: -1.34, r: 0.38, w: 0.32, y: 0.38 },
    spoilerPos: { x: -2.10, y: 0.87 },
    headlightPos: { x: 2.29, y: 0.70, z: 0.62, w: 0.38, h: 0.16 },
    taillightStyle: 'bar',
    taillightPos: { x: -2.30, y: 0.72 },
    mirrorX: 0.56,
    hoodScoop: { x: 1.46, y: 0.94, w: 0.62, h: 0.16, l: 0.78, chrome: true },
    exhaust: 'dual-sides',
    hoodStripeRange: [1.00, 2.14, 0.91],
    roofStripeRange: [-0.72, 0.30, 1.37],
    trunkStripeRange: [-2.10, -1.60, 0.89],
    decalY: 0.60,
  },
  // Квадратний позашляховик 4×4
  'titan-4x4': {
    width: 1.86,
    lowerProfile: [
      [-1.96, 0.46], [-1.98, 0.96], [1.96, 0.98], [2.04, 0.88],
      [2.04, 0.48], [1.92, 0.42], [-1.86, 0.42],
    ],
    cabinProfile: [
      [-1.92, 0.94], [-1.88, 1.72], [0.62, 1.72], [0.96, 0.96],
    ],
    cabinWidthRatio: 0.90,
    wheelPositions: { frontX: 1.32, rearX: -1.24, r: 0.45, w: 0.34, y: 0.45 },
    spoilerPos: { x: -1.80, y: 1.73 },
    headlightPos: { x: 2.04, y: 0.82, z: 0.66, w: 0.30, h: 0.24 },
    taillightStyle: 'dual',
    taillightPos: { x: -1.99, y: 0.80 },
    mirrorX: 0.78,
    spareTire: true,
    roofRails: true,
    exhaust: 'single',
    hoodStripeRange: [1.02, 1.94, 1.00],
    roofStripeRange: [-1.78, 0.54, 1.75],
    trunkStripeRange: null,
    decalY: 0.70,
  },
  // Футуристичний електропікап
  'cyber-wedge': {
    width: 1.90,
    lowerProfile: [
      [-2.32, 0.42], [-2.32, 1.04], [-0.15, 1.62], [2.26, 0.92],
      [2.32, 0.74], [2.28, 0.42], [2.16, 0.36], [-2.20, 0.36],
    ],
    cabinProfile: null, // Кузов суцільний клин!
    cyberGlass: true,
    wheelPositions: { frontX: 1.44, rearX: -1.36, r: 0.42, w: 0.34, y: 0.42 },
    spoilerPos: { x: -2.20, y: 1.06 },
    headlightStyle: 'led-bar',
    headlightPos: { x: 2.28, y: 0.86, z: 0, w: 1.72, h: 0.09 },
    taillightStyle: 'led-bar',
    taillightPos: { x: -2.33, y: 1.00 },
    mirrorX: 0.76,
    exhaust: 'none',
    hoodStripeRange: null,
    roofStripeRange: null,
    trunkStripeRange: null,
    decalY: 0.74,
  },
  // Низький космічний гіперкар
  'hyper-nova': {
    width: 1.92,
    lowerProfile: [
      [-2.24, 0.28], [-2.26, 0.56], [-2.06, 0.82], [-1.10, 0.86],
      [1.06, 0.82], [2.18, 0.64], [2.32, 0.46], [2.30, 0.28],
      [2.16, 0.22], [-2.12, 0.22],
    ],
    cabinProfile: [
      [-1.16, 0.82], [-0.46, 1.18], [0.54, 1.16], [1.26, 0.78],
    ],
    cabinWidthRatio: 0.74,
    wheelPositions: { frontX: 1.40, rearX: -1.36, r: 0.36, w: 0.34, y: 0.36 },
    spoilerPos: { x: -2.06, y: 0.83 },
    headlightPos: { x: 2.24, y: 0.54, z: 0.66, w: 0.46, h: 0.11 },
    taillightStyle: 'led-bar',
    taillightPos: { x: -2.26, y: 0.66 },
    mirrorX: 0.76,
    sideIntakes: true,
    exhaust: 'twin',
    sideSkirts: true,
    hoodStripeRange: [1.28, 2.12, 0.76],
    roofStripeRange: [-0.42, 0.48, 1.20],
    trunkStripeRange: [-2.00, -1.22, 0.86],
    decalY: 0.52,
  },
};

function createExtrudedProfile(points, depth, material) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.1, depth - 0.12),
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.05,
    bevelThickness: 0.06,
  });
  geom.translate(0, 0, -(depth - 0.12) / 2);
  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildWheel3D(r, w, wheelStyleId) {
  const wheelOpt = WHEEL_OPTIONS.find((opt) => opt.id === wheelStyleId) || WHEEL_OPTIONS[0];
  const group = new THREE.Group();

  // Шина
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88, metalness: 0.05 });
  const tireGeom = new THREE.CylinderGeometry(r, r, w, 28);
  tireGeom.rotateX(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeom, tireMat);
  tire.castShadow = true;
  group.add(tire);

  // Ободок диска
  const rimMat = new THREE.MeshStandardMaterial({
    color: wheelOpt.rimColor,
    metalness: 0.82,
    roughness: 0.22,
  });
  const rimGeom = new THREE.CylinderGeometry(r * 0.68, r * 0.68, w + 0.02, 24);
  rimGeom.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeom, rimMat);
  group.add(rim);

  // Внутрішня темна чаша диска
  const innerMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.5 });
  const innerGeom = new THREE.CylinderGeometry(r * 0.58, r * 0.58, w + 0.03, 20);
  innerGeom.rotateX(Math.PI / 2);
  group.add(new THREE.Mesh(innerGeom, innerMat));

  // Спиці диска залежно від стилю
  const spokeCount =
    wheelStyleId === 'gold-drift' ? 8 :
    wheelStyleId === 'cyber-turbo' ? 6 :
    wheelStyleId === 'sport5' ? 5 : 4;

  const spokeMat = new THREE.MeshStandardMaterial({
    color: wheelStyleId === 'cyber-turbo' ? 0x22d3ee : wheelOpt.rimColor,
    emissive: wheelStyleId === 'cyber-turbo' ? 0x0891b2 : 0x000000,
    emissiveIntensity: wheelStyleId === 'cyber-turbo' ? 0.6 : 0,
    metalness: 0.85,
    roughness: 0.2,
  });

  const spokeThickness = wheelStyleId === 'classic' ? r * 0.28 : r * 0.14;
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spokeGeom = new THREE.BoxGeometry(r * 1.12, spokeThickness, w + 0.045);
    const spoke = new THREE.Mesh(spokeGeom, spokeMat);
    spoke.rotation.z = angle;
    group.add(spoke);
  }

  // Центральна заглушка
  const capMat = new THREE.MeshStandardMaterial({
    color: wheelOpt.accent,
    metalness: 0.7,
    roughness: 0.25,
  });
  const capGeom = new THREE.CylinderGeometry(r * 0.18, r * 0.18, w + 0.06, 16);
  capGeom.rotateX(Math.PI / 2);
  group.add(new THREE.Mesh(capGeom, capMat));

  return group;
}

function buildSpoiler3D(spec, styleId, bodyMat) {
  if (!styleId || styleId === 'none') return null;
  const g = new THREE.Group();
  const { x, y } = spec.spoilerPos;
  const w = spec.width * 0.88;
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.5 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.8 });

  if (styleId === 'lip') {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, w * 0.94), darkMat);
    lip.position.set(x, y + 0.04, 0);
    lip.rotation.z = 0.22;
    lip.castShadow = true;
    g.add(lip);
    return g;
  }

  if (styleId === 'sport') {
    [-w * 0.32, w * 0.32].forEach((zOff) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.06), darkMat);
      strut.position.set(x, y + 0.11, zOff);
      strut.rotation.z = 0.18;
      strut.castShadow = true;
      g.add(strut);
    });
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, w), bodyMat);
    wing.position.set(x - 0.05, y + 0.23, 0);
    wing.rotation.z = 0.08;
    wing.castShadow = true;
    g.add(wing);
    return g;
  }

  // gt-wing
  [-w * 0.28, w * 0.28].forEach((zOff) => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.05), darkMat);
    strut.position.set(x, y + 0.21, zOff);
    strut.rotation.z = 0.24;
    strut.castShadow = true;
    g.add(strut);
  });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, w * 1.12), darkMat);
  blade.position.set(x - 0.08, y + 0.42, 0);
  blade.rotation.z = 0.12;
  blade.castShadow = true;
  g.add(blade);

  [-w * 0.56, w * 0.56].forEach((zOff) => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.20, 0.04), goldMat);
    plate.position.set(x - 0.08, y + 0.42, zOff);
    plate.castShadow = true;
    g.add(plate);
  });

  return g;
}

function buildDecals3D(spec, decalId) {
  if (!decalId || decalId === 'none') return null;
  const g = new THREE.Group();
  const halfW = spec.width / 2 + 0.008;

  if (decalId === 'stripe') {
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25, metalness: 0.1 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.25, metalness: 0.4 });

    // Подвійна гоночна смуга зверху (капот / дах / багажник)
    [spec.hoodStripeRange, spec.roofStripeRange, spec.trunkStripeRange].forEach((range) => {
      if (!range) return;
      const [x1, x2, y] = range;
      const len = Math.abs(x2 - x1);
      const midX = (x1 + x2) / 2;
      [-0.14, 0.14].forEach((zOff) => {
        const s = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.16), whiteMat);
        s.position.set(midX, y + 0.02, zOff);
        g.add(s);
      });
    });

    // Бокові гоночні смуги
    [-halfW, halfW].forEach((zSide) => {
      const side = new THREE.Mesh(new THREE.BoxGeometry(spec.wheelPositions.frontX * 2.1, 0.09, 0.02), goldMat);
      side.position.set(0, spec.decalY, zSide);
      g.add(side);
    });
    return g;
  }

  if (decalId === 'bolt') {
    const boltMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xca8a04,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    [-halfW, halfW].forEach((zSide) => {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.11, 0.025), boltMat);
      b1.position.set(-0.25, spec.decalY + 0.03, zSide);
      b1.rotation.z = 0.22;
      g.add(b1);

      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.11, 0.025), boltMat);
      b2.position.set(0.32, spec.decalY - 0.03, zSide);
      b2.rotation.z = 0.22;
      g.add(b2);
    });
    return g;
  }

  if (decalId === 'stars') {
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.4,
      metalness: 0.5,
      roughness: 0.2,
    });
    [-halfW, halfW].forEach((zSide) => {
      [-0.65, -0.15, 0.35, 0.85].forEach((sx, idx) => {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(idx % 2 === 0 ? 0.12 : 0.08, 0), starMat);
        star.scale.set(1, 1, 0.25);
        star.position.set(sx, spec.decalY + (idx % 2 === 0 ? 0.04 : -0.05), zSide);
        g.add(star);
      });
    });
    return g;
  }

  // dragon (вогняні дрифт-полум’я)
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.45,
    roughness: 0.2,
  });
  [-halfW, halfW].forEach((zSide) => {
    [0.55, 0.05, -0.45].forEach((fx, i) => {
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.14 - i * 0.02, 0.65, 4), orangeMat);
      f1.rotation.z = Math.PI / 2 + (i % 2 === 0 ? 0.12 : -0.12);
      f1.scale.set(1, 1, 0.18);
      f1.position.set(fx, spec.decalY + (i - 1) * 0.06, zSide);
      g.add(f1);

      const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 4), yellowMat);
      f2.rotation.z = Math.PI / 2;
      f2.scale.set(1, 1, 0.22);
      f2.position.set(fx + 0.08, spec.decalY + (i - 1) * 0.06, zSide + (zSide > 0 ? 0.008 : -0.008));
      g.add(f2);
    });
  });
  return g;
}

function buildCompleteCar3D({ carId, paint, wheels, spoiler, neon, decal, lightsOn }) {
  const spec = CAR_3D_SPECS[carId] || CAR_3D_SPECS['samurai-mk2'];
  const paintOpt = PAINT_OPTIONS.find((p) => p.id === paint) || PAINT_OPTIONS[0];
  const neonOpt = NEON_OPTIONS.find((n) => n.id === neon) || NEON_OPTIONS[0];

  const carGroup = new THREE.Group();

  // Матеріал кузова (глянцева металік-фарба)
  const isGold = paint === 'gold';
  const isChameleon = paint === 'chameleon';
  const bodyMat = new THREE.MeshStandardMaterial({
    color: paintOpt.hex,
    metalness: isGold ? 0.85 : isChameleon ? 0.72 : 0.45,
    roughness: isGold ? 0.18 : 0.24,
    emissive: isChameleon ? 0x3b0764 : 0x000000,
    emissiveIntensity: isChameleon ? 0.18 : 0,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.9,
    roughness: 0.08,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.15,
  });

  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.12 });

  // 1. Нижній кузов
  carGroup.add(createExtrudedProfile(spec.lowerProfile, spec.width, bodyMat));

  // 2. Кабіна / дах + скління
  if (spec.cabinProfile) {
    const cabinW = spec.width * spec.cabinWidthRatio;
    // Каркас кабіни в колір кузова
    carGroup.add(createExtrudedProfile(spec.cabinProfile, cabinW, bodyMat));
    // Трохи ширша темна вставка скла, щоб створити чіткі вікна з усіх 4 сторін
    const glassProfile = spec.cabinProfile.map(([px, py], i) => {
      if (i === 0) return [px + 0.08, py + 0.04];
      if (i === 1) return [px + 0.04, py - 0.05];
      if (i === 2) return [px - 0.04, py - 0.05];
      return [px - 0.08, py + 0.04];
    });
    carGroup.add(createExtrudedProfile(glassProfile, cabinW + 0.04, glassMat));
  } else if (spec.cyberGlass) {
    // Суцільне темне скло для Кібер-Клина
    const glassShape = [
      [-1.18, 1.24], [-0.14, 1.56], [1.46, 1.12], [-1.18, 1.10],
    ];
    carGroup.add(createExtrudedProfile(glassShape, spec.width * 0.88, glassMat));
  }

  // 3. Спортивні пороги (side skirts)
  if (spec.sideSkirts) {
    [-spec.width / 2 - 0.02, spec.width / 2 + 0.02].forEach((zOff) => {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.10, 0.08), trimMat);
      skirt.position.set(0, 0.28, zOff);
      carGroup.add(skirt);
    });
  }

  // 4. Бокові дзеркала
  [-spec.width / 2 - 0.09, spec.width / 2 + 0.09].forEach((zOff) => {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.18), bodyMat);
    mirror.position.set(spec.mirrorX, spec.lowerProfile[2][1] + 0.12, zOff);
    mirror.castShadow = true;
    carGroup.add(mirror);
  });

  // 5. Фари (передні)
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: lightsOn ? 0xfef08a : 0x334155,
    emissiveIntensity: lightsOn ? 1.8 : 0.1,
    roughness: 0.15,
  });

  if (spec.headlightStyle === 'led-bar') {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, spec.headlightPos.h, spec.headlightPos.w), headMat);
    bar.position.set(spec.headlightPos.x, spec.headlightPos.y, 0);
    carGroup.add(bar);
  } else {
    [-spec.headlightPos.z, spec.headlightPos.z].forEach((zOff) => {
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, spec.headlightPos.h, spec.headlightPos.w),
        headMat
      );
      lamp.position.set(spec.headlightPos.x, spec.headlightPos.y, zOff);
      carGroup.add(lamp);
    });
  }

  // Передня решітка радіатора
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.20, spec.width * 0.56), trimMat);
  grille.position.set(spec.headlightPos.x - 0.01, spec.headlightPos.y - 0.20, 0);
  carGroup.add(grille);

  // 6. Задні ліхтарі
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: lightsOn ? 0xdc2626 : 0x450a0a,
    emissiveIntensity: lightsOn ? 1.7 : 0.2,
    roughness: 0.2,
  });

  if (spec.taillightStyle === 'bar' || spec.taillightStyle === 'led-bar') {
    const h = spec.taillightStyle === 'led-bar' ? 0.09 : 0.15;
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, spec.width * 0.88), tailMat);
    tailBar.position.set(spec.taillightPos.x, spec.taillightPos.y, 0);
    carGroup.add(tailBar);
  } else if (spec.taillightStyle === 'quad-round') {
    [-0.66, -0.44, 0.44, 0.66].forEach((zOff) => {
      const lampGeom = new THREE.CylinderGeometry(0.09, 0.09, 0.08, 16);
      lampGeom.rotateZ(Math.PI / 2);
      const lamp = new THREE.Mesh(lampGeom, tailMat);
      lamp.position.set(spec.taillightPos.x, spec.taillightPos.y, zOff);
      carGroup.add(lamp);
    });
  } else {
    [-spec.width * 0.34, spec.width * 0.34].forEach((zOff) => {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.36), tailMat);
      lamp.position.set(spec.taillightPos.x, spec.taillightPos.y, zOff);
      carGroup.add(lamp);
    });
  }

  // 7. Спецдеталі окремих моделей
  if (spec.hoodScoop) {
    const scoopMat = spec.hoodScoop.chrome ? chromeMat : trimMat;
    const scoop = new THREE.Mesh(
      new THREE.BoxGeometry(spec.hoodScoop.l, spec.hoodScoop.h, spec.hoodScoop.w),
      scoopMat
    );
    scoop.position.set(spec.hoodScoop.x, spec.hoodScoop.y, 0);
    scoop.castShadow = true;
    carGroup.add(scoop);
  }

  if (spec.rallyFogs) {
    const fogMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: lightsOn ? 0xeab308 : 0x422006,
      emissiveIntensity: lightsOn ? 1.4 : 0.1,
    });
    [-0.36, 0.36].forEach((zOff) => {
      const fogGeom = new THREE.CylinderGeometry(0.10, 0.10, 0.08, 16);
      fogGeom.rotateZ(Math.PI / 2);
      const fog = new THREE.Mesh(fogGeom, fogMat);
      fog.position.set(spec.headlightPos.x + 0.01, 0.46, zOff);
      carGroup.add(fog);
    });
  }

  if (spec.spareTire) {
    const spare = buildWheel3D(0.38, 0.24, wheels);
    spare.rotation.y = Math.PI / 2;
    spare.position.set(-2.12, 0.94, 0);
    carGroup.add(spare);
  }

  if (spec.roofRails) {
    [-0.68, 0.68].forEach((zOff) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.06), trimMat);
      rail.position.set(-0.62, 1.78, zOff);
      carGroup.add(rail);
    });
  }

  if (spec.sideIntakes) {
    [-spec.width / 2 - 0.01, spec.width / 2 + 0.01].forEach((zOff) => {
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.26, 0.05), trimMat);
      intake.position.set(-0.42, 0.56, zOff);
      carGroup.add(intake);
    });
  }

  // 8. Вихлопні труби
  if (spec.exhaust && spec.exhaust !== 'none') {
    const pipeGeom = new THREE.CylinderGeometry(0.055, 0.055, 0.26, 12);
    pipeGeom.rotateZ(Math.PI / 2);
    const zOffsets =
      spec.exhaust === 'twin' ? [-0.54, -0.40] :
      spec.exhaust === 'dual-sides' ? [-0.56, 0.56] : [-0.48];
    zOffsets.forEach((zOff) => {
      const pipe = new THREE.Mesh(pipeGeom, chromeMat);
      pipe.position.set(spec.taillightPos.x - 0.04, 0.30, zOff);
      carGroup.add(pipe);
    });
  }

  // 9. Чотири 3D-колеса
  const { frontX, rearX, r, w, y } = spec.wheelPositions;
  const wheelZ = spec.width / 2 - w / 2 + 0.05;
  [
    [frontX, wheelZ],
    [frontX, -wheelZ],
    [rearX, wheelZ],
    [rearX, -wheelZ],
  ].forEach(([wx, wz]) => {
    const wheel = buildWheel3D(r, w, wheels);
    wheel.position.set(wx, y, wz);
    carGroup.add(wheel);
  });

  // 10. 3D-спойлер
  const spoilerMesh = buildSpoiler3D(spec, spoiler, bodyMat);
  if (spoilerMesh) carGroup.add(spoilerMesh);

  // 11. 3D-вініл / наліпки
  const decalsMesh = buildDecals3D(spec, decal);
  if (decalsMesh) carGroup.add(decalsMesh);

  // 12. 3D-неон під днищем (трубки + реальне освітлення підлоги!)
  if (neonOpt.hex) {
    const neonColor = new THREE.Color(neonOpt.hex);
    const neonMat = new THREE.MeshBasicMaterial({ color: neonColor });
    [-spec.width * 0.42, spec.width * 0.42].forEach((zOff) => {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.04, 0.06), neonMat);
      tube.position.set(0, 0.22, zOff);
      carGroup.add(tube);
    });

    const underLight = new THREE.PointLight(neonColor, 5.5, 5.5);
    underLight.position.set(0, 0.25, 0);
    carGroup.add(underLight);

    const haloGeom = new THREE.CircleGeometry(2.25, 36);
    haloGeom.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({
      color: neonColor,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(haloGeom, haloMat);
    halo.position.y = 0.02;
    carGroup.add(halo);
  }

  return carGroup;
}

function disposeObject3D(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}

export default function CarViewer3D({
  carId = 'samurai-mk2',
  paint = 'pearl',
  wheels = 'classic',
  spoiler = 'none',
  neon = 'none',
  decal = 'none',
  heightClass = 'h-72 sm:h-80',
}) {
  const containerRef = useRef(null);
  const sceneRef = useRef(null);
  const carHolderRef = useRef(null);
  const controlsRef = useRef(null);
  const cameraRef = useRef(null);

  const [autoRotate, setAutoRotate] = useState(true);
  const [lightsOn, setLightsOn] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);

  // Ініціалізація WebGL-сцени, світла, подіуму та OrbitControls один раз
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 320;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(4.5, 2.05, 4.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 3.2;
    controls.maxDistance = 9.0;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minPolarAngle = 0.25;
    controls.target.set(0, 0.62, 0);
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.5;
    controls.update();
    controlsRef.current = controls;

    // Студійне освітлення автосалону
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(6, 9, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 25;
    keyLight.shadow.camera.left = -4;
    keyLight.shadow.camera.right = 4;
    keyLight.shadow.camera.top = 4;
    keyLight.shadow.camera.bottom = -4;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.2);
    rimLight.position.set(-6, 4, -5);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0xfde68a, 0.65);
    fillLight.position.set(-4, 3, 6);
    scene.add(fillLight);

    // Подіум шоуруму (кругла платформа + неонове кільце по краю)
    const podiumMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.65,
      roughness: 0.28,
    });
    const podium = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.35, 0.16, 48), podiumMat);
    podium.position.y = -0.08;
    podium.receiveShadow = true;
    scene.add(podium);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0x6366f1 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.16, 0.035, 12, 64), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.005;
    scene.add(ring);

    // Контейнер для поточного авто
    const carHolder = new THREE.Group();
    scene.add(carHolder);
    carHolderRef.current = carHolder;

    let animId;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, entry.contentRect.width);
        const h = Math.max(100, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      controls.dispose();
      disposeObject3D(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Живе оновлення 3D-машини при зміні моделі або тюнінгу БЕЗ скидання камери
  useEffect(() => {
    const holder = carHolderRef.current;
    if (!holder) return;

    while (holder.children.length > 0) {
      const old = holder.children[0];
      holder.remove(old);
      disposeObject3D(old);
    }

    const carMesh = buildCompleteCar3D({ carId, paint, wheels, spoiler, neon, decal, lightsOn });
    holder.add(carMesh);
  }, [carId, paint, wheels, spoiler, neon, decal, lightsOn]);

  // Синхронізація кнопки автообертання
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  const handleResetCamera = () => {
    if (cameraRef.current && controlsRef.current) {
      cameraRef.current.position.set(4.5, 2.05, 4.2);
      controlsRef.current.target.set(0, 0.62, 0);
      controlsRef.current.update();
    }
  };

  if (webglFailed) {
    return (
      <div className={`w-full ${heightClass} rounded-2xl bg-slate-950/80 border border-white/10 flex items-center justify-center p-4`}>
        <CarIllustration carId={carId} paint={paint} wheels={wheels} spoiler={spoiler} neon={neon} decal={decal} className="w-full h-44" />
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden bg-gradient-to-b from-indigo-950/90 via-slate-950 to-black border border-indigo-400/30 select-none`}
    >
      {/* 3D WebGL Canvas */}
      <div ref={containerRef} className="w-full h-full cursor-grab active:cursor-grabbing touch-none" />

      {/* Підказка зліва зверху */}
      <div className="pointer-events-none absolute top-3 left-3 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur border border-white/15 text-[11px] font-bold text-indigo-100">
        👆 Крути 360° пальцем або мишкою
      </div>

      {/* Кнопки керування 3D-камерою справа знизу */}
      <div className="absolute bottom-3 right-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setLightsOn((v) => !v)}
          title="Увімкнути / вимкнути фари"
          className={`px-2.5 py-1.5 rounded-xl text-xs font-black backdrop-blur border flex items-center gap-1 transition ${
            lightsOn
              ? 'bg-amber-400/25 border-amber-400/60 text-amber-200'
              : 'bg-black/55 border-white/15 text-slate-300 hover:text-white'
          }`}
        >
          <Lightbulb className="w-3.5 h-3.5" />
          Фари
        </button>
        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          title="Автообертання"
          className={`px-2.5 py-1.5 rounded-xl text-xs font-black backdrop-blur border flex items-center gap-1 transition ${
            autoRotate
              ? 'bg-indigo-500/35 border-indigo-400/60 text-indigo-100'
              : 'bg-black/55 border-white/15 text-slate-300 hover:text-white'
          }`}
        >
          <RotateCw className={`w-3.5 h-3.5 ${autoRotate ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
          360°
        </button>
        <button
          type="button"
          onClick={handleResetCamera}
          title="Скинути камеру"
          className="p-1.5 rounded-xl bg-black/55 hover:bg-black/75 border border-white/15 text-slate-200 hover:text-white backdrop-blur transition"
        >
          <Crosshair className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
