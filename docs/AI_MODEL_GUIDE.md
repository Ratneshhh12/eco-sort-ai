# EcoSort AI — Waste Classification Model Integration Guide

## Current Status (Phase 2)

By default, EcoSort AI runs in **Development Heuristic Mode** (`model_version = "dev-heuristic-v1"`, `is_demo_mode = True`) in [ai_classifier.py](file:///c:/Users/ratne/Desktop/eco%20ai/backend/app/services/ai_classifier.py).

- **Deterministic**: Uses Pillow image statistics (RGB/HSV means and standard deviations). Never uses random numbers.
- **Honest**: The API and UI explicitly label predictions as deterministic visual estimates when no trained ML weights are loaded.
- **Feedback Loop**: Every scan and user category correction is stored in the `ai_classifications` table for future dataset curation and fine-tuning.

---

## Upgrading to a Trained ML Model (ONNX / PyTorch)

1. **Install ONNX Runtime** in `backend/.venv`:
   ```bash
   pip install onnxruntime numpy
   ```
2. **Train or Export a Waste Classifier** (e.g., MobileNetV3-Small or ViT fine-tuned on TrashNet / TACO across the 10 EcoSort AI classes) to ONNX format (`waste_classifier.onnx`).
3. **Configure `backend/.env`**:
   ```env
   AI_MODEL_PATH=/absolute/path/to/waste_classifier.onnx
   ```
4. **Update `classify_waste_image` in `backend/app/services/ai_classifier.py`**:
   - Preprocess the uploaded image (`224x224` RGB normalization)
   - Run `onnxruntime.InferenceSession(settings.AI_MODEL_PATH)`
   - Set `is_demo_mode = False` and update `model_version` to your trained model tag.
