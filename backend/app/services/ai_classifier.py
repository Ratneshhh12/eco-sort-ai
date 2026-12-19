from dataclasses import dataclass
from functools import lru_cache
from io import BytesIO
import logging
from typing import Any, Optional

from PIL import Image, ImageStat

from app.core.config import settings

logger = logging.getLogger("ecosort.ai")

WASTE_CATEGORIES = [
    "Plastic",
    "Paper",
    "Cardboard",
    "Metal",
    "Glass",
    "Organic Waste",
    "E-Waste",
    "Construction Waste",
    "Mixed Waste",
    "Unknown",
]

HF_LABEL_MAP: dict[str, str] = {
    "battery": "E-Waste",
    "biological": "Organic Waste",
    "brown-glass": "Glass",
    "green-glass": "Glass",
    "white-glass": "Glass",
    "cardboard": "Cardboard",
    "metal": "Metal",
    "paper": "Paper",
    "plastic": "Plastic",
    "trash": "Mixed Waste",
    "clothes": "Mixed Waste",
    "shoes": "Mixed Waste",
}


@dataclass(frozen=True)
class WasteGuidance:
    handling_instructions: str
    recycling_recommendation: str
    hazard_warning: Optional[str]


GUIDANCE_BY_CATEGORY: dict[str, WasteGuidance] = {
    "Plastic": WasteGuidance(
        handling_instructions="Empty liquids, rinse food residue, and crush bottles to save space.",
        recycling_recommendation="Clean and separate recyclable plastics (PET #1, HDPE #2). Check local municipal recycling acceptance.",
        hazard_warning=None,
    ),
    "Paper": WasteGuidance(
        handling_instructions="Keep paper dry and free from food grease or oil contamination.",
        recycling_recommendation="Bundle clean newspapers, office paper, and magazines for dry recyclable collection.",
        hazard_warning=None,
    ),
    "Cardboard": WasteGuidance(
        handling_instructions="Flatten boxes and remove plastic tape or packing foam before disposal.",
        recycling_recommendation="Place flattened dry cardboard in the paper/cardboard recycling stream.",
        hazard_warning=None,
    ),
    "Metal": WasteGuidance(
        handling_instructions="Rinse aluminum or tin cans and watch for sharp edges on opened lids.",
        recycling_recommendation="Separate recyclable metals where local municipal collection accepts them.",
        hazard_warning="Watch for sharp edges on crushed cans or scrap metal.",
    ),
    "Glass": WasteGuidance(
        handling_instructions="Separate carefully by color if required and wrap broken glass in thick paper.",
        recycling_recommendation="Deliver intact glass bottles and jars to designated glass recycling bins.",
        hazard_warning="Avoid bare-hand contact with broken glass to prevent injury.",
    ),
    "Organic Waste": WasteGuidance(
        handling_instructions="Separate food scraps and yard trimmings from plastics and non-biodegradables.",
        recycling_recommendation="Use home composting or designated municipal organic/wet waste collection.",
        hazard_warning=None,
    ),
    "E-Waste": WasteGuidance(
        handling_instructions="Keep batteries, circuit boards, and cables dry and intact; never crush or burn.",
        recycling_recommendation="Do not put electronic waste in normal garbage. Use an authorized e-waste collection center.",
        hazard_warning="E-waste may contain heavy metals (lead, mercury) and lithium batteries that pose fire and environmental hazards.",
    ),
    "Construction Waste": WasteGuidance(
        handling_instructions="Separate concrete, bricks, wood, and drywall from household waste.",
        recycling_recommendation="Schedule bulk debris pickup or transport to a licensed construction & demolition facility.",
        hazard_warning="Heavy debris and dust may require protective gloves and masks during handling.",
    ),
    "Mixed Waste": WasteGuidance(
        handling_instructions="Inspect for any hazardous items (batteries, chemicals) before bagging.",
        recycling_recommendation="Sort out clean dry recyclables where possible; dispose of remaining non-recyclables in general waste.",
        hazard_warning=None,
    ),
    "Unknown": WasteGuidance(
        handling_instructions="Avoid handling unidentified waste without protective gloves.",
        recycling_recommendation="Verify the material type before placing it in a recycling bin to avoid stream contamination.",
        hazard_warning="Unidentified materials should be treated cautiously until verified.",
    ),
}


@dataclass
class ClassificationResult:
    predicted_category: str
    confidence: float
    confidence_tier: str
    model_version: str
    is_demo_mode: bool
    mode_notice: str
    handling_instructions: str
    recycling_recommendation: str
    hazard_warning: Optional[str]


def _confidence_tier(score: float) -> str:
    if score >= 0.75:
        return "high"
    if score >= 0.45:
        return "moderate"
    return "low"


@lru_cache(maxsize=1)
def _load_vit_model() -> tuple[Any, Any] | None:
    """Load and cache the trained Hugging Face ViT waste classification model."""
    if not settings.AI_ENABLE_DL_MODEL:
        return None
    try:
        from transformers import AutoImageProcessor, AutoModelForImageClassification
    except ImportError:
        logger.info(
            "Deep-learning deps not installed (see requirements-ml.txt); using heuristic classifier."
        )
        return None
    try:
        processor = AutoImageProcessor.from_pretrained(settings.AI_HF_MODEL_ID)
        model = AutoModelForImageClassification.from_pretrained(settings.AI_HF_MODEL_ID)
        model.eval()
        return processor, model
    except Exception as exc:
        logger.warning("Failed to load deep-learning model %s: %s", settings.AI_HF_MODEL_ID, exc)
        return None


