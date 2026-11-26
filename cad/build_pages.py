"""Four native A1 TechDraw pages, each clean and commented.

Run:  /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd build_pages.py
Out:  BF-A-0{1..4}-TechDraw.FCStd and BF-A-0{1..4}-TechDraw-commented.FCStd

Clean page = template + real projected views. Commented page = the same views
plus DrawViewAnnotation notes taken from the corresponding A1 sheet. Page 01
reuses the page built by build_sheet.py; pages 02 and 03 project the models in
this folder; page 04 is annotation-only because a parts list has no geometry.
"""

import os

import FreeCAD as App
import Part
import TechDraw

HERE = os.path.dirname(os.path.abspath(__file__))

TEMPLATE = os.path.join(App.getResourceDir(), "Mod", "TechDraw", "Templates",
                        "ISO", "A1_Landscape_ISO5457_advanced.svg")

NOTES = {
    1: ["904 x 904 OVERALL - 9 x 300 TILES - 2 GAP",
        "STACK 124 mm - 36 CELLS - FOUR CELLS PER TILE",
        "ISO 2768-m - INTERPRET PER ASME Y14.5-2018",
        "FEM / MODAL / ASTM E74 / REFERENCE PLATE: UNRUN"],
    2: ["TILE 300 x 300 - 4 CELLS - DATUM A = WALKING FACE",
        "CoPx = SUM Fi xi / SUM Fi ; CoPy = SUM Fi yi / SUM Fi",
        "SHEAR IS INFERRED, NOT MEASURED",
        "FLAT 0.10 - COPLANAR 0.30 - PERP 0.10 TO A",
        "GAP 2 +/-0.2 - BREAK EDGES 0.2-0.5"],
    3: ["3 MATCHED LiDAR iPHONES - AIM (0, 0, 600)",
        "C1 -45 deg 2.2 m 1.5 m ; C2 +45 deg 2.2 m 1.5 m",
        "C3 0 deg 2.6 m 2.3 m - SYNC BY LED CUE",
        "36 CH x 1 kHz - 9 x ADS131M04 - TEENSY 4.1 TO Pi 5",
        "HX711 REJECTED 80 SPS - ADS1256 REJECTED SKEW",
        "UNRUN: FEM, MODAL, ASTM E74, REFERENCE PLATE"],
    4: ["15 ITEMS - IDS MATCH docs/blueprint/BOM.md",
        "REJECTED: HX711 / ADS1256 / TRI-AXIAL / PCB FAB",
        "FOUR GATES: ALL UNRUN - NO CLAIM IS VALID",
        "CLOSED-FORM 0.288 mm AND SF 12.99 ARE ESTIMATES",
        "NO CLINICAL OR INJURY CLAIM - NOT MEDICAL EQUIPMENT"],
}


def new_page(doc, label):
    page = doc.addObject("TechDraw::DrawPage", label)
    tpl = doc.addObject("TechDraw::DrawSVGTemplate", "Tpl_" + label)
    tpl.Template = TEMPLATE
    page.Template = tpl
    return page


def add_view(doc, page, name, source, direction, scale, x, y):
    v = doc.addObject("TechDraw::DrawViewPart", "V_" + name)
    v.Source = source
    v.Direction = direction
    v.ScaleType = "Custom"
    v.Scale = scale
    v.Caption = ""
    page.addView(v)
    v.X = x
    v.Y = y
    return v


def slice_at(doc, parts, x0, x1, y0, y1, z0, z1, name):
    cutter = Part.makeBox(x1 - x0, y1 - y0, z1 - z0, App.Vector(x0, y0, z0))
    shapes = []
    for o in parts:
        try:
            s = o.Shape.common(cutter)
            if not s.isNull() and s.Volume > 1e-9:
                shapes.append(s)
        except Exception:
            pass
    if not shapes:
        return None
    o = doc.addObject("Part::Feature", name)
    o.Shape = Part.makeCompound(shapes)
    return o


