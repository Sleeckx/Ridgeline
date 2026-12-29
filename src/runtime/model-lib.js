// The shipped renderer embeds Three. Share its class identities and geometry
// allocator with the articulated bike, including in the rendering worker.
export {
  xa as Vector3, Da as Matrix4, ya as Matrix3, Ga as Color, wa as Quaternion,
  Ea as Euler, Fa as Group, Va as BoxGeometry, Ya as SphereGeometry,
  Wa as CylinderGeometry, Za as TorusGeometry, Ma as BufferGeometry,
  Ka as Float32BufferAttribute, Sa as InstancedMesh, va as DynamicDrawUsage,
  Pb as MeshPhysicalNodeMaterial
} from './landscape.js'

// Scene packs use these same class identities and ID allocators. Importing
// a second copy of Three for authoring meshes would add a second geometry
// cache and independently assigned material, object and texture IDs.
export {
  Pa as Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Vector2,
  Ta as Frustum,La as Sphere,Ja as BufferAttribute,Ra as InstancedBufferAttribute,
  Qa as DataTexture,Ua as CanvasTexture,ha as DoubleSide,ua as SRGBColorSpace,
  oa as RepeatWrapping,pa as LinearFilter,ra as RGBAFormat
} from './landscape.js'
export const AdditiveBlending=2,LinearMipmapLinearFilter=1008
