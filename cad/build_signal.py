"""BF signal chain — purchased electronics as envelope solids, authored in mm.

Run:  /Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd build_signal.py
Out:  BF-SignalChain.FCStd, BF-SignalChain.step, signal-baseline.json

Envelope geometry follows the BOM dimensions where a published outline exists.
It is a layout model, not a PCB or a wiring harness.
"""

import json
import os

import FreeCAD as App
import Part

HERE = os.path.dirname(os.path.abspath(__file__))

M = {
    "adc_l": 40, "adc_w": 30, "adc_t": 2, "adc_pitch": 120,
    "in_l": 60, "in_w": 50, "in_t": 2,
    "mcu_l": 61, "mcu_w": 35, "mcu_t": 3,
    "host_l": 85, "host_w": 56, "host_t": 5,
    "psu_l": 100, "psu_w": 60, "psu_h": 40,
    "led_l": 1000, "led_w": 10, "led_t": 3,
    "box_l": 300, "box_w": 200, "box_h": 80,
    "rho_pcb": 1.85e-6, "rho_steel": 7.85e-6, "rho_al": 2.70e-6,
}


def box(l, w, h, x, y, z):
    s = Part.makeBox(l, w, h)
    s.translate(App.Vector(x, y, z))
    return s


def add(doc, group, name, shape, material):
    o = doc.addObject("Part::Feature", name)
    o.Label = name.replace("_", " ")
    o.Shape = shape
    o.addProperty("App::PropertyString", "Material", "BF")
    o.Material = material
    group.addObject(o)
    return o


def build():
    doc = App.newDocument("BF_SignalChain")
    groups = {}
    for g in ("ADC", "Input", "MCU", "Host", "Power", "SyncCue", "Enclosure"):
        groups[g] = doc.addObject("App::DocumentObjectGroup", g)

    for i in range(9):
        x = (i % 3 - 1) * M["adc_pitch"]
        y = (i // 3 - 1) * M["adc_pitch"]
        add(doc, groups["ADC"], "ADC_%d" % (i + 1),
            box(M["adc_l"], M["adc_w"], M["adc_t"], x, y, 40), "FR4")
        add(doc, groups["Input"], "Input_%d" % (i + 1),
            box(M["in_l"], M["in_w"], M["in_t"], x, y + 45, 40), "FR4")

    add(doc, groups["MCU"], "MCU_Teensy41",
        box(M["mcu_l"], M["mcu_w"], M["mcu_t"], 200, 0, 40), "FR4")
    add(doc, groups["Host"], "Host_Pi5",
        box(M["host_l"], M["host_w"], M["host_t"], 340, 0, 40), "FR4")
    add(doc, groups["Power"], "PSU_5V10A",
        box(M["psu_l"], M["psu_w"], M["psu_h"], 480, 0, 0), "6061-T6")
    for k in range(3):
        add(doc, groups["SyncCue"], "LED_Cue_%d" % (k + 1),
            box(M["led_l"], M["led_w"], M["led_t"], 480, -200 + k * 200, 60), "FR4")
    add(doc, groups["Enclosure"], "Enclosure_UI",
        box(M["box_l"], M["box_w"], M["box_h"], -500, -400, 0), "6061-T6")

    doc.recompute()
    parts = [o for o in doc.Objects if o.isDerivedFrom("Part::Feature")]
    bb = Part.makeCompound([o.Shape for o in parts]).BoundBox
    rho = {"FR4": M["rho_pcb"], "6061-T6": M["rho_al"]}
    counts = {}
    for o in parts:
        k = o.Name.split("_")[0]
        counts[k] = counts.get(k, 0) + 1
    report = {
        "sheet": "BF-A-03", "model": "signal chain envelope",
        "bbox": [round(bb.XLength, 3), round(bb.YLength, 3), round(bb.ZLength, 3)],
        "solids": len(parts), "counts": counts,
        "mass_kg": round(sum(o.Shape.Volume * rho[o.Material] for o in parts), 3),
        "channels": 36, "sample_hz": 1000,
        "note": "layout envelope; no PCB traces, no harness, no timing simulation"
    }
    doc.saveAs(os.path.join(HERE, "BF-SignalChain.FCStd"))
    Part.export(parts, os.path.join(HERE, "BF-SignalChain.step"))
    with open(os.path.join(HERE, "signal-baseline.json"), "w") as f:
        json.dump(report, f, indent=2)
    print(json.dumps(report, indent=2))
    return report


build()