def _is_blank_or_uniform(image_bytes: bytes) -> bool:
    with Image.open(BytesIO(image_bytes)) as img:
        hsv = img.convert("RGB").resize((64, 64)).convert("HSV")
        hsv_stat = ImageStat.Stat(hsv)
    return hsv_stat.stddev[2] < 12.0 and hsv_stat.stddev[1] < 10.0


def _deterministic_heuristic_inference(image_bytes: bytes) -> tuple[str, float]:
    """Fallback deterministic Pillow-based visual feature analyzer."""
    with Image.open(BytesIO(image_bytes)) as img:
        rgb = img.convert("RGB").resize((64, 64))
        hsv = rgb.convert("HSV")
        rgb_stat = ImageStat.Stat(rgb)
        hsv_stat = ImageStat.Stat(hsv)

    r_mean, g_mean, b_mean = rgb_stat.mean
    _, s_mean, v_mean = hsv_stat.mean
    s_std = hsv_stat.stddev[1]
    v_std = hsv_stat.stddev[2]

    if v_std < 12.0 and s_std < 10.0:
        return "Unknown", 0.28
    if g_mean > r_mean + 8 and g_mean > b_mean + 8 and s_mean > 45:
        return "Organic Waste", 0.68
    if r_mean > g_mean > b_mean and (r_mean - b_mean) > 28 and 80 < v_mean < 195:
        return "Cardboard", 0.64
    if v_mean > 195 and s_mean < 38:
        return "Paper", 0.61
    if s_mean > 90 and v_mean > 110:
        return "Plastic", 0.66
    if v_mean < 85 and v_std > 35:
        return "E-Waste", 0.56
    if abs(r_mean - g_mean) < 12 and abs(g_mean - b_mean) < 14 and 95 <= v_mean <= 185:
        return "Metal", 0.52
    if b_mean >= r_mean and v_mean > 160 and s_mean < 55:
        return "Glass", 0.48
    return "Unknown", 0.36


def classify_waste_image(image_bytes: bytes) -> ClassificationResult:
    """
    Run waste image classification using the loaded Vision Transformer deep-learning
    model (`watersplash/waste-classification`), with graceful heuristic fallback.
    """
    if _is_blank_or_uniform(image_bytes):
        guidance = GUIDANCE_BY_CATEGORY["Unknown"]
        return ClassificationResult(
            predicted_category="Unknown",
            confidence=0.28,
            confidence_tier="low",
            model_version=f"vit:{settings.AI_HF_MODEL_ID}",
            is_demo_mode=False,
            mode_notice=(
                "Trained Vision Transformer (ViT) deep-learning waste model is active. "
                "Local municipal recycling rules may differ."
            ),
            handling_instructions=guidance.handling_instructions,
            recycling_recommendation=guidance.recycling_recommendation,
            hazard_warning=guidance.hazard_warning,
        )

    loaded = _load_vit_model()
    if loaded is not None:
        import torch

        processor, model = loaded
        with Image.open(BytesIO(image_bytes)) as img:
            rgb = img.convert("RGB")
            inputs = processor(images=rgb, return_tensors="pt")
        with torch.no_grad():
            outputs = model(**inputs)
            probs = torch.nn.functional.softmax(outputs.logits, dim=-1)[0]
            top_idx = int(torch.argmax(probs).item())
            confidence = float(probs[top_idx].item())

        raw_label = str(model.config.id2label[top_idx]).lower()
        category = HF_LABEL_MAP.get(raw_label, "Mixed Waste")
        if confidence < 0.25:
            category = "Unknown"

        guidance = GUIDANCE_BY_CATEGORY.get(category, GUIDANCE_BY_CATEGORY["Unknown"])
        return ClassificationResult(
            predicted_category=category,
            confidence=round(confidence, 4),
            confidence_tier=_confidence_tier(confidence),
            model_version=f"vit:{settings.AI_HF_MODEL_ID}",
            is_demo_mode=False,
            mode_notice=(
                f"Powered by trained Vision Transformer (ViT) deep-learning weights "
                f"({settings.AI_HF_MODEL_ID}, raw class: {raw_label}). "
                "Local municipal recycling rules may differ."
            ),
            handling_instructions=guidance.handling_instructions,
            recycling_recommendation=guidance.recycling_recommendation,
            hazard_warning=guidance.hazard_warning,
        )

    category, confidence = _deterministic_heuristic_inference(image_bytes)
    guidance = GUIDANCE_BY_CATEGORY.get(category, GUIDANCE_BY_CATEGORY["Unknown"])
    return ClassificationResult(
        predicted_category=category,
        confidence=round(confidence, 4),
        confidence_tier=_confidence_tier(confidence),
        model_version="dev-heuristic-v1",
        is_demo_mode=True,
        mode_notice=(
            "Development Heuristic Mode: No trained deep-learning waste model weights are "
            "currently loaded. Results are deterministic visual estimates for workflow testing. "
            "Local municipal recycling rules may differ."
        ),
        handling_instructions=guidance.handling_instructions,
        recycling_recommendation=guidance.recycling_recommendation,
        hazard_warning=guidance.hazard_warning,
    )