def annotate(doc, page, number):
    a = doc.addObject("TechDraw::DrawViewAnnotation", "Notes_A0%d" % number)
    a.Text = NOTES[number]
    a.TextSize = 3.5
    a.LineSpace = 80
    a.MaxWidth = 220
    page.addView(a)
    a.X = 600
    a.Y = 540
    return a


def save_pair(doc, page, number):
    clean = os.path.join(HERE, "BF-A-0%d-TechDraw.FCStd" % number)
    commented = os.path.join(HERE, "BF-A-0%d-TechDraw-commented.FCStd" % number)
    for old in [o for o in doc.Objects if o.TypeId == "TechDraw::DrawViewAnnotation"]:
        doc.removeObject(old.Name)
    doc.recompute()
    doc.saveAs(clean)
    annotate(doc, page, number)
    doc.recompute()
    doc.saveAs(commented)
    views = len([o for o in doc.Objects if o.TypeId == "TechDraw::DrawViewPart"])
    notes = len([o for o in doc.Objects if o.TypeId == "TechDraw::DrawViewAnnotation"])
    print("A0%d clean+commented views=%d notes=%d" % (number, views, notes))
    App.closeDocument(doc.Name)


def build_page_02():
    doc = App.openDocument(os.path.join(HERE, "BF-A-01.FCStd"))
    parts = [o for o in doc.Objects if o.isDerivedFrom("Part::Feature")]
    page = new_page(doc, "Page_A1")
    tile = [o for o in parts if "_T22" in o.Name]
    opened = [o for o in tile if not o.Name.startswith(("Top_", "Grip_"))]
    cell = [o for o in parts if o.Name.startswith(("Cell_T22", "Button_T22", "Base_T22", "Top_T22"))]
    det_b = slice_at(doc, parts, 140, 165, 85, 85.01, 100, 130, "DetailB_Slab")
    det_c = slice_at(doc, parts, 95, 155, 85, 85.01, 60, 130, "DetailC_Slab")
    z = App.Vector
    add_view(doc, page, "Tile_Open_A02", opened, z(0, 0, 1), 0.5, 170, 320)
    add_view(doc, page, "Tile_T22_A02", tile, z(0, 0, 1), 0.5, 430, 320)
    add_view(doc, page, "Detail_Cell_A02", cell, z(0, -1, 0), 2.0, 660, 320)
    if det_b:
        add_view(doc, page, "Detail_B_A02", [det_b], z(0, -1, 0), 5.0, 220, 150)
    if det_c:
        add_view(doc, page, "Detail_C_A02", [det_c], z(0, -1, 0), 2.0, 480, 150)
    save_pair(doc, page, 2)


def build_page_03():
    doc = App.openDocument(os.path.join(HERE, "BF-VisionRig.FCStd"))
    parts = [o for o in doc.Objects if o.isDerivedFrom("Part::Feature")]
    page = new_page(doc, "Page_A1")
    z = App.Vector
    add_view(doc, page, "Plan_A03", parts, z(0, 0, 1), 0.06, 250, 340)
    add_view(doc, page, "Isometric_A03", parts, z(1, -1, 1), 0.08, 620, 330)
    add_view(doc, page, "Front_A03", parts, z(0, -1, 0), 0.08, 250, 130)
    save_pair(doc, page, 3)


def build_page_04():
    doc = App.openDocument(os.path.join(HERE, "BF-SignalChain.FCStd"))
    page = new_page(doc, "Page_A1")
    save_pair(doc, page, 4)


def build_page_01():
    doc = App.openDocument(os.path.join(HERE, "BF-A-01-TechDraw.FCStd"))
    page = [o for o in doc.Objects if o.TypeId == "TechDraw::DrawPage"][0]
    save_pair(doc, page, 1)


build_page_01()
build_page_02()
build_page_03()
build_page_04()
