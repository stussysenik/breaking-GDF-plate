from __future__ import annotations

import json

import numpy as np

from bf.dance_doc import dance_doc_to_move, move_to_dance_doc, validate_dance_doc
from bf.moves import MOVES, build_combo_keypoints


def test_move_dance_doc_round_trip_keypoints():
    for move in MOVES:
        doc = move_to_dance_doc(move, {"height_mm": 1750.0, "mass_kg": 70.0})
        assert validate_dance_doc(doc) == []
        move2 = dance_doc_to_move(doc)
        kp1, _ = build_combo_keypoints([move], 1750.0, 60.0)
        kp2, _ = build_combo_keypoints([move2], 1750.0, 60.0)
        assert kp1.shape == kp2.shape
        assert np.max(np.abs(kp1 - kp2)) <= 1e-6


def test_dance_doc_validation_names_missing_field():
    doc = move_to_dance_doc(MOVES[0])
    doc.pop("schema")
    errs = validate_dance_doc(doc)
    assert any("schema" in e for e in errs)
