"""Parametric 22-capsule humanoid MJCF for Stage 3."""
from __future__ import annotations
from . import rig

MASS_FRACTION = {
    'pelvis':0.14,'torso':0.32,'head':0.08,
    'upper_arm':0.028,'forearm':0.016,'hand':0.006,
    'thigh':0.10,'shank':0.0465,'foot':0.0145,
}

def _m(name,height_mm, mass_kg):
    return MASS_FRACTION[name]*mass_kg
def _l(name,height_mm):
    return rig.SEG[name]*(height_mm/rig.BASE_HEIGHT_MM)/1000.0

def build_mjcf(height_mm: float = 1750.0, mass_kg: float = 70.0, friction: float = 1.2) -> str:
    s = height_mm / rig.BASE_HEIGHT_MM
    L=lambda n:_l(n,height_mm)
    M=lambda n:_m(n,height_mm,mass_kg)
    return f"""<mujoco model="bf-humanoid">
  <option gravity="0 0 -9.81" timestep="0.002" iterations="80" ls_iterations="20"/>
  <default>
    <joint damping="1.0" armature="0.01" limited="true"/>
    <geom friction="{friction} 0.005 0.0001" contype="1" conaffinity="1" condim="3" rgba="0.8 0.8 0.78 1"/>
    <site size="0.01" rgba="0.8 0.2 0.2 1"/>
  </default>
  <worldbody>
    <geom name="deck" type="plane" size="0.452 0.452 0.01" rgba="0.92 0.92 0.9 1"/>
    <body name="pelvis" pos="0 0 {1.0*s}">
      <freejoint name="root"/>
      <geom name="pelvis_geom" type="capsule" fromto="{-0.095*s} 0 0 {0.095*s} 0 0" size="{0.07*s}" mass="{M('pelvis')}"/>
      <site name="pelvis" pos="0 0 0"/>
      <body name="spine" pos="0 0 {L('spine_z')}">
        <joint name="spine_pitch" type="hinge" axis="1 0 0" range="-60 60"/>
        <joint name="spine_roll" type="hinge" axis="0 1 0" range="-45 45"/>
        <joint name="spine_yaw" type="hinge" axis="0 0 1" range="-60 60"/>
        <geom name="torso_geom" type="capsule" fromto="0 0 0 0 0 {L('chest_z')-L('spine_z')}" size="{0.09*s}" mass="{M('torso')}"/>
        <site name="spine" pos="0 0 0"/>
        <site name="chest" pos="0 0 {L('chest_z')-L('spine_z')}"/>
        <site name="neck" pos="0 0 {L('neck_z')-L('spine_z')}"/>
        <site name="head" pos="0 0 {L('head_z')-L('spine_z')}"/>
        <geom name="head_geom" type="sphere" pos="0 0 {L('head_z')-L('spine_z')}" size="{0.085*s}" mass="{M('head')}"/>
      </body>
{limbs_xml(height_mm,mass_kg)}
    </body>
  </worldbody>
  <actuator>
    <motor name="rootx" joint="root" gear="1 0 0 0 0 0" ctrlrange="-200 200" ctrllimited="false"/>
  </actuator>
</mujoco>
"""

def limbs_xml(height_mm, mass_kg):
    s = height_mm / rig.BASE_HEIGHT_MM
    L=lambda n:rig.SEG[n]*s/1000.0
    M=lambda n:MASS_FRACTION[n]*mass_kg
    out=[]
    for side,sx in [('l',1),('r',-1)]:
        out.append(f"""      <body name="{side}_upper_arm" pos="{sx*L('shoulder_x')} 0 {L('shoulder_z')}">
        <joint name="{side}_shoulder_pitch" type="hinge" axis="1 0 0" range="-180 180"/>
        <joint name="{side}_shoulder_roll" type="hinge" axis="0 1 0" range="-120 120"/>
        <joint name="{side}_shoulder_yaw" type="hinge" axis="0 0 1" range="-120 120"/>
        <geom type="capsule" fromto="0 0 0 0 0 {-L('upper_arm')}" size="{0.035*s}" mass="{M('upper_arm')}"/>
        <site name="{side}_clavicle" pos="{ -sx*0.45*L('shoulder_x') } 0 0"/>
        <site name="{side}_shoulder" pos="0 0 0"/>
        <body name="{side}_forearm" pos="0 0 {-L('upper_arm')}">
          <joint name="{side}_elbow" type="hinge" axis="1 0 0" range="0 150"/>
          <geom type="capsule" fromto="0 0 0 0 0 {-L('forearm')}" size="{0.03*s}" mass="{M('forearm')}"/>
          <site name="{side}_elbow" pos="0 0 0"/>
          <site name="{side}_wrist" pos="0 0 {-L('forearm')}"/>
          <site name="{side}_hand" pos="0 0 {-L('forearm')-L('hand')}"/>
          <geom type="sphere" pos="0 0 {-L('forearm')-L('hand')}" size="{0.03*s}" mass="{M('hand')}"/>
        </body>
      </body>
      <body name="{side}_thigh" pos="{sx*L('hip_x')} 0 {L('hip_z')}">
        <joint name="{side}_hip_pitch" type="hinge" axis="1 0 0" range="-45 140"/>
        <joint name="{side}_hip_roll" type="hinge" axis="0 1 0" range="-60 60"/>
        <joint name="{side}_hip_yaw" type="hinge" axis="0 0 1" range="-60 60"/>
        <geom type="capsule" fromto="0 0 0 0 0 {-L('thigh')}" size="{0.045*s}" mass="{M('thigh')}"/>
        <site name="{side}_hip" pos="0 0 0"/>
        <body name="{side}_shank" pos="0 0 {-L('thigh')}">
          <joint name="{side}_knee" type="hinge" axis="1 0 0" range="0 160"/>
          <geom type="capsule" fromto="0 0 0 0 0 {-L('shank')}" size="{0.04*s}" mass="{M('shank')}"/>
          <site name="{side}_knee" pos="0 0 0"/>
          <site name="{side}_ankle" pos="0 0 {-L('shank')}"/>
          <site name="{side}_heel" pos="0 {-L('foot_back')} {-L('shank')-L('foot_height')}"/>
          <site name="{side}_toe" pos="0 {L('foot_front')} {-L('shank')-L('foot_height')}"/>
          <geom type="capsule" fromto="0 {-L('foot_back')} {-L('shank')-L('foot_height')} 0 {L('foot_front')} {-L('shank')-L('foot_height')}" size="{0.03*s}" mass="{M('foot')}"/>
        </body>
      </body>""")
    return "\n".join(out)
