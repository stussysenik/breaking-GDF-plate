```
what rigs and for free to get where ... for like sports-breakdancing... motion, mass and everything name all the high quality sources i could use... licensing... just like what precision to look for... moldable for animators
```

```
To animate **sports breaking (breakdancing)**—with its explosive power moves (windmills, flares, air flares, headspins), rapid weight shifts, inverted balances, and intricate freezes—you need two complementary layers:

1. **An animator-friendly, moldable rig** (for clean IK/FK switching, space-switching hands/feet, squash/stretch, and proportion tweaks).
2. **Real motion data and/or biomechanical mass/inertia data** (so center-of-mass shifts, momentum, and ground contact feel physically grounded rather than floaty).

Your image shows a dark, skeletal/stick-figure style rig with elliptical/capsule bones and ribcage rings—great for reading silhouettes and weight distribution cleanly without visual clutter. Below is a practical breakdown of free sources, licensing, precision targets, and animator-moldable rigs.

---

### 1. High-Quality Free Sources: Rigs, Motion Capture & Mass/Physics

#### Animator Rigs (Moldable for Body Mechanics & Sports)

* **Blender Rigify (Built-in Meta-Rig):** Free and open-source with Blender. Because it generates a modular control rig from a meta-skeleton, you can **reshape bone lengths, torso/limb proportions, and joint placement** before generating the rig—ideal for testing how different body proportions affect spin momentum or leverage.
* **TOAnimate Bot Rig (Blender):** Free animator rig designed for body mechanics and expressive movement, compatible with Blender 4+.
* **Stewart & Squirrels (Animation Mentor) / Ultimate Bony (Maya):** Classic free body-mechanics rigs focused on weight, anticipation, and dynamic movement. Check each rig's current version support and terms before starting a production.
* **Blender Studio Rigs (e.g., Rain, Critter, One):** Free rigs distributed under open creative licenses (such as CC-BY for Rain).

#### Motion Capture (Mocap) & Video-to-Mocap Sources

* **CMU Graphics Lab Motion Capture Database:** Roughly 2,600+ motion sequences available in ASF/AMC with widely used community conversions to **BVH** and **FBX** (such as cgspeed / GitHub mirrors). Great raw reference for athletic movement, though older captures can be noisy and typically lack detailed finger motion.
* **SFU Motion Capture Database:** Offers dance and martial arts / athletic sequences in BVH, FBX, and C3D formats—helpful when looking for dynamic, acrobatic, or rhythmic body mechanics.
* **Rokoko Free Packs & ActorCore Free Motions:** Provide free FBX/BVH clips (with Rokoko packs on a Mixamo-style skeleton with fingers, and ActorCore offering a daily free download allowance). Useful as starting blocks or timing references, though pure breaking/power-move clips are niche and often need heavy hand-polishing or custom capture.
* **Video-to-Mocap Free Tiers (Move One, DeepMotion Animate 3D, Plask, QuickMagic):** Let you convert clean reference video of breaking moves into FBX/BVH/GLB within free credit/time limits. High-speed spins and floor overlaps often need cleanup, so treat them as a rough pass rather than final animation.

#### Mass, Center-of-Mass & Biomechanical Reference

* **OpenSim Musculoskeletal Models:** Free, open-source biomechanical modeling software and community/core models (including full-body and multi-segment models with segment masses, inertial properties, and joint degrees of freedom). While OpenSim is a biomechanics simulation tool rather than a character animation rig, its segment mass proportions and joint ranges are a strong reference if you care about **real mass distribution and torque** during freezes and power moves.

---

### 2. Licensing: What to Check Before You Build

Licensing varies sharply between **academic/research datasets**, **open-source software**, and **free animation packs**:

* **CC-BY (Creative Commons Attribution):** Generally allows commercial and non-commercial use and modification, provided you give proper credit.
* **CMU Mocap Terms:** Widely used and free for research and inclusion in commercial products, though **direct resale of the motion data itself (even converted) is prohibited**, and attribution/citation is expected when publishing or distributing.
* **Free Character Rigs & Packs:** Many free animator rigs are restricted to **non-commercial use, learning, and demo reels** unless you obtain a commercial license from the creator. Always check the specific rig or pack page before using it in paid client work or a commercial game.
* **AI / Video-to-Mocap Free Tiers:** Check each platform's current terms on output ownership, commercial rights, and training/retention policies, as free tiers sometimes carry usage limits or attribution rules.

---

### 3. What Precision & Rig Features to Look For in Breaking

Breaking punishes stiff or poorly constrained rigs. When picking or building a rig you can mold, prioritize these traits:

* **Seamless IK/FK Blending & Snapping:** Freezes and floor transitions rely on **IK** (locking a hand or foot planted on the floor while the body swings around it), while open-air swings, kicks, and whip motions are often easier to arc cleanly in **FK**.
* **World / Space Switching on Hands, Feet & Root/COG:** During a windmill, flare, or baby/turtle freeze, a hand or foot frequently needs to stay pinned to the floor ("World" or floor space) while the center of gravity (COG) and spine rotate around it.
* **Multi-Segment Spine & Clavicle/Shoulder Control:** Breaking needs expressive ribcage isolation, thoracic twist, and shoulder elevation/protraction (especially when bearing weight on one arm or head/shoulder).
* **Moldable Proportions & Clean Joint Axes:** If you want to adjust limb lengths, torso mass, or ape-index (arm span vs. height), make sure scaling or reshaping bones doesn't break pole vectors, twist joints, or foot roll attributes.
* **Clear Mass / Center-of-Gravity Readability:** Like the minimalist silhouette in your reference image, keeping a clean **Center of Mass (CoM)** indicator and uncluttered bone shapes makes it much easier to judge whether a freeze actually balances over the base of support.
* **Mocap Retargeting Readiness:** If you plan to bring in BVH/FBX clips, check how cleanly your rig maps to standard retargeting tools (such as Blender's retargeting add-ons, Unity Humanoid, Unreal IK Retargeter, or Godot's BoneMap).

Which 3D software are you animating in (e.g., Blender, Maya, Unreal, Unity), and are you aiming for realistic sports physics/mocap or stylized character animation?
```

