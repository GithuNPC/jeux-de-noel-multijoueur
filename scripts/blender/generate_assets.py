"""
Générateur d'assets 3D stylisés haute qualité (.glb) pour « La Toupie de Noël » via Blender 5.3.
Usage :
  blender --background --python scripts/blender/generate_assets.py
"""

import math
import os
import bpy
import bmesh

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
    if not mat.use_nodes:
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
            bsdf.inputs["Coat Roughness"].default_value = 0.06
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


def add_uv_sphere(name, radius, loc=(0, 0, 0), scale=(1, 1, 1), segs=20, rings=14, mat=None, smooth=True):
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
    verts=18,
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


def add_cone(name, r1=0.5, r2=0.0, depth=1.0, loc=(0, 0, 0), rot=(0, 0, 0), verts=18, mat=None, smooth=True):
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
        major_segments=22, minor_segments=12, major_radius=major_r, minor_radius=minor_r, location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_capsule(name, radius=0.09, length=0.32, origin_top=False, loc=(0, 0, 0), rot=(0, 0, 0), mat=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=radius)
    for v in bm.verts:
        if v.co.z > 0:
            v.co.z += length * 0.5
        else:
            v.co.z -= length * 0.5
    if origin_top:
        shift = -(length * 0.5 + radius * 0.2)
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


