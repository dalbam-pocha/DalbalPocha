"""Blender background export. Pass -- alley|jelly output.glb after opening the .blend."""
import bpy, sys
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if len(args)!=2 or args[0] not in ('alley','jelly'):
    raise ValueError("Use -- alley|jelly path/to/output.glb")
kind,out=args
scene=bpy.data.scenes['01 Dalbam Alley' if kind=='alley' else '03 Master Skin and Clips']
bpy.context.window.scene=scene
bpy.ops.object.select_all(action='DESELECT')
objects=bpy.data.collections['Architecture & tables'].all_objects if kind=='alley' else scene.objects
for obj in objects:
    if not obj.hide_render:obj.select_set(True)
bpy.context.view_layer.objects.active=next(iter(objects))
opts=dict(filepath=str(Path(out).resolve()),export_format='GLB',use_selection=True,use_active_scene=True,export_extras=True,export_animations=kind=='jelly',export_skins=kind=='jelly',export_yup=True)
props=bpy.ops.export_scene.gltf.get_rna_type().properties
if kind=='alley' and 'export_gpu_instances' in props:opts['export_gpu_instances']=True
if kind=='jelly' and 'export_animation_mode' in props:opts['export_animation_mode']='ACTIONS'
bpy.ops.export_scene.gltf(**opts)
print("EXPORTED",kind,Path(out).resolve())