```
... hmm how to make sure i can have a real-life copy proportions to the real dancers... so get as close to the default and their like real physical one... so what to use... don't just namedrop resources, reason into one-liners and such what to use your curation
```

```
To match a real dancer's exact physical proportions and mass distribution—rather than approximating with a generic cartoon rig—you need to extract **true anthropometric bone lengths** from real footage or scans, map them onto a **re-generatable skeleton**, and verify the **segment mass ratios**.

Here is the curated pipeline of what to use and why each piece fits together:

### 1. Capture & Extract True Bone Proportions (From Real Dancers)

* **fSpy (Free, Open-Source):** Use this first to match your camera's focal length and perspective from real breaking footage, ensuring your visual measurements aren't warped by wide-angle lens distortion.
* **SMPL / SMPL-X or HybrIK / 4D-Humans (Free Research/Code Tools):** Instead of 2D stick-figure trackers that guess depth, use a parametric body-mesh estimator (like 4D-Humans or SMPLify-X) on a clear A-pose/T-pose frame of the dancer—it reconstructs a true 3D body volume and underlying joint centers that mirror the real person's limb ratios, shoulder width, and torso length.
* **Polycam / RealityScan (Free Mobile LiDAR/Photogrammetry Apps):** If you have physical access to the dancer, take a quick 60-second static scan in an A-pose so you can snap your rig's joint pivots directly inside their actual skin volume.

### 2. Build the Moldable, Proportion-True Rig

* **Blender Rigify Meta-Rig (Free, Open-Source):** Use Rigify specifically because you edit the raw **Meta-Rig** bones to match your scanned/estimated dancer's exact joint positions *before* hitting "Generate Rig"—meaning the IK poles, twist bones, and floor contacts automatically recalibrate to that specific dancer's arm-to-torso ratio without breaking.
* **Auto-Rig Pro or Voxel Heat Diffuse Skinning (Paid Blender Add-ons, Optional):** Use only if you want one-click retargeting of raw BVH/FBX mocap onto your custom-proportioned Rigify skeleton without manually mapping bone roll differences.

### 3. Lock in Real Physical Mass & Balance

* **OpenSim Full-Body Models (Free, Open-Source Biomechanics):** Pull the **inertial and segment-mass tables** (e.g., head ~8%, torso ~43%, thigh ~10%, forearm+hand ~2.2%) from OpenSim's anthropometric definitions and attach weighted proxy primitives (like the capsule segments in your reference image) to your Rigify bones so you can visually judge true rotational inertia during flares and windmills.
* **Cascadeur (Free Indie/Basic Tier):** Use its **AutoPhysics and Center-of-Mass (CoM) solver** on your custom-proportioned rig—once you feed it the dancer's real limb lengths and segment weights, it calculates whether a freeze actually balances over the planted hand and corrects ballistic trajectories during air flares.

### Quick Workflow Summary

1. **Measure:** Calibrate footage with **fSpy** and extract the dancer's 3D body proportions via **4D-Humans / SMPL** (or a mobile scan).
2. **Mold:** Snap **Blender's Rigify Meta-Rig** joints to those exact bone lengths and generate the control rig.
3. **Ground:** Attach proportional mass capsules (referenced from **OpenSim**) and validate balance/momentum inside **Cascadeur** before final polish.

Do you already have reference video of specific dancers you're trying to match, or are you building a baseline athletic template first?
```

