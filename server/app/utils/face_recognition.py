"""Pure Face-ID descriptor validation and Euclidean matching utilities."""

import math
from typing import List, Tuple

DESCRIPTOR_LENGTH = 128
FACE_MATCH_THRESHOLD = 0.55


def validate_descriptor(descriptor: List[float]) -> bool:
    if not isinstance(descriptor, list) or len(descriptor) != DESCRIPTOR_LENGTH:
        return False
    for val in descriptor:
        if not isinstance(val, (int, float)) or math.isnan(val) or math.isinf(val):
            return False
    return True


def compute_euclidean_distance(vec_a: List[float], vec_b: List[float]) -> float:
    if len(vec_a) != len(vec_b):
        raise ValueError("Face descriptors must have identical dimensions")
    return round(
        math.sqrt(sum((float(a) - float(b)) ** 2 for a, b in zip(vec_a, vec_b))),
        4,
    )


def verify_face_descriptor(
    enrolled: List[float],
    candidate: List[float],
    threshold: float = FACE_MATCH_THRESHOLD,
) -> Tuple[bool, float, float]:
    """
    Compare a live 128-d face embedding against the stored enrolled embedding.
    Returns (is_match, euclidean_distance, confidence_percent).
    """
    distance = compute_euclidean_distance(enrolled, candidate)
    is_match = distance <= threshold
    # Map distance 0.0 -> 100%, 0.55 -> ~65%, 1.0+ -> 0%
    confidence = round(max(0.0, min(100.0, (1.0 - distance) * 100.0)), 1)
    return is_match, distance, confidence
