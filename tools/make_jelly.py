"""Generate a watertight rigged rubber-toy body, four-weight skin and portable glTF clips."""
from pathlib import Path
import json, struct, numpy as np
from skimage.measure import marching_cubes
from scipy.spatial.transform import Rotation
ROOT=Path(__file__).resolve().parents[1]
spacing=.031
offset=np.array([-.94,-.10,-.55])
x,y,z=np.meshgrid(*(np.arange(a,b,spacing) for a,b in zip(offset,[.94,2.08,.58])),indexing='ij')
def oval(cx,cy,cz,rx,ry,rz):
    return (np.sqrt(((x-cx)/rx)**2+((y-cy)/ry)**2+((z-cz)/rz)**2)-1)*min(rx,ry,rz)
def blend(a,b,r):
    h=np.maximum(r-np.abs(a-b),0)/r
    return np.minimum(a,b)-h*h*r*.25
def capsule(a,b,r,sx=1,sz=1):
    ax,ay,az=a; bx,by,bz=b
    dx,dy,dz=(bx-ax)*sx,by-ay,(bz-az)*sz
    t=np.clip(((x-ax)*sx*dx+(y-ay)*dy+(z-az)*sz*dz)/(dx*dx+dy*dy+dz*dz),0,1)
    return np.sqrt(((x-ax)*sx-t*dx)**2+((y-ay)-t*dy)**2+((z-az)*sz-t*dz)**2)-r
field=blend(oval(0,.94,.028,.358,.49,.276),oval(0,1.22,0,.368,.195,.24),.11)
field=blend(field,oval(0,1.589,.016,.326,.31,.289),.085)
for s in [-1,1]:
    field=blend(field,capsule((s*.307,1.247,0),(s*.461,1.02,.012),.137,1,1.09),.12)
    field=blend(field,capsule((s*.461,1.02,.012),(s*.537,.821,.05),.113,1,1.04),.075)
    field=blend(field,oval(s*.55,.762,.062,.12,.147,.113),.035)
    field=blend(field,capsule((s*.173,.645,.006),(s*.198,.398,.012),.165,1,1.08),.085)
    field=blend(field,capsule((s*.198,.398,.012),(s*.207,.165,.02),.137,1,1.08),.048)
    field=blend(field,oval(s*.207,.132,.08,.155,.117,.218),.057)
verts,faces,_,_=marching_cubes(field,level=0,spacing=(spacing,)*3,allow_degenerate=False)
verts=(verts+offset).astype('<f4')
# Orient triangles outward and average face normals at smooth vertices.
faces=faces.astype('<u2')
def normals():
    tri=verts[faces]
    n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0])
    return tri,n
tri,n=normals()
if np.sum(tri[:,0]*n)<0: faces=faces[:,::-1].copy()
tri,n=normals();norm=np.zeros_like(verts)
for i in range(3): np.add.at(norm,faces[:,i],n)
norm/=np.maximum(1e-7,np.linalg.norm(norm,axis=1)[:,None])
bones=[('Pelvis',None,[0,.65,0]),('Spine',0,[0,.86,0]),('Chest',1,[0,1.19,0]),('Head',2,[0,1.34,0])]
for side,s in [('L',1),('R',-1)]:
    i=len(bones);bones.extend([(side+'Arm',2,[s*.302,1.242,0]),(side+'Forearm',i,[s*.461,1.018,.012]),(side+'Hand',i+1,[s*.535,.815,.05]),
        (side+'Thigh',0,[s*.167,.669,.005]),(side+'Shin',i+3,[s*.197,.389,.016]),(side+'Foot',i+4,[s*.207,.16,.025])])
v=verts;X,Y,Z=v.T
# Bone samples and anisotropic falloff keep arms independent of the torso.
W=[]
for idx,(name,parent,origin) in enumerate(bones):
    a=np.array(origin); children=[np.array(b[2]) for b in bones if b[1]==idx]
    if idx==0:b=np.array([0,.82,0])
    elif idx==2:b=np.array([0,1.3,.02])
    elif name=='Head':b=np.array([0,1.83,0])
    elif name.endswith('Hand'):b=a+[0,-.14,0]
    elif name.endswith('Foot'):b=a+[0,-.05,.13]
    else:b=children[0]
    ab=b-a;t=np.clip((v-a)@ab/max(ab@ab,1e-8),0,1)
    d=np.linalg.norm(v-a-t[:,None]*ab,axis=1)
    w=np.exp(-((d/.155)**2))
    if 'Arm' in name or 'Forearm' in name or 'Hand' in name:
        w*=np.where((abs(X)<.33)&(Y<1.16),.005,1)
    elif idx<4:w*=np.where((abs(X)>.36)&(Y<1.17),.008,1)
    if idx==3:w*=np.where(Y<1.32,.05,1)
    if idx<3:w*=np.where(Y>1.46,.002,1)
    W.append(w)
W=np.stack(W,axis=1);joints=np.argsort(W,axis=1)[:,-4:][:,::-1].astype('u1')
weights=np.take_along_axis(W,joints,axis=1);weights=(weights/weights.sum(axis=1,keepdims=True)).astype('<f4')
# UV.x is a small material-region lookup coordinate. UV.y preserves vertical gradients.
region=np.ones(len(verts),dtype=int)
region[(Y<.677)&(abs(X)<.39)]=2
region[(Y<.206)&(abs(X)<.39)]=3
region[(Y>1.335+.06*np.abs(X))|((abs(X)>.418)&(Y<.877))]=0
uv=np.stack([region/4,Y/2],axis=1).astype('<f4')
def lin(c):
    a=np.array([int(c[i:i+2],16)/255 for i in (0,2,4)])
    return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
