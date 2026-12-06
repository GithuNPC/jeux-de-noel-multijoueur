"""
Générateur d'assets 3D (.glb) pour « La Toupie de Noël » via Blender 5.3 headless.
Usage :
  blender --background --python scripts/blender/generate_assets.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "public", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth(obj):
    if obj.type == "MESH" and obj.data:
        mesh = obj.data
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.update()


def make_material(
    name,
    color,
    roughness=0.5,
    metallic=0.0,
    emission=None,
    emission_strength=0.0,
    coat=0.0,
    reuse=True,
):
    if reuse and name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        if "Base Color" in bsdf.inputs:
            bsdf.inputs["Base Color"].default_value = (*color[:3], 1.0)
        if "Roughness" in bsdf.inputs:
            bsdf.inputs["Roughness"].default_value = roughness
        if "Metallic" in bsdf.inputs:
            bsdf.inputs["Metallic"].default_value = metallic
        if "Coat Weight" in bsdf.inputs and coat > 0:
            bsdf.inputs["Coat Weight"].default_value = coat
        if "Coat Roughness" in bsdf.inputs and coat > 0:
            bsdf.inputs["Coat Roughness"].default_value = 0.08
        if emission is not None and emission_strength > 0:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emission[:3], 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_uv_sphere(name, radius, loc=(0, 0, 0), scale=(1, 1, 1), segs=18, rings=12, mat=None, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    if smooth:
        set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_cube(name, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.0, mat=None, smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_cylinder(
    name,
    radius=0.5,
    depth=1.0,
    loc=(0, 0, 0),
    rot=(0, 0, 0),
    verts=16,
    bevel=0.0,
    mat=None,
    smooth=True,
):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if bevel > 0:
        mod = obj.modifiers.new(name="Bevel", type="BEVEL")
        mod.width = bevel
        mod.segments = 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if smooth:
        set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_cone(name, r1=0.5, r2=0.0, depth=1.0, loc=(0, 0, 0), rot=(0, 0, 0), verts=16, mat=None, smooth=True):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    if smooth:
        set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_torus(name, major_r=0.3, minor_r=0.08, loc=(0, 0, 0), rot=(0, 0, 0), mat=None):
    bpy.ops.mesh.primitive_torus_add(
        major_segments=20, minor_segments=10, major_radius=major_r, minor_radius=minor_r, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_capsule(name, radius=0.09, length=0.35, origin_top=False, loc=(0, 0, 0), rot=(0, 0, 0), mat=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=radius)
    for v in bm.verts:
        if v.co.z > 0:
            v.co.z += length * 0.5
        else:
            v.co.z -= length * 0.5
    if origin_top:
        shift = -(length * 0.5 + radius * 0.25)
        for v in bm.verts:
            v.co.z += shift
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def export_glb(filename, objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
    )
    size_kb = os.path.getsize(path) / 1024.0
    print(f"[Blender] Exported {filename} ({size_kb:.1f} KB)")


# ---------------------------------------------------------------------------
# 1. CHALET ALPIN ILLUMINÉ
# ---------------------------------------------------------------------------
def build_chalet():
    reset_scene()
    objs = []
    wood_dark = make_material("Wood_Dark", (0.28, 0.14, 0.06), roughness=0.78)
    wood_log = make_material("Wood_Log", (0.45, 0.24, 0.10), roughness=0.72)
    stone = make_material("Stone", (0.38, 0.42, 0.48), roughness=0.88)
    snow = make_material("Snow", (0.93, 0.96, 1.0), roughness=0.52, coat=0.18)
    glow = make_material("Window_Glow", (1.0, 0.78, 0.25), roughness=0.2, emission=(1.0, 0.68, 0.15), emission_strength=3.2)
    red_festive = make_material("Red_Festive", (0.85, 0.08, 0.12), roughness=0.35, coat=0.3)
    green_pine = make_material("Green_Pine", (0.08, 0.34, 0.15), roughness=0.7)
    ice = make_material("Icicle", (0.72, 0.92, 1.0), roughness=0.1, coat=0.9)

    # Socle pierre
    objs.append(add_cube("Base", (3.6, 3.0, 0.32), loc=(0, 0, 0.16), bevel=0.05, mat=stone))
    # Murs bois en rondins superposés
    for i in range(6):
        z = 0.46 + i * 0.28
        objs.append(add_cube(f"Log_{i}", (3.25, 2.65, 0.26), loc=(0, 0, z), bevel=0.045, mat=wood_log))

    # Poutres d'angle
    for sx in (-1.58, 1.58):
        for sy in (-1.28, 1.28):
            objs.append(add_cylinder(f"Beam_{sx}_{sy}", 0.12, 1.9, loc=(sx, sy, 1.15), verts=10, mat=wood_dark))

    # Pignon triangulaire + toit double pente enneigé
    objs.append(add_cone("Roof_Wood", r1=2.65, r2=0.0, depth=1.55, loc=(0, 0, 2.72), rot=(0, 0, math.pi / 4), verts=4, mat=wood_dark, smooth=False))
    objs.append(add_cone("Roof_Snow", r1=2.76, r2=0.05, depth=1.55, loc=(0, 0, 2.86), rot=(0, 0, math.pi / 4), verts=4, mat=snow, smooth=True))

    # Cheminée pierre + chapeau de neige
    objs.append(add_cube("Chimney", (0.52, 0.52, 1.4), loc=(0.95, 0.55, 2.85), bevel=0.04, mat=stone))
    objs.append(add_cube("Chimney_Snow", (0.62, 0.62, 0.14), loc=(0.95, 0.55, 3.58), bevel=0.05, mat=snow, smooth=True))

    # Porte avant (-Y est l'avant) + couronne de Noël
    objs.append(add_cube("Door_Frame", (0.82, 0.12, 1.35), loc=(0, -1.32, 0.96), bevel=0.03, mat=wood_dark))
    objs.append(add_torus("Door_Wreath", 0.22, 0.06, loc=(0, -1.40, 1.22), rot=(math.pi / 2, 0, 0), mat=green_pine))
    objs.append(add_uv_sphere("Wreath_Bow", 0.065, loc=(0, -1.44, 1.01), mat=red_festive))

    # Fenêtres lumineuses (avant et côtés)
    for fx in (-0.98, 0.98):
        objs.append(add_cube(f"Win_F_{fx}", (0.58, 0.1, 0.58), loc=(fx, -1.33, 1.25), bevel=0.02, mat=glow))
        objs.append(add_cube(f"Win_Frame_{fx}", (0.66, 0.08, 0.08), loc=(fx, -1.34, 1.25), mat=wood_dark))
        objs.append(add_cube(f"Win_FrameV_{fx}", (0.08, 0.08, 0.66), loc=(fx, -1.34, 1.25), mat=wood_dark))

    for sx in (-1.64, 1.64):
        objs.append(add_cube(f"Win_Side_{sx}", (0.1, 0.72, 0.6), loc=(sx, 0, 1.25), bevel=0.02, mat=glow))

    # Stalactites sous l'avant-toit
    for ix in (-1.4, -0.7, 0.0, 0.7, 1.4):
        objs.append(add_cone(f"Icicle_{ix}", 0.055, 0.005, 0.28, loc=(ix, -1.85, 2.0), rot=(math.pi, 0, 0), verts=8, mat=ice))

    export_glb("chalet.glb", objs)


# ---------------------------------------------------------------------------
# 2. SAPIN DE NOËL ENNEIGÉ & DÉCORÉ
# ---------------------------------------------------------------------------
def build_pine_tree():
    reset_scene()
    objs = []
    trunk_mat = make_material("Trunk", (0.32, 0.16, 0.06), roughness=0.85)
    pine_mat = make_material("Pine_Green", (0.07, 0.30, 0.14), roughness=0.72)
    snow_mat = make_material("Snow", (0.94, 0.97, 1.0), roughness=0.5, coat=0.15)
    gold_mat = make_material("Gold", (1.0, 0.80, 0.25), roughness=0.2, metallic=0.8, emission=(1.0, 0.7, 0.1), emission_strength=1.2)
    orn_colors = [
        ("Orn_Red", (0.92, 0.12, 0.18)),
        ("Orn_Blue", (0.15, 0.55, 0.95)),
        ("Orn_Pink", (0.95, 0.32, 0.68)),
        ("Orn_Gold", (1.0, 0.78, 0.18)),
    ]
    orn_mats = [
        make_material(n, c, roughness=0.14, metallic=0.55, coat=0.85, emission=c, emission_strength=0.35)
        for n, c in orn_colors
    ]

    objs.append(add_cylinder("Trunk", 0.26, 0.95, loc=(0, 0, 0.45), verts=12, mat=trunk_mat))

    tiers = [
        (1.38, 1.35, 1.25),
        (1.12, 1.15, 1.92),
        (0.86, 0.95, 2.52),
        (0.60, 0.78, 3.04),
        (0.36, 0.58, 3.48),
    ]
    for idx, (r, h, z) in enumerate(tiers):
        cone = add_cone(f"Tier_{idx}", r, 0.08, h, loc=(0, 0, z), verts=14, mat=pine_mat)
        objs.append(cone)
        snow_cap = add_cone(f"SnowCap_{idx}", r * 0.76, 0.04, h * 0.48, loc=(0, 0, z + h * 0.26), verts=14, mat=snow_mat)
        objs.append(snow_cap)

        # Boules autour de chaque étage
        if idx < 4:
            count = 5 - idx
            for b in range(count):
                a = (b / count) * math.pi * 2 + idx * 0.6
                bx = math.cos(a) * (r * 0.82)
                by = math.sin(a) * (r * 0.82)
                bz = z - h * 0.32
                objs.append(add_uv_sphere(f"Ball_{idx}_{b}", 0.105, loc=(bx, by, bz), segs=12, rings=8, mat=orn_mats[(idx + b) % len(orn_mats)]))

    # Étoile au sommet
    objs.append(add_cone("Star_A", 0.22, 0.0, 0.34, loc=(0, 0, 3.92), verts=4, mat=gold_mat, smooth=False))
    objs.append(add_cone("Star_B", 0.22, 0.0, 0.34, loc=(0, 0, 3.92), rot=(math.pi, 0, math.pi / 4), verts=4, mat=gold_mat, smooth=False))

    export_glb("pine_tree.glb", objs)


# ---------------------------------------------------------------------------
# 3. BONHOMME DE NEIGE DE DÉCOR
# ---------------------------------------------------------------------------
def build_snowman_prop():
    reset_scene()
    objs = []
    snow = make_material("Snow", (0.94, 0.97, 1.0), roughness=0.48, coat=0.2)
    coal = make_material("Coal", (0.08, 0.09, 0.12), roughness=0.6)
    carrot = make_material("Carrot", (0.98, 0.45, 0.04), roughness=0.45)
    scarf = make_material("Scarf_Red", (0.88, 0.12, 0.18), roughness=0.55)
    hat = make_material("TopHat", (0.10, 0.12, 0.18), roughness=0.45)
    gold = make_material("Gold", (1.0, 0.78, 0.2), roughness=0.25, metallic=0.7)
    twig = make_material("Twig", (0.34, 0.18, 0.08), roughness=0.85)

    objs.append(add_uv_sphere("Base", 0.58, loc=(0, 0, 0.52), scale=(1.05, 1.05, 0.92), mat=snow))
    objs.append(add_uv_sphere("Mid", 0.42, loc=(0, 0, 1.24), scale=(1.02, 1.02, 0.95), mat=snow))
    objs.append(add_uv_sphere("Head", 0.30, loc=(0, 0, 1.82), mat=snow))

    # Boutons
    for bz in (1.12, 1.30, 1.46):
        objs.append(add_uv_sphere(f"Btn_{bz}", 0.045, loc=(0, -0.40, bz), segs=10, rings=8, mat=coal))

    # Yeux et nez carotte vers -Y
    objs.append(add_uv_sphere("EyeL", 0.038, loc=(-0.10, -0.26, 1.88), segs=10, rings=8, mat=coal))
    objs.append(add_uv_sphere("EyeR", 0.038, loc=(0.10, -0.26, 1.88), segs=10, rings=8, mat=coal))
    objs.append(add_cone("Nose", 0.055, 0.008, 0.28, loc=(0, -0.41, 1.80), rot=(math.pi / 2, 0, 0), verts=10, mat=carrot))

    # Écharpe
    objs.append(add_torus("ScarfRing", 0.27, 0.07, loc=(0, 0, 1.54), mat=scarf))
    objs.append(add_capsule("ScarfTail", 0.06, 0.28, loc=(0.16, -0.24, 1.38), rot=(0.25, 0.2, 0), mat=scarf))

    # Chapeau haut-de-forme
    objs.append(add_cylinder("HatBrim", 0.36, 0.05, loc=(0, 0, 2.08), verts=20, bevel=0.015, mat=hat))
    objs.append(add_cylinder("HatCrown", 0.23, 0.34, loc=(0, 0, 2.25), verts=20, bevel=0.02, mat=hat))
    objs.append(add_cylinder("HatBand", 0.24, 0.06, loc=(0, 0, 2.13), verts=20, mat=gold))

    # Bras branches
    objs.append(add_cylinder("TwigL", 0.032, 0.55, loc=(-0.56, 0, 1.38), rot=(0, -0.95, 0), verts=8, mat=twig))
    objs.append(add_cylinder("TwigR", 0.032, 0.55, loc=(0.56, 0, 1.38), rot=(0, 0.95, 0), verts=8, mat=twig))

    export_glb("snowman_prop.glb", objs)


# ---------------------------------------------------------------------------
# 4. GRAND POTEAU CENTRAL EN SUCRE D'ORGE
# ---------------------------------------------------------------------------
def build_candy_pole():
    reset_scene()
    objs = []
    wood = make_material("Wood_Base", (0.35, 0.18, 0.08), roughness=0.65)
    brass = make_material("Brass", (0.95, 0.74, 0.22), roughness=0.22, metallic=0.85)
    white_candy = make_material("Candy_White", (0.98, 0.98, 1.0), roughness=0.22, coat=0.75)
    red_candy = make_material("Candy_Red", (0.90, 0.08, 0.14), roughness=0.22, coat=0.75)
    green_pine = make_material("Pine", (0.08, 0.35, 0.16), roughness=0.7)
    star_gold = make_material("Star_Gold", (1.0, 0.84, 0.22), roughness=0.15, metallic=0.85, emission=(1.0, 0.76, 0.15), emission_strength=2.2)

    # Socle octogonal + collerettes dorées
    objs.append(add_cylinder("BaseOct", 1.28, 0.36, loc=(0, 0, 0.18), verts=8, bevel=0.04, mat=wood))
    objs.append(add_cylinder("BaseBrass", 1.02, 0.22, loc=(0, 0, 0.44), verts=24, bevel=0.03, mat=brass))
    objs.append(add_cylinder("CorePole", 0.40, 3.6, loc=(0, 0, 2.2), verts=24, mat=white_candy))

    # Anneaux mécaniques des 2 barres
    objs.append(add_cylinder("HubLow", 0.54, 0.22, loc=(0, 0, 0.48), verts=24, bevel=0.03, mat=brass))
    objs.append(add_cylinder("HubHigh", 0.54, 0.22, loc=(0, 0, 1.48), verts=24, bevel=0.03, mat=brass))

    # Spirale rouge 3D en relief (2 brins enroulés)
    for strand in (0.0, math.pi):
        curve_data = bpy.data.curves.new(f"Spiral_{strand}", type="CURVE")
        curve_data.dimensions = "3D"
        curve_data.bevel_depth = 0.075
        curve_data.bevel_resolution = 4
        spline = curve_data.splines.new("POLY")
        steps = 48
        spline.points.add(steps - 1)
        for i in range(steps):
            t = i / (steps - 1)
            ang = strand + t * math.pi * 6.0
            z = 0.58 + t * 3.15
            r = 0.395
            spline.points[i].co = (math.cos(ang) * r, math.sin(ang) * r, z, 1.0)
        curve_obj = bpy.data.objects.new(f"CandySpiral_{strand}", curve_data)
        bpy.context.collection.objects.link(curve_obj)
        assign_mat(curve_obj, red_candy)
        objs.append(curve_obj)

    # Couronne décorative en haut du fût
    objs.append(add_torus("TopWreath", 0.48, 0.11, loc=(0, 0, 3.72), mat=green_pine))
    objs.append(add_cylinder("TopCap", 0.44, 0.16, loc=(0, 0, 3.92), verts=20, bevel=0.03, mat=brass))

    # Étoile sommitale nommée Star_Top (jointe en 1 objet)
    s1 = add_cone("Star_Top", 0.62, 0.0, 0.85, loc=(0, 0, 4.45), verts=4, mat=star_gold, smooth=False)
    s2 = add_cone("Star_Top_B", 0.62, 0.0, 0.85, loc=(0, 0, 4.45), rot=(math.pi, 0, math.pi / 4), verts=4, mat=star_gold, smooth=False)
    bpy.ops.object.select_all(action="DESELECT")
    s1.select_set(True)
    s2.select_set(True)
    bpy.context.view_layer.objects.active = s1
    bpy.ops.object.join()
    objs.append(s1)

    export_glb("candy_pole.glb", objs)


# ---------------------------------------------------------------------------
# 5. POTEAU DE BARRIÈRE ENNEIGÉ
# ---------------------------------------------------------------------------
def build_fence_post():
    reset_scene()
    objs = []
    wood = make_material("Wood", (0.40, 0.22, 0.10), roughness=0.78)
    snow = make_material("Snow", (0.94, 0.97, 1.0), roughness=0.52, coat=0.15)
    brass = make_material("Brass", (0.95, 0.75, 0.22), roughness=0.25, metallic=0.8)

    objs.append(add_cylinder("Post", 0.16, 1.08, loc=(0, 0, 0.54), verts=10, bevel=0.025, mat=wood))
    objs.append(add_cylinder("Collar", 0.18, 0.08, loc=(0, 0, 0.96), verts=12, mat=brass))
    objs.append(add_uv_sphere("SnowCap", 0.21, loc=(0, 0, 1.09), scale=(1.0, 1.0, 0.58), segs=14, rings=10, mat=snow))

    export_glb("fence_post.glb", objs)


# ---------------------------------------------------------------------------
# 6. LES 6 AVATARS 3D CARTOON SCULPTÉS
# ---------------------------------------------------------------------------
def build_avatar(char_id):
    reset_scene()
    objs = []

    mat_hat = make_material("Mat_Hat", (0.90, 0.15, 0.22), roughness=0.42, coat=0.15, reuse=False)
    mat_scarf = make_material("Mat_Scarf", (0.15, 0.75, 0.65), roughness=0.55, reuse=False)
    skin = make_material("Skin", (1.0, 0.82, 0.72), roughness=0.52)
    white = make_material("White", (0.96, 0.97, 1.0), roughness=0.42)
    dark = make_material("Dark", (0.09, 0.12, 0.20), roughness=0.45)
    gold = make_material("Gold", (1.0, 0.80, 0.24), roughness=0.22, metallic=0.75)

    if char_id == "elf":
        body_mat = make_material("Elf_Suit", (0.12, 0.58, 0.24), roughness=0.52)
        head_mat = skin
    elif char_id == "santa":
        body_mat = make_material("Santa_Suit", (0.85, 0.05, 0.14), roughness=0.5)
        head_mat = skin
    elif char_id == "reindeer":
        body_mat = make_material("Reindeer_Body", (0.54, 0.34, 0.18), roughness=0.6)
        head_mat = make_material("Reindeer_Head", (0.64, 0.42, 0.25), roughness=0.58)
    elif char_id == "gingerbread":
        body_mat = make_material("Ginger", (0.70, 0.38, 0.16), roughness=0.62)
        head_mat = body_mat
    elif char_id == "snowman":
        body_mat = make_material("Snow_Body", (0.94, 0.97, 1.0), roughness=0.48, coat=0.2)
        head_mat = body_mat
    else:  # penguin
        body_mat = make_material("Penguin", (0.10, 0.16, 0.28), roughness=0.38, coat=0.25)
        head_mat = body_mat

    # Patins glacés (lames métalliques + bottines)
    blade_mat = make_material("Blade", (0.85, 0.92, 1.0), roughness=0.12, metallic=0.95)
    for sx in (-0.16, 0.16):
        objs.append(add_cube(f"Blade_{sx}", (0.04, 0.34, 0.05), loc=(sx, -0.02, 0.025), bevel=0.01, mat=blade_mat))
        objs.append(add_cube(f"Boot_{sx}", (0.16, 0.28, 0.14), loc=(sx, -0.02, 0.11), bevel=0.04, mat=dark, smooth=True))

    # Torse
    if char_id == "snowman":
        objs.append(add_uv_sphere("Torso", 0.39, loc=(0, 0, 0.50), scale=(1.0, 1.0, 0.95), mat=body_mat))
    else:
        objs.append(add_cone("Torso", 0.36, 0.27, 0.72, loc=(0, 0, 0.52), verts=20, mat=body_mat))
        objs.append(add_uv_sphere("TorsoBottom", 0.34, loc=(0, 0, 0.24), scale=(1.0, 1.0, 0.52), mat=body_mat))

    # Détails du torse
    if char_id == "santa":
        objs.append(add_cylinder("Belt", 0.345, 0.12, loc=(0, 0, 0.42), verts=20, mat=dark))
        objs.append(add_cube("Buckle", (0.16, 0.08, 0.14), loc=(0, -0.33, 0.42), bevel=0.015, mat=gold))
        objs.append(add_torus("FurTrim", 0.35, 0.06, loc=(0, 0, 0.22), mat=white))
    elif char_id == "elf":
        objs.append(add_cylinder("ElfBelt", 0.33, 0.10, loc=(0, 0, 0.44), verts=20, mat=dark))
        objs.append(add_cube("ElfBuckle", (0.14, 0.08, 0.12), loc=(0, -0.31, 0.44), bevel=0.015, mat=gold))
    elif char_id == "penguin":
        objs.append(add_uv_sphere("Belly", 0.27, loc=(0, -0.17, 0.48), scale=(0.92, 0.62, 1.15), mat=white))
    elif char_id in ("gingerbread", "snowman"):
        candy_r = make_material("CandyBtnR", (0.92, 0.12, 0.20), roughness=0.25, coat=0.6)
        candy_g = make_material("CandyBtnG", (0.12, 0.80, 0.68), roughness=0.25, coat=0.6)
        b_mat1 = dark if char_id == "snowman" else candy_r
        b_mat2 = dark if char_id == "snowman" else candy_g
        objs.append(add_uv_sphere("Btn1", 0.052, loc=(0, -0.35, 0.58), segs=10, rings=8, mat=b_mat1))
        objs.append(add_uv_sphere("Btn2", 0.052, loc=(0, -0.36, 0.41), segs=10, rings=8, mat=b_mat2))

    # Bras nommés Arm_L et Arm_R (origine à l'épaule)
    arm_l = add_capsule("Arm_L", radius=0.085, length=0.30, origin_top=True, loc=(-0.35, 0, 0.78), rot=(0, -0.4, 0), mat=body_mat)
    arm_r = add_capsule("Arm_R", radius=0.085, length=0.30, origin_top=True, loc=(0.35, 0, 0.78), rot=(0, 0.4, 0), mat=body_mat)
    objs.extend([arm_l, arm_r])

    # Écharpe (Mat_Scarf)
    objs.append(add_torus("ScarfRing", 0.25, 0.075, loc=(0, 0, 0.86), mat=mat_scarf))
    objs.append(add_capsule("ScarfTail", 0.06, 0.24, loc=(0.17, -0.22, 0.68), rot=(0.25, 0.2, 0), mat=mat_scarf))

    # Tête
    objs.append(add_uv_sphere("Head", 0.32, loc=(0, 0, 1.16), segs=22, rings=16, mat=head_mat))

    # Yeux orientés vers -Y (+Z après export Y-up)
    for ex in (-0.11, 0.11):
        objs.append(add_uv_sphere(f"Eye_{ex}", 0.044, loc=(ex, -0.28, 1.21), segs=10, rings=8, mat=dark))
        objs.append(add_uv_sphere(f"EyeHi_{ex}", 0.016, loc=(ex + 0.012, -0.315, 1.228), segs=8, rings=6, mat=white))

    # Détails du visage selon personnage
    if char_id == "santa":
        objs.append(add_uv_sphere("Beard", 0.26, loc=(0, -0.15, 1.00), scale=(1.05, 0.75, 0.88), mat=white))
        nose_m = make_material("SantaNose", (0.98, 0.36, 0.40), roughness=0.4)
        objs.append(add_uv_sphere("Nose", 0.056, loc=(0, -0.32, 1.14), segs=10, rings=8, mat=nose_m))
    elif char_id == "reindeer":
        snout_m = make_material("Snout", (0.90, 0.78, 0.66), roughness=0.6)
        red_nose = make_material("RedNose", (0.95, 0.08, 0.16), roughness=0.18, coat=0.7, emission=(1.0, 0.1, 0.15), emission_strength=1.4)
        antler_m = make_material("Antler", (0.35, 0.18, 0.06), roughness=0.75)
        objs.append(add_uv_sphere("Snout", 0.14, loc=(0, -0.26, 1.09), scale=(1.2, 0.9, 0.82), mat=snout_m))
        objs.append(add_uv_sphere("RedNose", 0.072, loc=(0, -0.38, 1.13), segs=12, rings=8, mat=red_nose))
        for ax in (-0.19, 0.19):
            sign = -1 if ax < 0 else 1
            objs.append(add_cylinder(f"AntlerMain_{ax}", 0.03, 0.38, loc=(ax, 0, 1.50), rot=(0, sign * -0.45, 0), verts=8, mat=antler_m))
            objs.append(add_cylinder(f"AntlerSub_{ax}", 0.022, 0.18, loc=(ax + sign * 0.08, 0, 1.58), rot=(0, sign * 0.35, 0), verts=8, mat=antler_m))
    elif char_id == "snowman":
        carrot = make_material("Carrot", (0.98, 0.48, 0.04), roughness=0.45)
        objs.append(add_cone("CarrotNose", 0.052, 0.008, 0.24, loc=(0, -0.38, 1.14), rot=(math.pi / 2, 0, 0), verts=10, mat=carrot))
    elif char_id == "penguin":
        beak_m = make_material("Beak", (1.0, 0.68, 0.04), roughness=0.38)
        objs.append(add_uv_sphere("FaceMask", 0.25, loc=(0, -0.17, 1.14), scale=(0.95, 0.55, 0.92), mat=white))
        objs.append(add_cone("Beak", 0.078, 0.01, 0.17, loc=(0, -0.35, 1.11), rot=(math.pi / 2, 0, 0), verts=10, mat=beak_m))
    elif char_id == "elf":
        for sx in (-0.34, 0.34):
            sign = -1 if sx < 0 else 1
            objs.append(add_cone(f"Ear_{sx}", 0.065, 0.0, 0.22, loc=(sx, 0, 1.19), rot=(0, sign * 1.15, 0), verts=10, mat=skin))

    # Chapeau personnalisé (Mat_Hat)
    if char_id == "snowman":
        objs.append(add_cylinder("HatBrim", 0.34, 0.05, loc=(0, 0, 1.43), verts=20, bevel=0.015, mat=mat_hat))
        objs.append(add_cylinder("HatCrown", 0.22, 0.32, loc=(0, 0, 1.59), verts=20, bevel=0.02, mat=mat_hat))
        objs.append(add_cylinder("HatBand", 0.23, 0.06, loc=(0, 0, 1.48), verts=20, mat=gold))
    else:
        objs.append(add_torus("HatRim", 0.28, 0.068, loc=(0, 0, 1.38), mat=white))
        objs.append(add_cone("HatCone", 0.28, 0.03, 0.48, loc=(0, 0.03, 1.61), rot=(0.15, 0, 0), verts=20, mat=mat_hat))
        pom_mat = gold if char_id == "elf" else white
        objs.append(add_uv_sphere("HatPom", 0.075, loc=(0, 0.09, 1.84), segs=12, rings=8, mat=pom_mat))

    export_glb(f"avatar_{char_id}.glb", objs)


def main():
    build_chalet()
    build_pine_tree()
    build_snowman_prop()
    build_candy_pole()
    build_fence_post()
    for char_id in ("elf", "santa", "reindeer", "gingerbread", "snowman", "penguin"):
        build_avatar(char_id)
    print("[Blender] Tous les assets 3D ont été générés avec succès.")


if __name__ == "__main__":
    main()
