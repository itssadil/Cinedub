import * as THREE from 'three';

const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _offset = new THREE.Vector3();
const _pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.06);
const lookTarget = new THREE.Vector3();
let initialised = false;

/** Smoothed chase camera, or a right-hand-drive driver's-eye view. */
export function updateCamera(camera: THREE.Camera, carPos: THREE.Vector3, carQuat: THREE.Quaternion, mode: 'chase' | 'bonnet', dt: number): void {
  _fwd.set(0, 0, -1).applyQuaternion(carQuat);
  if (mode === 'bonnet') {
    _offset.set(0.36, 0.78, 0.05).applyQuaternion(carQuat); // UK cars: driver sits on the right
    camera.position.copy(carPos).add(_offset);
    camera.quaternion.copy(carQuat).multiply(_pitch);
    initialised = false;
    return;
  }
  // Flatten forward so the camera doesn't bob with pitch.
  _fwd.y = 0;
  _fwd.normalize();
  _desired.copy(carPos).addScaledVector(_fwd, -7.2);
  _desired.y += 2.7;
  _look.copy(carPos).addScaledVector(_fwd, 4);
  _look.y += 1.0;
  if (!initialised) {
    camera.position.copy(_desired);
    lookTarget.copy(_look);
    initialised = true;
  }
  const k = 1 - Math.exp(-dt * 6);
  camera.position.lerp(_desired, k);
  if (camera.position.y < 0.6) camera.position.y = 0.6;
  lookTarget.lerp(_look, 1 - Math.exp(-dt * 12));
  camera.lookAt(lookTarget);
}