colors=np.array([lin(c) for c in ['f2b784','f3ebd4','39465a','50463e']])[region].astype('<f4')
blob=bytearray(); views=[];acc=[]
def data(arr,component,kind,bounds=False):
    arr=np.ascontiguousarray(arr)
    while len(blob)%4:blob.append(0)
    view=len(views);views.append(dict(buffer=0,byteOffset=len(blob),byteLength=arr.nbytes));blob.extend(arr.tobytes())
    a=dict(bufferView=view,componentType=component,count=len(arr),type=kind)
    if bounds:a.update(min=np.min(arr,axis=0).reshape(-1).tolist(),max=np.max(arr,axis=0).reshape(-1).tolist())
    acc.append(a);return len(acc)-1
attr={n:data(a,c,ty,n=='POSITION') for n,a,c,ty in [('POSITION',verts,5126,'VEC3'),('NORMAL',norm,5126,'VEC3'),('TEXCOORD_0',uv,5126,'VEC2'),('COLOR_0',colors,5126,'VEC3'),('JOINTS_0',joints,5121,'VEC4'),('WEIGHTS_0',weights,5126,'VEC4')]}
idx=data(faces.reshape(-1),5123,'SCALAR')
nodes=[dict(name='JellyBody',mesh=0,skin=0)]
inv=[]
for i,(name,parent,pos) in enumerate(bones):
    origin=np.array(pos);delta=origin-(np.array(bones[parent][2]) if parent is not None else 0)
    node=dict(name=name,translation=delta.tolist());children=[j+1 for j,b in enumerate(bones) if b[1]==i]
    if children:node['children']=children
    nodes.append(node);matrix=np.eye(4);matrix[:3,3]=-origin;inv.append(matrix.T.flatten())
ib=data(np.array(inv,dtype='<f4'),5126,'MAT4')
animations=[]
def toast_rotations():
    # Aim each segment from its bind direction. A slight rise at the wrist keeps the rim above the table.
    def aim(start,end,direction):
        v=np.array(end)-start
        return Rotation.align_vectors([direction/np.linalg.norm(direction)],[v/np.linalg.norm(v)])[0]
    points={name:np.array(pos) for name,_,pos in bones}
    spine=Rotation.from_rotvec([.27,0,0])
    arm=aim(points['RArm'],points['RForearm'],np.array([.05,-.20,1.0]))
    forearm=aim(points['RForearm'],points['RHand'],np.array([.09,.13,1.0]))
    wrist=aim(np.zeros(3),np.array([-.011,-.083,.125]),np.array([.07,.36,1.0]))
    return {'Spine':spine,'Head':spine.inv(),'RArm':spine.inv()*arm,'RForearm':arm.inv()*forearm,'RHand':forearm.inv()*wrist}
toast=toast_rotations()
for name,amp in [('Idle',.04),('Walk',.42),('Run',.72),('Cheers',1.1),('Drink',1.32),('Sit',.92),('Stumble',.62),('Fall',1.35),('Recover',1.35)]:
    t=np.linspace(0,1,9,dtype='<f4');sam=[];channels=[];time=data(t,5126,'SCALAR',True)
    for b in (toast if name=='Cheers' else ['Spine','Head','LArm','RArm','LThigh','RThigh']):
        phase=np.sin(t*2*np.pi);sign=-1 if b.startswith('R') else 1
        ang=phase*amp*sign*(.16 if b in ('Spine','Head') else 1)
        if name in ('Drink','Sit','Fall','Recover'):
            shape=t if name!='Recover' else 1-t
            ang=shape*amp*({'RArm':-1.9,'Head':-.33,'LArm':-.4}.get(b,0) if name=='Drink' else (-1 if 'Thigh' in b else .23) if name=='Sit' else 1 if b=='Spine' else .34)
        rot=Rotation.from_rotvec(np.stack([ang,np.zeros(9),np.zeros(9)],axis=1)).as_quat().astype('<f4')
        if name=='Cheers':
            reach=np.interp(t,[0,.25,.75,1],[0,1,1,0])
            rot=Rotation.from_rotvec(reach[:,None]*toast[b].as_rotvec()).as_quat().astype('<f4')
        sam.append(dict(input=time,output=data(rot,5126,'VEC4'),interpolation='LINEAR'))
        channels.append(dict(sampler=len(sam)-1,target=dict(node=1+next(i for i,o in enumerate(bones) if o[0]==b),path='rotation')))
    animations.append(dict(name=name,samplers=sam,channels=channels))
g=dict(asset=dict(version='2.0',generator='Dalbam Pocha implicit mesh studio'),scene=0,scenes=[dict(nodes=[0,1])],nodes=nodes,meshes=[dict(name='SoftRubber',primitives=[dict(attributes=attr,indices=idx,material=0)])],
    materials=[dict(name='MatteRubber',pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.72))],skins=[dict(joints=list(range(1,len(bones)+1)),skeleton=1,inverseBindMatrices=ib)],animations=animations,
    buffers=[dict(byteLength=len(blob))],bufferViews=views,accessors=acc)
j=json.dumps(g,separators=(',',':')).encode();j+=b' '*(-len(j)%4);blob.extend(b'\x00'*(-len(blob)%4))
out=ROOT/'client/assets/jelly.glb';out.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(j)+len(blob))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\x00')+blob)
print(out.name,len(verts),'vertices',len(faces),'triangles',len(bones),'bones',len(animations),'clips')

