# Headless: create Rigify's human meta-rig, generate the full rig, dump DEF bones.
# ORG and DEF hierarchies are parallel, so limbs have no DEF ancestor: those
# attach to the nearest DEF point in space, skipping anything that would close
# a cycle (spine/pelvis sit at the same point). The spine is the root.
import bpy, json, os

bpy.ops.preferences.addon_enable(module="rigify")
bpy.ops.object.armature_human_metarig_add()
metarig = bpy.context.object
metarig.name = "metarig"

bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.object.mode_set(mode="OBJECT")
bpy.ops.pose.rigify_generate()

rig = bpy.context.object
deform = [b for b in rig.data.bones if b.name.startswith("DEF-")]
names = {b.name for b in deform}
short = lambda n: n.removeprefix("DEF-")

def def_parent(b):
    p = b.parent
    while p and p.name not in names:
        p = p.parent
    return p

assigned = {}
def chain(name):
    seen = []
    while name and name not in seen:
        seen.append(name)
        name = assigned.get(name)
    return seen

# ORG and DEF hierarchies are parallel, so these have no DEF ancestor. Anchor
# them anatomically instead of by distance, which pairs L/R at the same point.
ANCHORS = {
    "pelvis.L": "spine", "pelvis.R": "spine",
    "thigh.L": "spine", "thigh.R": "spine",
    "shoulder.L": "spine.003", "shoulder.R": "spine.003",
    "upper_arm.L": "shoulder.L", "upper_arm.R": "shoulder.R",
    "breast.L": "spine.002", "breast.R": "spine.002",
}

bones = []
for b in sorted(deform, key=lambda x: x.name):
    me = short(b.name)
    p = def_parent(b)
    if p is None and me != "spine":
        if me in ANCHORS:
            p = rig.data.bones["DEF-" + ANCHORS[me]]
        else:
            cands = sorted((o for o in deform if o != b),
                           key=lambda o: (o.head_local - b.head_local).length)
            p = next((o for o in cands if me not in chain(short(o.name))), None)
    assigned[me] = short(p.name) if p else None
    bones.append({
        "name": me,
        "parent": short(p.name) if p else None,
        "head": [round(v, 6) for v in b.head_local],
        "tail": [round(v, 6) for v in b.tail_local],
    })

# Repair any leftover cycle before the data leaves Blender: reattach to the
# trunk. A skeleton that cannot be walked from the root is not exported.
by = {b["name"]: b for b in bones}
def in_cycle(b):
    seen = set(); n = b["name"]
    while n and n in by:
        if n in seen: return True
        seen.add(n); n = by[n]["parent"]
    return False
for b in bones:
    if in_cycle(b):
        b["parent"] = "spine"
cycles = sum(in_cycle(b) for b in bones)
print("VALIDATE cycles:", cycles)

# Prune points coincident with their parent: they carry no position and would
# read as zero-length bones. Children keep the chain through the grandparent.
by = {b["name"]: b for b in bones}
keep = []
for b in bones:
    p = by.get(b["parent"])
    if p and all(abs(x - y) < 1e-9 for x, y in zip(b["head"], p["head"])):
        for c in bones:
            if c["parent"] == b["name"]:
                c["parent"] = b["parent"]
        continue
    keep.append(b)
print("VALIDATE pruned:", len(bones) - len(keep))
bones = keep

out = "/Users/s3nik/Desktop/breaking-GDF-plate/apps/studio/src/assets/rigify-human.json"
os.makedirs(os.path.dirname(out), exist_ok=True)
with open(out, "w") as f:
    json.dump({"source": "rigify", "blender": bpy.app.version_string, "units": "meters", "up": "Z", "joints": bones}, f)
print("WROTE", out, len(bones), "deform bones")
