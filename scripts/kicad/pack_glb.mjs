// Shrinks a KiCad GLB for the web while keeping one node per footprint (named by
// reference designator) so the viewer can name parts and pull them apart.
//   node scripts/kicad/pack_glb.mjs in.glb out.glb [simplify error]
// Needs: npm i -D @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
import {NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier} from 'meshoptimizer';
import {dedup, weld, simplify, join, flatten, prune, quantize, meshopt, palette, instance} from '@gltf-transform/functions';
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const [inp,out,err='0.0008']=process.argv.slice(2);
const doc=await io.read(inp);
// name every top-level child so join keeps footprints separate; tag board layers
const scene=doc.getRoot().getDefaultScene(); let k=0;
for (const root of scene.listChildren()) for (const n of root.listChildren()) {
  if (!n.getName() || n.getName().startsWith('=>')) n.setName('layer'+(k++));
  // collapse inner names so join merges inside a footprint
  n.traverse(c=>{ if(c!==n){ c.setName(''); c.getMesh()?.setName(''); } });
}
await doc.transform(dedup(), palette({min:2}), weld(), simplify({simplifier:MeshoptSimplifier, error:+err, lockBorder:false}),
  join({keepNamed:true}), prune(), quantize(), meshopt({encoder:MeshoptEncoder, level:'medium'}));
await io.write(out, doc);
