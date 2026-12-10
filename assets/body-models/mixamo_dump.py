# Headless: import each Mixamo FBX and dump the skinned human as JSON for the
# studio body. The studio body is driven by the solver's 25 joints, so the dump
# carries exactly what the solver can constrain: one merged mesh (vertices,
# triangles, top-4 skin weights) plus the armature's rest joints and their tree.
# Blender is Z-up meters; the JSON is written Y-up to match the SMPL-X assets,
# so both bodies share one stage transform. Bones keep their mixamorig: prefix
# in Blender (the number varies per FBX); the JSON strips the namespace.
import bpy, json, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.join(ROOT, "assets", "body-models", "models", "mixamo")
OUT = os.path.join(ROOT, "apps", "studio", "src", "assets")

MODELS = [
    ("Y Bot.fbx", "y-bot"),
    ("Ch14_nonPBR.fbx", "ch14"),
    ("Ch33_nonPBR.fbx", "ch33"),
    ("Ch42_nonPBR.fbx", "ch42"),
]


def yup(v):
    # Blender Z-up -> Y-up: (x, y, z) -> (x, z, -y). Same convention as SMPL-X.
    return [v.x, v.z, -v.y]


for fname, slug in MODELS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(SRC, fname))
    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and o.find_armature() == arm]

    # Parents-first order: the engine walks the tree once and reads every
    # parent's pose before its children, so the index order is the contract.
    bones = list(arm.data.bones)
    depth = {}
    def depth_of(b):
        if b.name not in depth:
            depth[b.name] = 0 if b.parent is None else depth_of(b.parent) + 1
        return depth[b.name]
    bones.sort(key=lambda b: depth_of(b))
    index = {b.name: i for i, b in enumerate(bones)}
    mw = arm.matrix_world
    joints = [[round(c, 6) for c in yup(mw @ b.head_local)] for b in bones]
    parents = [index[b.parent.name] if b.parent else -1 for b in bones]
    joint_names = [b.name.rsplit(":", 1)[-1] for b in bones]

    def bone_index(name):
        for cand in (name, "mixamorig:" + name, name.removeprefix("mixamorig:")):
            if cand in index:
                return index[cand]
        return None

    vertices, faces, skin_index, skin_weight = [], [], [], []
    for obj in meshes:
        me = obj.data
        me.calc_loop_triangles()
        base = len(vertices)
        wm = obj.matrix_world
        groups = {g.index: bone_index(g.name) for g in obj.vertex_groups}
        for v in me.vertices:
            vertices.append([round(c, 5) for c in yup(wm @ v.co)])
            ws = sorted(
                ((groups[g.group], g.weight) for g in v.groups if groups.get(g.group) is not None),
                key=lambda t: -t[1],
            )[:4]
            total = sum(w for _, w in ws) or 1.0
            skin_index += [j for j, _ in ws] + [0] * (4 - len(ws))
            skin_weight += [round(w / total, 4) for _, w in ws] + [0.0] * (4 - len(ws))
        for tri in me.loop_triangles:
            faces += [base + i for i in tri.vertices]

    data = {
        "source": f"mixamo/{fname}",
        "blender": bpy.app.version_string,
        "units": "meters",
        "up": "Y",
        "joint_names": joint_names,
        "parents": parents,
        "joints": joints,
        "vertices": vertices,
        "faces": faces,
        "skin_index": skin_index,
        "skin_weight": skin_weight,
    }
    path = os.path.join(OUT, f"mixamo-{slug}.json")
    with open(path, "w") as f:
        json.dump(data, f, separators=(",", ":"))
    print("WROTE", path, len(vertices), "verts", len(faces) // 3, "tris", len(bones), "bones")
