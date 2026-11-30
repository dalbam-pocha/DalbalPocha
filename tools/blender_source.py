"""Run with Blender 4.5+ in background. Assemble assets into a self-contained authoring file."""
import bpy, math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
stage=bpy.context.scene
stage.name="01 Dalbam Alley"
def load(file,collection=None):
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(file))
    added=set(bpy.data.objects)-before
    helpers={b.custom_shape for o in added if o.type=='ARMATURE' for b in o.pose.bones if b.custom_shape}
    for helper in helpers:helper.hide_render=True
    added-=helpers
    if collection:
        for o in added:
            for c in list(o.users_collection):c.objects.unlink(o)
            collection.objects.link(o)
    return [o for o in added if o.parent is None]
def coll(scene,name):
    c=bpy.data.collections.new(name);scene.collection.children.link(c);return c
load(root/'client/assets/alley.glb',coll(stage,'Architecture & tables'))
for i,(x,y) in enumerate([(-1.91,-4.56),(-6.75,-4.31),(3.64,-3.71),(.35,-4.81),(-.65,4.1)]):
    roots=load(root/f'art/cast-{i}.glb',coll(stage,['Office worker','Student','Hiker','Regular','Owner'][i]))
    for o in roots:o.location.x+=x;o.location.y+=y;o.rotation_euler.z+=.14
def newscene(name,file):
    s=bpy.data.scenes.new(name);bpy.context.window.scene=s;load(file,coll(s,name))
newscene('02 Prop Library',root/'art/props.glb')
newscene('03 Master Skin and Clips',root/'client/assets/jelly.glb')
for action in bpy.data.actions:action.use_fake_user=True
bpy.context.window.scene=stage
world=bpy.data.worlds.new('Moonlight');world.color=(.095,.125,.18);stage.world=world
def light(name,typ,pos,power,color,size):
    l=bpy.data.lights.new(name,typ);l.energy=power;l.color=color
    if typ=='AREA':l.shape='DISK';l.size=size
    else:l.shadow_soft_size=size
    o=bpy.data.objects.new(name,l);stage.collection.objects.link(o);o.location=pos
light('Warm tent','POINT',(-2.2,0,2.4),290,(1,.64,.31),1.1)
light('Kitchen','POINT',(1.3,2.7,2.3),240,(1,.72,.43),.7)
light('Moon','AREA',(-1,-1,9),1900,(.60,.75,1),10)
from mathutils import Vector
cam=bpy.data.cameras.new('Alley view');o=bpy.data.objects.new('Alley view',cam);stage.collection.objects.link(o);o.location=(5,-14,6.35);o.rotation_euler=(Vector((-.8,.2,1.1))-o.location).to_track_quat('-Z','Y').to_euler();cam.lens=36;stage.camera=o
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='MATERIAL'
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/dalbam-pocha.blend'),compress=True)
print("BLEND VERIFIED INPUTS",len(bpy.data.objects),"objects",len(bpy.data.armatures),"armatures",len(bpy.data.actions),"actions")