def create_five_point_star(name, outer_r=0.45, inner_r=0.20, thickness=0.14, loc=(0, 0, 0), mat=None):
    bm = bmesh.new()
    front_ring = []
    back_ring = []
    center_front = bm.verts.new((0, -thickness, 0))
    center_back = bm.verts.new((0, thickness, 0))

    for i in range(10):
        ang = math.pi / 2 + i * (math.pi / 5)
        r = outer_r if i % 2 == 0 else inner_r
        x = math.cos(ang) * r
        z = math.sin(ang) * r
        front_ring.append(bm.verts.new((x, -thickness * 0.25, z)))
        back_ring.append(bm.verts.new((x, thickness * 0.25, z)))

    for i in range(10):
        ni = (i + 1) % 10
        bm.faces.new((center_front, front_ring[i], front_ring[ni]))
        bm.faces.new((center_back, back_ring[ni], back_ring[i]))
        bm.faces.new((front_ring[i], back_ring[i], back_ring[ni], front_ring[ni]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    if mat:
        assign_mat(obj, mat)
    return obj


def create_scalloped_bough_layer(name, radius, height, lobes=9, droop=0.18, loc=(0, 0, 0), mat=None):
    bm = bmesh.new()
    rings = 5
    segs = lobes * 4
    ring_verts = []

    for r_idx in range(rings):
        t = r_idx / (rings - 1)  # 0 = sommet, 1 = bord bas
        cur_r = 0.04 + t * radius
        cur_z = height * (1.0 - t)
        row = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2
            lobe_wave = 0.5 + 0.5 * math.cos(a * lobes)
            radial_scale = 1.0 + t * (0.28 * lobe_wave - 0.12)
            z_drop = -t * t * droop * lobe_wave
            row.append(
                bm.verts.new((math.cos(a) * cur_r * radial_scale, math.sin(a) * cur_r * radial_scale, cur_z + z_drop))
            )
        ring_verts.append(row)

    apex = bm.verts.new((0, 0, height + 0.06))
    for s in range(segs):
        ns = (s + 1) % segs
        bm.faces.new((apex, ring_verts[0][s], ring_verts[0][ns]))

    for r_idx in range(rings - 1):
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new(
                (ring_verts[r_idx][s], ring_verts[r_idx + 1][s], ring_verts[r_idx + 1][ns], ring_verts[r_idx][ns])
            )

    bottom_center = bm.verts.new((0, 0, 0.08))
    for s in range(segs):
        ns = (s + 1) % segs
        bm.faces.new((bottom_center, ring_verts[-1][ns], ring_verts[-1][s]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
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
# 1. CHALET STORYBOOK ILLUMINÉ
# ---------------------------------------------------------------------------
def build_chalet():
    reset_scene()
    objs = []
    wood_dark = make_material("Wood_Dark", (0.24, 0.12, 0.05), roughness=0.78)
    wood_log = make_material("Wood_Log", (0.46, 0.24, 0.10), roughness=0.70)
    stone = make_material("Stone", (0.36, 0.41, 0.48), roughness=0.86)
    snow = make_material("Snow", (0.94, 0.97, 1.0), roughness=0.45, coat=0.25)
    glow = make_material(
        "Window_Glow", (1.0, 0.80, 0.30), roughness=0.15, emission=(1.0, 0.72, 0.22), emission_strength=3.6
    )
    lantern_glow = make_material(
        "Lantern_Glow", (1.0, 0.86, 0.45), roughness=0.1, emission=(1.0, 0.78, 0.28), emission_strength=4.8
    )
    red_festive = make_material("Red_Festive", (0.86, 0.08, 0.14), roughness=0.32, coat=0.4)
    green_pine = make_material("Green_Pine", (0.07, 0.32, 0.14), roughness=0.68)
    ice = make_material("Icicle", (0.76, 0.94, 1.0), roughness=0.08, coat=0.95)
    brass = make_material("Brass", (0.95, 0.74, 0.22), roughness=0.22, metallic=0.85)

    # Soubassement pierre + pierres d'angle saillantes
    objs.append(add_cube("Base", (3.7, 3.1, 0.34), loc=(0, 0, 0.17), bevel=0.06, mat=stone))
    for i in range(7):
        t = -1.6 + i * 0.53
        objs.append(add_cube(f"CobbleF_{i}", (0.44, 0.22, 0.28), loc=(t, -1.52, 0.18), bevel=0.05, mat=stone))

    # Murs rondins avec débords aux angles
    for i in range(6):
        z = 0.48 + i * 0.28
        objs.append(add_cube(f"Log_{i}", (3.32, 2.72, 0.25), loc=(0, 0, z), bevel=0.05, mat=wood_log, smooth=True))

    for sx in (-1.62, 1.62):
        for sy in (-1.32, 1.32):
            objs.append(add_cylinder(f"Post_{sx}_{sy}", 0.14, 1.92, loc=(sx, sy, 1.18), verts=12, mat=wood_dark))

    # Toit double pente (deux pans inclinés + pignon)
    objs.append(
        add_cube(
            "Gable",
            (3.25, 2.65, 1.45),
            loc=(0, 0, 2.15),
            bevel=0.03,
            mat=wood_dark,
        )
    )
    objs[-1].scale = (1.0, 1.0, 0.01)  # remplacé par toit pyramide propre
    bpy.data.objects.remove(objs.pop(), do_unlink=True)

    objs.append(
        add_cone(
            "Roof_Wood",
            r1=2.75,
            r2=0.0,
            depth=1.65,
            loc=(0, 0, 2.75),
            rot=(0, 0, math.pi / 4),
            verts=4,
            mat=wood_dark,
            smooth=False,
        )
    )
    # Congère de neige épaisse et bombée sur le toit
    objs.append(
        add_cone(
            "Roof_Snow",
            r1=2.88,
            r2=0.14,
            depth=1.65,
            loc=(0, 0, 2.93),
            rot=(0, 0, math.pi / 4),
            verts=4,
            mat=snow,
            smooth=True,
        )
    )
    for b_idx, (bx, by) in enumerate([(-1.7, -1.7), (1.7, -1.7), (-1.7, 1.7), (1.7, 1.7), (0, -1.9), (0, 1.9)]):
        objs.append(add_uv_sphere(f"RoofDrift_{b_idx}", 0.36, loc=(bx, by, 2.12), scale=(1.4, 1.1, 0.55), mat=snow))

    # Cheminée en pierre + neige
    objs.append(add_cube("Chimney", (0.58, 0.58, 1.55), loc=(0.98, 0.58, 2.95), bevel=0.05, mat=stone))
    objs.append(add_uv_sphere("ChimneySnow", 0.44, loc=(0.98, 0.58, 3.74), scale=(1.0, 1.0, 0.42), mat=snow))

    # Porte + poignée laiton + couronne + lanterne porche
    objs.append(add_cube("Door", (0.86, 0.14, 1.42), loc=(0, -1.36, 0.98), bevel=0.04, mat=wood_dark))
    objs.append(add_uv_sphere("DoorKnob", 0.05, loc=(0.28, -1.45, 0.92), mat=brass))
    objs.append(add_torus("Door_Wreath", 0.24, 0.07, loc=(0, -1.45, 1.30), rot=(math.pi / 2, 0, 0), mat=green_pine))
    objs.append(add_uv_sphere("Wreath_Bow", 0.075, loc=(0, -1.49, 1.08), mat=red_festive))

    # Lanterne suspendue au-dessus de la porte
    objs.append(add_cube("LanternArm", (0.08, 0.36, 0.08), loc=(0, -1.55, 1.88), mat=wood_dark))
    objs.append(add_uv_sphere("PorchLantern", 0.13, loc=(0, -1.70, 1.72), scale=(0.85, 0.85, 1.25), mat=lantern_glow))

    # Fenêtres avant lumineuses + volets rouges + rebords enneigés
    for fx in (-1.04, 1.04):
        objs.append(add_cube(f"Win_{fx}", (0.62, 0.12, 0.62), loc=(fx, -1.36, 1.25), bevel=0.02, mat=glow))
        objs.append(add_cube(f"WinBarH_{fx}", (0.68, 0.08, 0.06), loc=(fx, -1.40, 1.25), mat=wood_dark))
        objs.append(add_cube(f"WinBarV_{fx}", (0.06, 0.08, 0.68), loc=(fx, -1.40, 1.25), mat=wood_dark))
        objs.append(add_cube(f"ShutterL_{fx}", (0.18, 0.08, 0.64), loc=(fx - 0.42, -1.38, 1.25), bevel=0.02, mat=red_festive))
        objs.append(add_cube(f"ShutterR_{fx}", (0.18, 0.08, 0.64), loc=(fx + 0.42, -1.38, 1.25), bevel=0.02, mat=red_festive))
        objs.append(add_uv_sphere(f"WinSnow_{fx}", 0.20, loc=(fx, -1.44, 0.92), scale=(2.1, 0.7, 0.45), mat=snow))

    for sx in (-1.68, 1.68):
        objs.append(add_cube(f"WinSide_{sx}", (0.12, 0.82, 0.64), loc=(sx, 0, 1.25), bevel=0.02, mat=glow))

    # Stalactites sous l'avant-toit
    for idx, ix in enumerate((-1.5, -0.9, -0.35, 0.35, 0.9, 1.5)):
        h = 0.24 + (idx % 2) * 0.12
        objs.append(add_cone(f"Icicle_{idx}", 0.06, 0.005, h, loc=(ix, -1.92, 2.02), rot=(math.pi, 0, 0), verts=8, mat=ice))

    export_glb("chalet.glb", objs)


# ---------------------------------------------------------------------------
# 2. SAPIN DE NOËL ORGANIQUE FESTONNÉ
# ---------------------------------------------------------------------------
def build_pine_tree():
    reset_scene()
    objs = []
    trunk_mat = make_material("Trunk", (0.30, 0.15, 0.06), roughness=0.85)
    pine_mat = make_material("Pine_Green", (0.06, 0.28, 0.13), roughness=0.70)
    snow_mat = make_material("Snow", (0.94, 0.97, 1.0), roughness=0.45, coat=0.22)
    gold_mat = make_material(
        "Gold_Star", (1.0, 0.82, 0.22), roughness=0.18, metallic=0.85, emission=(1.0, 0.75, 0.15), emission_strength=2.4
    )
    fairy_mat = make_material(
        "Fairy_Light", (1.0, 0.88, 0.55), roughness=0.1, emission=(1.0, 0.82, 0.32), emission_strength=3.8
    )
    orn_mats = [
        make_material("Orn_Red", (0.95, 0.10, 0.16), roughness=0.12, metallic=0.65, coat=0.9),
        make_material("Orn_Blue", (0.14, 0.58, 0.98), roughness=0.12, metallic=0.65, coat=0.9),
        make_material("Orn_Gold", (1.0, 0.78, 0.18), roughness=0.12, metallic=0.75, coat=0.9),
        make_material("Orn_Magenta", (0.95, 0.28, 0.72), roughness=0.12, metallic=0.65, coat=0.9),
    ]

    objs.append(add_cylinder("Trunk", 0.26, 1.0, loc=(0, 0, 0.45), verts=12, mat=trunk_mat))

    tiers = [
        (1.42, 1.15, 0.58, 9),
        (1.16, 1.02, 1.24, 9),
        (0.90, 0.90, 1.84, 8),
        (0.65, 0.76, 2.38, 7),
        (0.40, 0.62, 2.84, 6),
    ]
    for idx, (r, h, z, lobes) in enumerate(tiers):
        objs.append(
            create_scalloped_bough_layer(
                f"Bough_{idx}", radius=r, height=h, lobes=lobes, droop=0.22, loc=(0, 0, z), mat=pine_mat
            )
        )
        objs.append(
            create_scalloped_bough_layer(
                f"SnowLayer_{idx}",
                radius=r * 0.78,
                height=h * 0.62,
                lobes=lobes,
                droop=0.14,
                loc=(0, 0, z + h * 0.42),
                mat=snow_mat,
            )
        )
        if idx < 4:
            for b in range(lobes):
                a = (b / lobes) * math.pi * 2
                bx = math.cos(a) * (r * 0.94)
                by = math.sin(a) * (r * 0.94)
                bz = z + 0.04
                m = fairy_mat if b % 2 == 0 else orn_mats[(idx + b) % len(orn_mats)]
                rad = 0.065 if b % 2 == 0 else 0.10
                objs.append(add_uv_sphere(f"Deco_{idx}_{b}", rad, loc=(bx, by, bz), segs=12, rings=8, mat=m))

    objs.append(create_five_point_star("TreeStar", outer_r=0.30, inner_r=0.13, thickness=0.09, loc=(0, 0, 3.68), mat=gold_mat))
    export_glb("pine_tree.glb", objs)


# ---------------------------------------------------------------------------
# 3. LAMPADAIRE HIVERNAL VICTORIEN (NOUVEAU)
# ---------------------------------------------------------------------------
def build_lamppost():
    reset_scene()
    objs = []
    iron = make_material("CastIron", (0.10, 0.12, 0.16), roughness=0.45, metallic=0.65)
    brass = make_material("Brass", (0.95, 0.75, 0.24), roughness=0.22, metallic=0.85)
    snow = make_material("Snow", (0.94, 0.97, 1.0), roughness=0.48, coat=0.2)
    red = make_material("RibbonRed", (0.90, 0.08, 0.15), roughness=0.35, coat=0.4)
    glass_glow = make_material(
        "LampGlow", (1.0, 0.86, 0.42), roughness=0.1, emission=(1.0, 0.76, 0.24), emission_strength=4.6
    )

    objs.append(add_cylinder("LampBase", 0.34, 0.28, loc=(0, 0, 0.14), verts=10, bevel=0.03, mat=iron))
    objs.append(add_cylinder("LampBaseTier", 0.22, 0.32, loc=(0, 0, 0.42), verts=10, bevel=0.02, mat=iron))
    objs.append(add_cylinder("LampPole", 0.085, 2.35, loc=(0, 0, 1.65), verts=12, mat=iron))
    objs.append(add_cylinder("LampCollar", 0.13, 0.10, loc=(0, 0, 2.75), verts=12, mat=brass))
    objs.append(add_cube("CrossBar", (0.48, 0.06, 0.06), loc=(0, 0, 2.55), bevel=0.015, mat=iron))
    objs.append(add_torus("FestiveBow", 0.12, 0.035, loc=(0, -0.10, 2.40), mat=red))
    objs.append(add_cylinder("LampGlass", 0.24, 0.46, loc=(0, 0, 3.04), verts=6, mat=glass_glow, smooth=False))
    objs.append(add_cone("LampRoof", 0.34, 0.04, 0.26, loc=(0, 0, 3.38), verts=6, mat=iron, smooth=False))
    objs.append(add_uv_sphere("LampSnowCap", 0.24, loc=(0, 0, 3.46), scale=(1.1, 1.1, 0.48), mat=snow))
    objs.append(add_uv_sphere("LampFinial", 0.06, loc=(0, 0, 3.60), mat=brass))

    export_glb("lamppost.glb", objs)


# ---------------------------------------------------------------------------
# 4. GROUPE DE PAQUETS CADEAUX (NOUVEAU)
# ---------------------------------------------------------------------------
def build_gift_cluster():
    reset_scene()
    objs = []
    m_red = make_material("GiftRed", (0.88, 0.08, 0.16), roughness=0.35, coat=0.45)
    m_green = make_material("GiftGreen", (0.08, 0.62, 0.34), roughness=0.35, coat=0.45)
    m_blue = make_material("GiftBlue", (0.14, 0.46, 0.92), roughness=0.35, coat=0.45)
    m_gold = make_material("GiftGold", (1.0, 0.80, 0.22), roughness=0.18, metallic=0.82)
    m_white = make_material("GiftWhite", (0.98, 0.98, 1.0), roughness=0.30, coat=0.5)

    def add_gift(prefix, size, loc, rot_z, box_mat, rib_mat):
        w, d, h = size
        objs.append(add_cube(f"{prefix}_Box", (w, d, h), loc=(loc[0], loc[1], loc[2] + h * 0.5), rot=(0, 0, rot_z), bevel=0.03, mat=box_mat))
        objs.append(add_cube(f"{prefix}_Rib1", (w + 0.03, 0.09, h + 0.03), loc=(loc[0], loc[1], loc[2] + h * 0.5), rot=(0, 0, rot_z), bevel=0.01, mat=rib_mat))
        objs.append(add_cube(f"{prefix}_Rib2", (0.09, d + 0.03, h + 0.03), loc=(loc[0], loc[1], loc[2] + h * 0.5), rot=(0, 0, rot_z), bevel=0.01, mat=rib_mat))
        objs.append(add_torus(f"{prefix}_Bow1", 0.11, 0.03, loc=(loc[0], loc[1], loc[2] + h + 0.07), rot=(math.pi / 2, 0, rot_z), mat=rib_mat))
        objs.append(add_torus(f"{prefix}_Bow2", 0.11, 0.03, loc=(loc[0], loc[1], loc[2] + h + 0.07), rot=(math.pi / 2, 0, rot_z + math.pi / 2), mat=rib_mat))

    add_gift("G1", (0.72, 0.72, 0.62), (-0.28, 0.12, 0.0), 0.22, m_red, m_gold)
    add_gift("G2", (0.56, 0.56, 0.48), (0.36, -0.10, 0.0), -0.35, m_green, m_white)
    add_gift("G3", (0.44, 0.44, 0.40), (-0.18, 0.08, 0.62), 0.5, m_blue, m_gold)

    export_glb("gift_cluster.glb", objs)


# ---------------------------------------------------------------------------
# 5. BONHOMME DE NEIGE DE DÉCOR EXPRESSIF
# ---------------------------------------------------------------------------
def build_snowman_prop():
    reset_scene()
    objs = []
    snow = make_material("Snow", (0.94, 0.97, 1.0), roughness=0.45, coat=0.25)
    coal = make_material("Coal", (0.08, 0.09, 0.12), roughness=0.55)
    carrot = make_material("Carrot", (0.98, 0.45, 0.04), roughness=0.4)
    cheek = make_material("Cheek", (1.0, 0.48, 0.58), roughness=0.6)
    scarf = make_material("Scarf_Red", (0.88, 0.12, 0.18), roughness=0.52)
    hat = make_material("TopHat", (0.10, 0.12, 0.18), roughness=0.4)
    gold = make_material("Gold", (1.0, 0.78, 0.2), roughness=0.22, metallic=0.75)
    twig = make_material("Twig", (0.34, 0.18, 0.08), roughness=0.85)
    holly = make_material("Holly", (0.08, 0.42, 0.18), roughness=0.5)

    objs.append(add_uv_sphere("Base", 0.58, loc=(0, 0, 0.52), scale=(1.06, 1.06, 0.90), mat=snow))
    objs.append(add_uv_sphere("Mid", 0.43, loc=(0, 0, 1.24), scale=(1.04, 1.04, 0.94), mat=snow))
    objs.append(add_uv_sphere("Head", 0.31, loc=(0, 0, 1.84), mat=snow))

    for bz in (1.12, 1.30, 1.46):
        objs.append(add_uv_sphere(f"Btn_{bz}", 0.048, loc=(0, -0.41, bz), segs=10, rings=8, mat=coal))

    objs.append(add_uv_sphere("EyeL", 0.04, loc=(-0.10, -0.27, 1.90), segs=10, rings=8, mat=coal))
    objs.append(add_uv_sphere("EyeR", 0.04, loc=(0.10, -0.27, 1.90), segs=10, rings=8, mat=coal))
    objs.append(add_uv_sphere("CheekL", 0.048, loc=(-0.18, -0.24, 1.81), scale=(1.2, 0.6, 0.8), mat=cheek))
    objs.append(add_uv_sphere("CheekR", 0.048, loc=(0.18, -0.24, 1.81), scale=(1.2, 0.6, 0.8), mat=cheek))
    objs.append(add_cone("Nose", 0.058, 0.008, 0.28, loc=(0, -0.42, 1.83), rot=(math.pi / 2, 0, 0), verts=10, mat=carrot))

    for sx in (-0.09, -0.045, 0.0, 0.045, 0.09):
        sz = 1.72 + (sx * sx) * 3.0
        objs.append(add_uv_sphere(f"Smile_{sx}", 0.022, loc=(sx, -0.28, sz), segs=8, rings=6, mat=coal))

    objs.append(add_torus("ScarfRing", 0.28, 0.075, loc=(0, 0, 1.56), mat=scarf))
    objs.append(add_capsule("ScarfTail", 0.065, 0.28, loc=(0.17, -0.25, 1.40), rot=(0.25, 0.2, 0), mat=scarf))

    objs.append(add_cylinder("HatBrim", 0.37, 0.05, loc=(0, 0, 2.10), verts=20, bevel=0.015, mat=hat))
    objs.append(add_cylinder("HatCrown", 0.24, 0.34, loc=(0, 0, 2.27), verts=20, bevel=0.02, mat=hat))
    objs.append(add_cylinder("HatBand", 0.25, 0.06, loc=(0, 0, 2.15), verts=20, mat=gold))
    objs.append(add_uv_sphere("HollyBerry", 0.04, loc=(-0.22, -0.18, 2.16), mat=scarf))
    objs.append(add_cube("HollyLeaf", (0.14, 0.04, 0.07), loc=(-0.20, -0.16, 2.21), rot=(0, 0.4, 0.3), mat=holly))

    objs.append(add_cylinder("TwigL", 0.032, 0.56, loc=(-0.56, 0, 1.38), rot=(0, -0.95, 0), verts=8, mat=twig))
    objs.append(add_cylinder("TwigR", 0.032, 0.56, loc=(0.56, 0, 1.38), rot=(0, 0.95, 0), verts=8, mat=twig))
    objs.append(add_uv_sphere("MittenL", 0.08, loc=(-0.80, 0, 1.54), mat=scarf))
    objs.append(add_uv_sphere("MittenR", 0.08, loc=(0.80, 0, 1.54), mat=scarf))

    export_glb("snowman_prop.glb", objs)


# ---------------------------------------------------------------------------
# 6. POTEAU CENTRAL COMPACT EN SUCRE D'ORGE (~3.15 m)
# ---------------------------------------------------------------------------
def build_candy_pole():
    reset_scene()
    objs = []
    wood = make_material("Wood_Base", (0.34, 0.17, 0.07), roughness=0.62)
    brass = make_material("Brass", (0.96, 0.76, 0.24), roughness=0.20, metallic=0.88)
    white_candy = make_material("Candy_White", (0.98, 0.98, 1.0), roughness=0.18, coat=0.85)
    red_candy = make_material("Candy_Red", (0.92, 0.06, 0.14), roughness=0.18, coat=0.85)
    green_pine = make_material("Pine", (0.07, 0.34, 0.15), roughness=0.68)
    star_gold = make_material(
        "Star_Gold", (1.0, 0.85, 0.25), roughness=0.14, metallic=0.85, emission=(1.0, 0.76, 0.18), emission_strength=3.2
    )

    objs.append(add_cylinder("BaseOct", 1.18, 0.32, loc=(0, 0, 0.16), verts=8, bevel=0.04, mat=wood))
    objs.append(add_cylinder("BaseBrass", 0.94, 0.18, loc=(0, 0, 0.38), verts=24, bevel=0.03, mat=brass))
    objs.append(add_cylinder("CorePole", 0.34, 2.55, loc=(0, 0, 1.68), verts=24, mat=white_candy))
    objs.append(add_cylinder("HubLow", 0.46, 0.20, loc=(0, 0, 0.42), verts=24, bevel=0.03, mat=brass))
    objs.append(add_cylinder("HubHigh", 0.46, 0.20, loc=(0, 0, 1.48), verts=24, bevel=0.03, mat=brass))

    for strand in (0.0, math.pi):
        curve_data = bpy.data.curves.new(f"Spiral_{strand}", type="CURVE")
        curve_data.dimensions = "3D"
        curve_data.bevel_depth = 0.065
        curve_data.bevel_resolution = 4
        spline = curve_data.splines.new("POLY")
        steps = 44
        spline.points.add(steps - 1)
        for i in range(steps):
            t = i / (steps - 1)
            ang = strand + t * math.pi * 5.0
            z = 0.50 + t * 2.25
            r = 0.335
            spline.points[i].co = (math.cos(ang) * r, math.sin(ang) * r, z, 1.0)
        curve_obj = bpy.data.objects.new(f"CandySpiral_{strand}", curve_data)
        bpy.context.collection.objects.link(curve_obj)
        assign_mat(curve_obj, red_candy)
        objs.append(curve_obj)

    objs.append(add_torus("TopWreath", 0.42, 0.095, loc=(0, 0, 2.75), mat=green_pine))
    objs.append(add_cylinder("TopCap", 0.38, 0.14, loc=(0, 0, 2.92), verts=20, bevel=0.03, mat=brass))

    star = create_five_point_star(
        "Star_Top", outer_r=0.46, inner_r=0.20, thickness=0.14, loc=(0, 0, 3.38), mat=star_gold
    )
    objs.append(star)
    export_glb("candy_pole.glb", objs)


# ---------------------------------------------------------------------------
# 7. POTEAU DE BARRIÈRE ENNEIGÉ
# ---------------------------------------------------------------------------
def build_fence_post():
    reset_scene()
    objs = []
    wood = make_material("Wood", (0.38, 0.20, 0.09), roughness=0.76)
    snow = make_material("Snow", (0.94, 0.97, 1.0), roughness=0.46, coat=0.22)
    brass = make_material("Brass", (0.95, 0.75, 0.22), roughness=0.22, metallic=0.85)

    objs.append(add_cylinder("Post", 0.15, 1.06, loc=(0, 0, 0.53), verts=10, bevel=0.025, mat=wood))
    objs.append(add_cylinder("Collar", 0.17, 0.07, loc=(0, 0, 0.94), verts=12, mat=brass))
    objs.append(add_uv_sphere("SnowCap", 0.21, loc=(0, 0, 1.08), scale=(1.05, 1.05, 0.58), segs=14, rings=10, mat=snow))
    export_glb("fence_post.glb", objs)


# ---------------------------------------------------------------------------
# 8. LES 6 AVATARS CARTOON SCULPTÉS HAUTE LISIBILITÉ
# ---------------------------------------------------------------------------
def build_avatar(char_id):
    reset_scene()
    objs = []

    mat_hat = make_material("Mat_Hat", (0.90, 0.15, 0.22), roughness=0.38, coat=0.22, reuse=False)
    mat_scarf = make_material("Mat_Scarf", (0.15, 0.75, 0.65), roughness=0.50, reuse=False)
    skin = make_material("Skin", (1.0, 0.82, 0.72), roughness=0.48)
    cheek = make_material("Cheek", (1.0, 0.48, 0.58), roughness=0.6)
    white = make_material("White", (0.97, 0.98, 1.0), roughness=0.42)
    dark = make_material("Dark", (0.08, 0.11, 0.18), roughness=0.42)
    gold = make_material("Gold", (1.0, 0.82, 0.24), roughness=0.20, metallic=0.82)
    blade_mat = make_material("Blade", (0.88, 0.94, 1.0), roughness=0.10, metallic=0.95)

    if char_id == "elf":
        body_mat = make_material("Elf_Suit", (0.10, 0.62, 0.26), roughness=0.48)
        mitten_mat = make_material("Elf_Mitten", (0.92, 0.14, 0.22), roughness=0.5)
        head_mat = skin
    elif char_id == "santa":
        body_mat = make_material("Santa_Suit", (0.88, 0.05, 0.14), roughness=0.46)
        mitten_mat = dark
        head_mat = skin
    elif char_id == "reindeer":
        body_mat = make_material("Reindeer_Body", (0.56, 0.34, 0.18), roughness=0.55)
        mitten_mat = make_material("Hoof", (0.18, 0.12, 0.08), roughness=0.5)
        head_mat = make_material("Reindeer_Head", (0.66, 0.43, 0.25), roughness=0.52)
    elif char_id == "gingerbread":
        body_mat = make_material("Ginger", (0.74, 0.40, 0.16), roughness=0.58)
        mitten_mat = white
        head_mat = body_mat
    elif char_id == "snowman":
        body_mat = make_material("Snow_Body", (0.95, 0.98, 1.0), roughness=0.44, coat=0.25)
        mitten_mat = make_material("SnowMitten", (0.92, 0.14, 0.22), roughness=0.5)
        head_mat = body_mat
    else:  # penguin
        body_mat = make_material("Penguin", (0.10, 0.17, 0.30), roughness=0.34, coat=0.35)
        mitten_mat = body_mat
        head_mat = body_mat

    # Patins glacés bien visibles
    for sx in (-0.17, 0.17):
        objs.append(add_cube(f"Blade_{sx}", (0.045, 0.38, 0.055), loc=(sx, -0.03, 0.028), bevel=0.01, mat=blade_mat))
        objs.append(add_cube(f"Boot_{sx}", (0.18, 0.30, 0.15), loc=(sx, -0.02, 0.12), bevel=0.045, mat=dark, smooth=True))

    # Torse dodu style Fall Guys / Mario Party
    if char_id == "snowman":
        objs.append(add_uv_sphere("Torso", 0.42, loc=(0, 0, 0.52), scale=(1.04, 1.02, 0.94), mat=body_mat))
    else:
        objs.append(add_uv_sphere("Torso", 0.40, loc=(0, 0, 0.50), scale=(1.0, 0.95, 1.05), mat=body_mat))
        objs.append(add_torus("ParkaTrim", 0.35, 0.065, loc=(0, 0, 0.24), mat=white))

    if char_id == "santa":
        objs.append(add_cylinder("Belt", 0.39, 0.12, loc=(0, 0, 0.44), verts=22, mat=dark))
        objs.append(add_cube("Buckle", (0.18, 0.09, 0.15), loc=(0, -0.38, 0.44), bevel=0.018, mat=gold))
    elif char_id == "elf":
        objs.append(add_cylinder("ElfBelt", 0.38, 0.10, loc=(0, 0, 0.45), verts=22, mat=dark))
        objs.append(add_cube("ElfBuckle", (0.15, 0.09, 0.13), loc=(0, -0.36, 0.45), bevel=0.015, mat=gold))
    elif char_id == "penguin":
        objs.append(add_uv_sphere("Belly", 0.30, loc=(0, -0.19, 0.49), scale=(0.94, 0.62, 1.12), mat=white))
    elif char_id in ("gingerbread", "snowman"):
        candy_r = make_material("CandyBtnR", (0.95, 0.10, 0.18), roughness=0.2, coat=0.7)
        candy_g = make_material("CandyBtnG", (0.08, 0.84, 0.66), roughness=0.2, coat=0.7)
        b_mat1 = dark if char_id == "snowman" else candy_r
        b_mat2 = dark if char_id == "snowman" else candy_g
        objs.append(add_uv_sphere("Btn1", 0.058, loc=(0, -0.37, 0.59), segs=12, rings=8, mat=b_mat1))
        objs.append(add_uv_sphere("Btn2", 0.058, loc=(0, -0.38, 0.41), segs=12, rings=8, mat=b_mat2))

    # Bras + moufles joints par bras (Arm_L, Arm_R)
    for is_left, sx in ((True, -0.39), (False, 0.39)):
        name = "Arm_L" if is_left else "Arm_R"
        sign = -1 if is_left else 1
        arm = add_capsule(name, radius=0.09, length=0.28, origin_top=True, loc=(sx, 0, 0.78), rot=(0, sign * 0.4, 0), mat=body_mat)
        mitten = add_uv_sphere(f"{name}_Mitten", 0.105, loc=(sx - sign * 0.12, 0, 0.49), segs=12, rings=10, mat=mitten_mat)
        bpy.ops.object.select_all(action="DESELECT")
        arm.select_set(True)
        mitten.select_set(True)
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.join()
        objs.append(arm)

    # Écharpe côtelée (Mat_Scarf)
    objs.append(add_torus("ScarfRing", 0.27, 0.085, loc=(0, 0, 0.88), mat=mat_scarf))
    objs.append(add_capsule("ScarfTail", 0.072, 0.26, loc=(0.18, -0.24, 0.70), rot=(0.25, 0.2, 0), mat=mat_scarf))

    # Grosse tête expressive
    objs.append(add_uv_sphere("Head", 0.34, loc=(0, 0, 1.18), segs=24, rings=18, mat=head_mat))

    # Grands yeux expressifs + reflets + joues roses
    for ex in (-0.12, 0.12):
        objs.append(add_uv_sphere(f"Eye_{ex}", 0.052, loc=(ex, -0.295, 1.23), segs=12, rings=10, mat=dark))
        objs.append(add_uv_sphere(f"EyeHi_{ex}", 0.020, loc=(ex + 0.014, -0.335, 1.252), segs=8, rings=6, mat=white))
    if char_id in ("elf", "gingerbread", "snowman", "penguin"):
        for cx in (-0.21, 0.21):
            objs.append(add_uv_sphere(f"Cheek_{cx}", 0.05, loc=(cx, -0.25, 1.14), scale=(1.2, 0.5, 0.8), mat=cheek))

    if char_id == "santa":
        objs.append(add_uv_sphere("Beard", 0.28, loc=(0, -0.17, 1.00), scale=(1.08, 0.78, 0.90), mat=white))
        nose_m = make_material("SantaNose", (0.98, 0.36, 0.40), roughness=0.38)
        objs.append(add_uv_sphere("Nose", 0.062, loc=(0, -0.34, 1.16), segs=12, rings=8, mat=nose_m))
    elif char_id == "reindeer":
        snout_m = make_material("Snout", (0.92, 0.80, 0.68), roughness=0.58)
        red_nose = make_material(
            "RedNose", (0.98, 0.08, 0.16), roughness=0.14, coat=0.8, emission=(1.0, 0.12, 0.18), emission_strength=2.2
        )
        antler_m = make_material("Antler", (0.35, 0.18, 0.06), roughness=0.72)
        objs.append(add_uv_sphere("Snout", 0.15, loc=(0, -0.28, 1.11), scale=(1.22, 0.92, 0.82), mat=snout_m))
        objs.append(add_uv_sphere("RedNose", 0.078, loc=(0, -0.40, 1.15), segs=12, rings=8, mat=red_nose))
        for ax in (-0.20, 0.20):
            sign = -1 if ax < 0 else 1
            objs.append(add_cylinder(f"AntlerMain_{ax}", 0.032, 0.40, loc=(ax, 0, 1.54), rot=(0, sign * -0.45, 0), verts=8, mat=antler_m))
            objs.append(add_cylinder(f"AntlerSub_{ax}", 0.024, 0.20, loc=(ax + sign * 0.09, 0, 1.62), rot=(0, sign * 0.35, 0), verts=8, mat=antler_m))
    elif char_id == "snowman":
        carrot = make_material("Carrot", (0.98, 0.48, 0.04), roughness=0.4)
        objs.append(add_cone("CarrotNose", 0.056, 0.008, 0.25, loc=(0, -0.40, 1.16), rot=(math.pi / 2, 0, 0), verts=10, mat=carrot))
    elif char_id == "penguin":
        beak_m = make_material("Beak", (1.0, 0.68, 0.04), roughness=0.35)
        objs.append(add_uv_sphere("FaceMask", 0.27, loc=(0, -0.18, 1.16), scale=(0.96, 0.56, 0.92), mat=white))
        objs.append(add_cone("Beak", 0.082, 0.01, 0.18, loc=(0, -0.37, 1.13), rot=(math.pi / 2, 0, 0), verts=10, mat=beak_m))
    elif char_id == "elf":
        for sx in (-0.36, 0.36):
            sign = -1 if sx < 0 else 1
            objs.append(add_cone(f"Ear_{sx}", 0.07, 0.0, 0.24, loc=(sx, 0, 1.21), rot=(0, sign * 1.15, 0), verts=10, mat=skin))

    # Chapeau sculpté (Mat_Hat)
    if char_id == "snowman":
        objs.append(add_cylinder("HatBrim", 0.37, 0.055, loc=(0, 0, 1.46), verts=22, bevel=0.018, mat=mat_hat))
        objs.append(add_cylinder("HatCrown", 0.24, 0.34, loc=(0, 0, 1.63), verts=22, bevel=0.025, mat=mat_hat))
        objs.append(add_cylinder("HatBand", 0.25, 0.065, loc=(0, 0, 1.52), verts=22, mat=gold))
    else:
        objs.append(add_torus("HatRim", 0.30, 0.075, loc=(0, 0, 1.41), mat=white))
        objs.append(add_cone("HatCone", 0.30, 0.04, 0.52, loc=(0, 0.04, 1.65), rot=(0.18, 0, 0), verts=22, mat=mat_hat))
        pom_mat = gold if char_id == "elf" else white
        objs.append(add_uv_sphere("HatPom", 0.088, loc=(0, 0.11, 1.90), segs=12, rings=10, mat=pom_mat))

    export_glb(f"avatar_{char_id}.glb", objs)


def main():
    build_chalet()
    build_pine_tree()
    build_lamppost()
    build_gift_cluster()
    build_snowman_prop()
    build_candy_pole()
    build_fence_post()
    for char_id in ("elf", "santa", "reindeer", "gingerbread", "snowman", "penguin"):
        build_avatar(char_id)
    print("[Blender] Tous les 13 assets 3D haute qualité ont été générés avec succès.")


if __name__ == "__main__":
    main()