```
No—some require an account or license registration, while others are completely open-source and require zero sign-ups.

Here is the exact breakdown of what is **completely free with no account required** versus what requires a free sign-up:

| Tool / Source | Free? | Account Needed? | Catch / Licensing Note |
| --- | --- | --- | --- |
| **Blender + Rigify** | Yes | **No** | 100% open-source (GPL); download and run locally immediately. |
| **MPFB2 (MakeHuman)** | Yes | **No** | 100% open-source (AGPL/CC0 assets); installs directly inside Blender with zero registration. |
| **OpenSim** | Yes | **No** | Open-source biomechanics software/models; download directly from GitHub/SimTK without logging in. |
| **CMU & SFU Mocap** | Yes | **No** | Direct HTTP/GitHub downloads (ASF/AMC/BVH/FBX); free for use, just don't resell the raw mocap files. |
| **SMPL / SMPL-X** | Free for non-commercial / academic | **Yes** | Requires registering an academic or personal research account on the Max Planck Institute portal to download the base `.pkl` model weights; commercial use requires a separate license. |
| **MetaHuman Creator** | Yes | **Yes** | Requires a free Epic Games account and agreement to the Unreal Engine / MetaHuman license (free for Unreal Engine projects; restricted for rendering in other engines). |
| **Rokoko / ActorCore / Video-to-Mocap** | Free tiers | **Yes** | Require a free account to download assets or process video credits. |

### Your Zero-Account, 100% Open-Source Stack

If you want to avoid all logins, corporate EULAs, and commercial restrictions right now, stick strictly to **Blender + MPFB2 + Rigify**:

1. Download **Blender** (no account).
2. Install the **MPFB2** extension directly from Blender's built-in Extensions menu (`Edit > Preferences > Get Extensions` — no login needed).
3. Dial in your dancer's exact height, wingspan, and body proportions in MPFB2, generate the mesh, and snap a **Rigify** rig to it—everything stays local, free, and commercial-safe.
```

```
Short version, full record in docs/figurine-sources.md:
What "precision" means for each
- Rigify: precise as an editable rig (bones are exact meter vectors, you can move a joint to the millimeter) but its default proportions are a generic hand-tuned ~1.8 m human, not measured anatomy
- SMPL-X: precise as a statistical body (fitted to thousands of scans, joint centers consistent across bodies) but you can't freely remold it
- For your goal — mold the skeleton, copy keys, animate — editability beats anthropometric accuracy, so Rigify is the right default
Tradeoffs (written to docs/figurine-sources.md)
- Rigify: 160 joints incl. fingers/face, no mesh yet (MPFB2 can add a CC0 body), zero cost, commercial-safe output
- SMPL-X: 55 joints, mesh+weights included, 830 MB + account, research licence (commercial needs Meshcapade)
What we need from any source
- Joint rest points, a parent tree (one root, no cycles), stable landmark names, meters, and a versioned file contract so saved figurines keep loading
Our quality standard, checked against the file I generated
- Tree validity, landmark completeness, L/R symmetry, proportion sanity, loader round trip, then a visual screenshot you approve
- Measured on assets/body-models/rigify-human.json: 160 joints · height 1.959 m (in range) · 43 L/R pairs, worst mirror error 0.0001 m (passes 1e-3) · one honest fail: X span is 1.57 m because the meta-rig is in A-pose, so arm span must be measured along the arm chain, not the X extent
Next: I wire the loader with these checks as runtime validation in apps/studio/src/engine/figurine.ts — say go and I build it
```