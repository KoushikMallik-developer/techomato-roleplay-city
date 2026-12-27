// Blue signs at the car parks of the present city. The new city brings its own, and then this draws nothing.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PARKINGS } from '../../../shared/parking.js';
import { LAND } from '../../../shared/city.js';

export function parkSigns() {
  const list = PARKINGS.filter((p) => p.sign), root = new THREE.Group(); if (!list.length) return root;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#1f5fcc'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#fff'; x.lineWidth = 6; x.strokeRect(8, 8, 112, 112); x.fillStyle = '#fff'; x.font = '700 88px "Instrument Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('P', 64, 69); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const front = new THREE.PlaneGeometry(0.74, 0.74).translate(0, 2.35, 0.03), back = new THREE.PlaneGeometry(0.74, 0.74).rotateY(Math.PI).translate(0, 2.35, -0.03), post = new THREE.CylinderGeometry(0.035, 0.035, 1.97, 8).translate(0, 0.985, 0), rim = new THREE.BoxGeometry(0.78, 0.78, 0.045).translate(0, 2.35, 0);
  const face = new THREE.InstancedMesh(mergeGeometries([front, back]), new THREE.MeshStandardMaterial({ map, roughness: 0.4, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 }), list.length), body = new THREE.InstancedMesh(mergeGeometries([post, rim]), new THREE.MeshStandardMaterial({ color: '#8e949c', roughness: 0.45, metalness: 0.6 }), list.length), m = new THREE.Matrix4(), up = new THREE.Vector3(0, 1, 0);
  list.forEach((p, i) => { m.makeRotationAxis(up, p.spots[0].h).setPosition(p.x, LAND, p.z); face.setMatrixAt(i, m); body.setMatrixAt(i, m); }); body.castShadow = true; root.add(body, face); return root;
}
