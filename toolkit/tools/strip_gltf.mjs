import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]);
for (const t of doc.getRoot().listTextures()) t.dispose();
for (const e of doc.getRoot().listExtensionsUsed()) {
  const n = e.extensionName;
  if (['EXT_meshopt_compression','KHR_texture_basisu','KHR_texture_transform','KHR_mesh_quantization'].includes(n)) e.dispose();
}
await io.write(process.argv[3], doc);
