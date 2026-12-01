"""BeleSiri Crop Vision: Real local ONNX CLIP computer-vision + pixel defect screening engine."""

import base64
import io
import math
import os
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
import onnxruntime as ort
from huggingface_hub import hf_hub_download
from PIL import Image, ImageOps
from tokenizers import Tokenizer

from market_service import normalize_commodity

MODEL_ID = "Xenova/clip-vit-base-patch32"
MODEL_VERSION = "clip-vit-base-patch32-onnx-quantized-v1"
CLIP_MEAN = np.array([0.48145466, 0.4578275, 0.40821073], dtype=np.float32)
CLIP_STD = np.array([0.26862954, 0.26130258, 0.27577711], dtype=np.float32)

AI_SCREENING_DISCLAIMER = (
    "Preliminary AI visual screening only — not certified grading. Computer vision cannot detect "
    "internal rot, pesticide residue, microbial contamination, or chemical quality. Final quality "
    "grades must be confirmed by an authorized BeleSiri hub inspector."
)

# Broad multi-category agricultural prompt templates for zero-shot CLIP vision inference
CROP_PROMPT_CATALOG: Dict[str, Tuple[str, List[str]]] = {
    "Tomato": ("Vegetables", ["fresh red or green tomatoes", "a crate of harvested tomato vegetables"]),
    "Spinach": ("Vegetables", ["fresh green spinach leaves palak greens", "bunched leafy green spinach crop"]),
    "Onion": ("Vegetables", ["harvested red or white onion bulbs", "a pile of dry onions in a market"]),
    "Potato": ("Vegetables", ["freshly harvested brown potato tubers", "potatoes with earthy skin in a crate"]),
    "Brinjal": ("Vegetables", ["glossy purple eggplant brinjal vegetables", "harvested brinjals"]),
    "Cabbage": ("Vegetables", ["green leafy cabbage heads", "freshly cut cabbage harvest"]),
    "Cauliflower": ("Vegetables", ["white cauliflower curds with green leaves", "harvested cauliflower"]),
    "Carrot": ("Vegetables", ["bright orange harvested carrot roots", "fresh carrots in a basket"]),
    "Beans": ("Vegetables", ["fresh green french beans pods", "harvested green string beans"]),
    "Green Chilli": ("Vegetables", ["fresh green hot chilli peppers", "harvested green chillies"]),
    "Capsicum": ("Vegetables", ["bell pepper capsicum vegetables", "green or red capsicum"]),
    "Cucumber": ("Vegetables", ["fresh green cucumbers", "harvested cucumbers"]),
    "Okra": ("Vegetables", ["fresh green okra ladyfinger pods", "harvested bhindi okra"]),
    "Drumstick": ("Vegetables", ["long green moringa drumstick pods", "harvested drumsticks"]),
    "Radish": ("Vegetables", ["white radish mooli roots", "harvested radishes"]),
    "Beetroot": ("Vegetables", ["deep red beetroot roots", "freshly harvested beetroots"]),
    "Bitter Gourd": ("Vegetables", ["green bumpy bitter gourd karela", "harvested bitter gourds"]),
    "Banana": ("Fruits", ["a bunch of yellow or green bananas", "freshly harvested banana hands"]),
    "Mango": ("Fruits", ["ripe yellow green mango fruits", "harvested mangoes in crates"]),
    "Grapes": ("Fruits", ["bunches of green or purple grapes", "freshly harvested table grapes"]),
    "Pomegranate": ("Fruits", ["bright red pomegranate fruits", "harvested pomegranates"]),
    "Papaya": ("Fruits", ["large green or yellow papaya fruits", "harvested papayas"]),
    "Watermelon": ("Fruits", ["large green striped watermelons", "harvested watermelons"]),
    "Orange": ("Fruits", ["bright orange citrus oranges", "harvested oranges"]),
    "Apple": ("Fruits", ["fresh red or green apple fruits", "harvested apples"]),
    "Guava": ("Fruits", ["fresh green or yellow guava fruits", "harvested guavas"]),
    "Chrysanthemum": ("Flowers", ["yellow or white chrysanthemum flowers for garland", "fresh chrysanthemum blossoms"]),
    "Marigold": ("Flowers", ["bright orange or yellow marigold flowers", "harvested marigold flower garlands"]),
    "Jasmine": ("Flowers", ["fresh white jasmine flower buds", "harvested white mallige jasmine blossoms"]),
    "Rose": ("Flowers", ["fresh red or pink rose flowers", "harvested rose petals and buds"]),
    "Tuberose": ("Flowers", ["fragrant white tuberose flower spikes", "harvested white tuberose buds"]),
    "Rice": ("Grains & Cereals", ["harvested paddy rice grains", "a sack of raw white rice grain"]),
    "Wheat": ("Grains & Cereals", ["golden harvested wheat grains", "dry wheat grain kernels"]),
    "Maize": ("Grains & Cereals", ["yellow corn maize cobs or kernels", "harvested maize corn"]),
    "Ragi": ("Grains & Cereals", ["red finger millet ragi grains", "harvested millet grain"]),
    "Jowar": ("Grains & Cereals", ["dry sorghum jowar millet grains", "harvested white sorghum"]),
    "Toor Dal": ("Pulses & Spices", ["yellow split pigeon pea toor dal pulses", "dried yellow lentils"]),
    "Green Gram": ("Pulses & Spices", ["small green mung bean moong pulses", "green gram seeds"]),
    "Turmeric": ("Pulses & Spices", ["fresh orange yellow turmeric rhizomes", "harvested turmeric roots"]),
    "Black Pepper": ("Pulses & Spices", ["dried dark black peppercorns", "harvested pepper spice"]),
    "Groundnut": ("Pulses & Spices", ["harvested peanut groundnut pods", "shelled peanuts"]),
}

VARIETY_PROMPTS: Dict[str, List[Tuple[str, str]]] = {
    "Tomato": [
        ("Hybrid Round Tomato", "round bright red hybrid tomatoes"),
        ("Roma / Plum Tomato", "oval plum roma tomatoes"),
        ("Naati / Local Ribbed Tomato", "slightly ribbed local farm tomatoes"),
        ("Unripe / Green Breaker Tomato", "green or turning breaker unripe tomatoes"),
    ],
    "Spinach": [
        ("Palak / Desi Leafy Spinach", "broad smooth green palak spinach leaves"),
        ("Savoy / Curly Spinach", "crinkled dark green savoy spinach leaves"),
        ("Baby Spinach", "small tender baby spinach leaves"),
    ],
    "Banana": [
        ("Yelakki / Small Sweet Banana", "small slender yellow yelakki bananas"),
        ("Cavendish / Robusta Banana", "large curved yellow or green cavendish bananas"),
        ("Raw / Cooking Plantain", "firm green unripe cooking bananas"),
    ],
    "Onion": [
        ("Bellary Red Onion", "large purplish red dry onion bulbs"),
        ("White Onion", "clean white dry onion bulbs"),
        ("Small Sambar Shallot", "cluster of small red shallot onions"),
    ],
    "Potato": [
        ("Jyoti / Red-Brown Table Potato", "oval smooth buff brown potatoes"),
        ("Fresh Earthy Field Potato", "freshly dug potatoes with soil on skin"),
    ],
    "Chrysanthemum": [
        ("Yellow Chandini Chrysanthemum", "bright yellow loose chrysanthemum flowers"),
        ("White Poornima Chrysanthemum", "white chrysanthemum flower heads"),
    ],
    "Mango": [
        ("Alphonso / Badami Mango", "golden saffron yellow mango fruit"),
        ("Totapuri Mango", "elongated green and yellow tipped mango"),
    ],
}

# Commodity-specific visual condition/defect prompt groups evaluated with CLIP
COMMODITY_DEFECT_PROMPTS: Dict[str, List[Tuple[str, str, str]]] = {
    # (defect_key, label, clip_prompt)
    "Tomato": [
        ("healthy", "Healthy & Firm", "clean smooth glossy fresh red tomatoes without bruises or cracks"),
        ("bruising", "Minor bruising", "tomatoes with soft dark bruised patches or handling dents"),
        ("cracks", "Skin cracks / splitting", "tomatoes with cracked split skin or mechanical cuts"),
        ("shrivelling", "Shrivelling / dehydration", "wrinkled shrivelled dehydrated tomatoes"),
        ("visible_rot", "Visible rot / mould", "rotting tomatoes with black sunken spots or white mould"),
    ],
    "Spinach": [
        ("healthy", "Crisp & Deep Green", "crisp dark green fresh healthy spinach leaves"),
        ("yellowing", "Leaf yellowing (chlorosis)", "spinach leaves turning pale yellow at edges"),
        ("wilting", "Leaf wilting / limpness", "wilted limp drooping dehydrated green leaves"),
        ("holes_damage", "Visible holes / torn leaves", "leafy greens with insect holes torn edges or bruising"),
        ("decay_slime", "Signs of wet decay / rot", "slimy dark rotting decaying spinach leaves"),
    ],
    "Flowers": [
        ("healthy", "Fresh intact petals", "bright fresh vibrant flowers with crisp intact petals"),
        ("wilting", "Petal wilting / drooping", "wilted drooping dull flowers losing freshness"),
        ("petal_damage", "Crushed or browned petals", "flowers with brown bruised torn or crushed petals"),
        ("stem_decay", "Visible rot / mould", "mouldy brown decaying flowers and dark wet stems"),
    ],
    "Banana": [
        ("healthy", "Clean & Even Ripeness", "clean fresh yellow or green bananas with intact skin"),
        ("ripeness_spots", "Advanced ripeness spotting", "very ripe yellow bananas speckled with brown sugar spots"),
        ("bruising", "Skin bruising / scuffing", "bananas with dark bruised sunken marks and damaged peel"),
        ("visible_rot", "Visible stem/peel decay", "rotting blackened decaying bananas with mould"),
    ],
    "Tubers_Bulbs": [
        ("healthy", "Firm & Dry Skin", "clean firm dry cured onions or potatoes without rot"),
        ("cuts_bruising", "Cuts / skinning / bruising", "potatoes or onions with peeled cuts scratches or dark bruises"),
        ("sprouting_greening", "Sprouting or greening", "sprouting bulbs or green-tinged potato skins"),
        ("visible_rot", "Visible rot / mould", "rotting soft onions or potatoes with black rot or white mould"),
    ],
    "Default": [
        ("healthy", "Fresh & Good Condition", "clean bright fresh harvested agricultural produce in good condition"),
        ("bruising", "Minor bruising / cuts", "agricultural produce showing bruising scratches or surface dents"),
        ("discoloration", "Discoloration / wilting", "discolored faded wilted agricultural produce"),
        ("visible_rot", "Shrivelling / mould-like growth", "shrivelling rotting agricultural produce with mould spots"),
    ],
}


def _defect_group_for(commodity: str) -> str:
    norm = normalize_commodity(commodity)
    if norm in ("Tomato", "Spinach", "Banana"):
        return norm
    if norm in ("Chrysanthemum", "Marigold", "Jasmine", "Rose", "Tuberose"):
        return "Flowers"
    if norm in ("Onion", "Potato", "Carrot", "Beetroot", "Radish"):
        return "Tubers_Bulbs"
    return "Default"


class _ClipZeroShotEngine:
    """Lazy-loading local ONNX CLIP ViT-B/32 zero-shot classifier & defect scorer."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._loaded = False
        self._vision_sess: Optional[ort.InferenceSession] = None
        self._text_sess: Optional[ort.InferenceSession] = None
        self._tokenizer: Optional[Tokenizer] = None
        self._bos_id: int = 49406
        self._eos_id: int = 49407
        self._crop_names: List[str] = []
        self._crop_embeds: Optional[np.ndarray] = None
        self._multi_crop_embed: Optional[np.ndarray] = None
        self._text_cache: Dict[str, np.ndarray] = {}

    def _ensure_loaded(self) -> None:
        if self._loaded:
            return
        with self._lock:
            if self._loaded:
                return
            try:
                v_path = hf_hub_download(MODEL_ID, "onnx/vision_model_quantized.onnx", local_files_only=True)
                t_path = hf_hub_download(MODEL_ID, "onnx/text_model_quantized.onnx", local_files_only=True)
                tok_path = hf_hub_download(MODEL_ID, "tokenizer.json", local_files_only=True)
            except Exception:
                v_path = hf_hub_download(MODEL_ID, "onnx/vision_model_quantized.onnx")
                t_path = hf_hub_download(MODEL_ID, "onnx/text_model_quantized.onnx")
                tok_path = hf_hub_download(MODEL_ID, "tokenizer.json")

            self._vision_sess = ort.InferenceSession(v_path, providers=["CPUExecutionProvider"])
            self._text_sess = ort.InferenceSession(t_path, providers=["CPUExecutionProvider"])
            self._tokenizer = Tokenizer.from_file(tok_path)
            self._bos_id = self._tokenizer.token_to_id("<|startoftext|>") or 49406
            self._eos_id = self._tokenizer.token_to_id("<|endoftext|>") or 49407

            # Precompute averaged L2-normalized embeddings for all 41+ BeleSiri commodities
            names: List[str] = []
            vecs: List[np.ndarray] = []
            all_prompts: List[str] = []
            slices: List[Tuple[int, int]] = []
            for crop, (_, templates) in CROP_PROMPT_CATALOG.items():
                start = len(all_prompts)
                all_prompts.extend(templates)
                slices.append((start, len(all_prompts)))
                names.append(crop)

            # Batch encode all crop prompts + multi-commodity reference prompt
            all_prompts.append("a mixed pile or basket containing multiple different vegetables, fruits, or crops together")
            encoded = self.encode_texts(all_prompts)

            for idx, (s, e) in enumerate(slices):
                avg = encoded[s:e].mean(axis=0)
                avg = avg / max(float(np.linalg.norm(avg)), 1e-8)
                vecs.append(avg)

            self._crop_names = names
            self._crop_embeds = np.stack(vecs, axis=0)
            self._multi_crop_embed = encoded[-1]
            self._loaded = True

    def encode_texts(self, prompts: List[str]) -> np.ndarray:
        assert self._tokenizer is not None and self._text_sess is not None
        uncached = [p for p in prompts if p not in self._text_cache]
        if uncached:
            rows = []
            for p in uncached:
                core = self._tokenizer.encode(p).ids[:75]
                seq = [self._bos_id] + core + [self._eos_id]
                seq = seq + [self._eos_id] * (77 - len(seq))
                rows.append(seq[:77])
            arr = np.array(rows, dtype=np.int64)
            out = self._text_sess.run(None, {"input_ids": arr})[0]
            norms = np.linalg.norm(out, axis=-1, keepdims=True)
            normed = out / np.maximum(norms, 1e-8)
            for p, vec in zip(uncached, normed):
                self._text_cache[p] = vec
        return np.stack([self._text_cache[p] for p in prompts], axis=0)

    def encode_image(self, pil_img: Image.Image) -> np.ndarray:
        self._ensure_loaded()
        assert self._vision_sess is not None
        w, h = pil_img.size
        scale = 224.0 / min(w, h)
        nw, nh = max(224, int(round(w * scale))), max(224, int(round(h * scale)))
        resized = pil_img.resize((nw, nh), Image.Resampling.BICUBIC)
        left = (nw - 224) // 2
        top = (nh - 224) // 2
        cropped = resized.crop((left, top, left + 224, top + 224))
        arr = (np.asarray(cropped, dtype=np.float32) / 255.0 - CLIP_MEAN) / CLIP_STD
        px = arr.transpose(2, 0, 1)[None, ...]
        emb = self._vision_sess.run(None, {"pixel_values": px})[0][0]
        return emb / max(float(np.linalg.norm(emb)), 1e-8)

    def score_crops(self, img_embed: np.ndarray) -> List[Tuple[str, float]]:
        self._ensure_loaded()
        assert self._crop_embeds is not None
        logits = (self._crop_embeds @ img_embed) * 100.0
        exp_l = np.exp(logits - np.max(logits))
        probs = exp_l / np.sum(exp_l)
        ranked = sorted(
            [(name, float(prob)) for name, prob in zip(self._crop_names, probs)],
            key=lambda x: x[1],
            reverse=True,
        )
        return ranked

    def multi_commodity_score(self, img_embed: np.ndarray) -> float:
        self._ensure_loaded()
        assert self._multi_crop_embed is not None
        return float(np.dot(self._multi_crop_embed, img_embed))

    def score_prompts(self, img_embed: np.ndarray, prompts: List[str]) -> List[float]:
        self._ensure_loaded()
        txt_embeds = self.encode_texts(prompts)
        logits = (txt_embeds @ img_embed) * 100.0
        exp_l = np.exp(logits - np.max(logits))
        probs = exp_l / np.sum(exp_l)
        return [float(p) for p in probs]


_CLIP_ENGINE = _ClipZeroShotEngine()


def decode_base64_image(data_url_or_b64: str) -> Image.Image:
    raw = data_url_or_b64.strip()
    if "," in raw and raw.startswith("data:"):
        raw = raw.split(",", 1)[1]
    img_bytes = base64.b64decode(raw, validate=False)
    img = Image.open(io.BytesIO(img_bytes))
    img = ImageOps.exif_transpose(img).convert("RGB")
    if img.width < 32 or img.height < 32:
        raise ValueError("Uploaded image resolution is too small (<32px) for visual inspection.")
    return img


def compute_pixel_surface_metrics(pil_img: Image.Image) -> Dict[str, Any]:
    """Objective CV surface & image-quality measurement using NumPy on the uploaded photo."""
    sample = pil_img.resize((224, 224), Image.Resampling.BILINEAR)
    rgb = np.asarray(sample, dtype=np.float32)
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    luma = 0.299 * r + 0.587 * g + 0.114 * b
    mean_luma = float(np.mean(luma))
    std_luma = float(np.std(luma))

    # Gradient / edge sharpness indicator
    dx = np.abs(luma[:, 1:] - luma[:, :-1])
    dy = np.abs(luma[1:, :] - luma[:-1, :])
    edge_energy = float((np.mean(dx) + np.mean(dy)) * 5.0)

    # Central 70% ROI for produce surface pigments (reduces background bias)
    roi = rgb[34:190, 34:190, :]
    rr, gg, bb = roi[:, :, 0], roi[:, :, 1], roi[:, :, 2]
    max_c = np.maximum(np.maximum(rr, gg), bb)
    min_c = np.minimum(np.minimum(rr, gg), bb)
    sat = np.where(max_c > 1.0, (max_c - min_c) / max_c, 0.0)

    green_ratio = float(np.mean((gg > rr + 12) & (gg > bb + 10) & (sat > 0.15)))
    red_orange_ratio = float(np.mean((rr > gg + 18) & (rr > bb + 20) & (sat > 0.22)))
    yellow_chlorosis_ratio = float(
        np.mean((rr > 135) & (gg > 120) & (bb < 95) & (np.abs(rr - gg) < 48) & (sat > 0.22))
    )
    dark_bruise_spot_ratio = float(np.mean((max_c < 72) & (sat < 0.45)))
    pale_mould_spot_ratio = float(np.mean((min_c > 195) & (sat < 0.12)))

    image_quality_ok = (26.0 <= mean_luma <= 242.0) and (std_luma >= 12.0) and (edge_energy >= 12.0)
    quality_notes: List[str] = []
    if mean_luma < 26.0:
        quality_notes.append("Image is very dark; lighting insufficient for reliable surface damage estimation.")
    elif mean_luma > 242.0:
        quality_notes.append("Image appears overexposed/washed out.")
    if std_luma < 12.0 or edge_energy < 12.0:
        quality_notes.append("Low surface texture contrast or blur detected.")

    return {
        "width": pil_img.width,
        "height": pil_img.height,
        "mean_luma": round(mean_luma, 1),
        "contrast_std": round(std_luma, 1),
        "edge_sharpness": round(edge_energy, 1),
        "green_pigment_pct": round(green_ratio * 100.0, 1),
        "red_orange_pigment_pct": round(red_orange_ratio * 100.0, 1),
        "yellowing_pct": round(yellow_chlorosis_ratio * 100.0, 1),
        "dark_spot_pct": round(dark_bruise_spot_ratio * 100.0, 1),
        "pale_patch_pct": round(pale_mould_spot_ratio * 100.0, 1),
        "image_quality_ok": image_quality_ok,
        "image_quality_notes": quality_notes,
    }


def _evaluate_commodity_defects(
    commodity: str,
    avg_embed: np.ndarray,
    surface: Dict[str, Any],
) -> Dict[str, Any]:
    group = _defect_group_for(commodity)
    defect_specs = COMMODITY_DEFECT_PROMPTS.get(group, COMMODITY_DEFECT_PROMPTS["Default"])
    prompts = [spec[2] for spec in defect_specs]
    probs = _CLIP_ENGINE.score_prompts(avg_embed, prompts)

    scored = [
        {"key": k, "label": lbl, "probability": round(p, 4)}
        for (k, lbl, _), p in zip(defect_specs, probs)
    ]
    healthy_prob = scored[0]["probability"]
    defect_entries = sorted(scored[1:], key=lambda d: d["probability"], reverse=True)

    # Combine CLIP visual defect scores + pixel measurements per commodity rules
    dark_pct = float(surface["dark_spot_pct"])
    yellow_pct = float(surface["yellowing_pct"])
    pale_pct = float(surface["pale_patch_pct"])

    detected_defects: List[str] = []
    for d in defect_entries:
        if d["probability"] >= 0.22:
            detected_defects.append(d["label"])

    if not surface["image_quality_ok"]:
        est_damage_pct = None
    else:
        raw_model_damage = sum(d["probability"] * (idx + 1) * 6.5 for idx, d in enumerate(defect_entries))
        if group == "Spinach":
            pixel_stress = yellow_pct * 0.40 + dark_pct * 0.35 + pale_pct * 0.15
        elif group == "Flowers":
            pixel_stress = dark_pct * 0.35 + pale_pct * 0.10
        elif group == "Tomato":
            pixel_stress = dark_pct * 0.42 + pale_pct * 0.18
        else:
            pixel_stress = dark_pct * 0.30 + pale_pct * 0.12
        est_damage_pct = round(min(48.0, max(0.5, (raw_model_damage * 0.55) + (pixel_stress * 0.45))), 1)

    # Add pixel-corroborated observable notes when clear
    if surface["image_quality_ok"]:
        if group == "Spinach" and yellow_pct >= 18.0 and "Leaf yellowing (chlorosis)" not in detected_defects:
            detected_defects.append("Visible leaf yellowing / chlorosis")
        if dark_pct >= 28.0 and not any("rot" in x.lower() or "bruis" in x.lower() for x in detected_defects):
            detected_defects.append("Dark bruised or sunken surface patches")

    if not detected_defects:
        detected_defects = ["No major external defects flagged visually"]

    # Preliminary visual quality & Grade A/B/C suggestion (strictly screening only)
    rot_prob = next((d["probability"] for d in defect_entries if "rot" in d["key"] or "decay" in d["key"]), 0.0)
    if not surface["image_quality_ok"]:
        vis_condition = "Unclear (Manual Inspection Required)"
        est_quality = "Uncertain"
        prelim_grade = None
    elif rot_prob >= 0.38 or (est_damage_pct is not None and est_damage_pct >= 16.0):
        vis_condition = "Moderate-to-High Surface Stress / Possible Decay"
        est_quality = "Low / Salvage Attention"
        prelim_grade = "C"
    elif healthy_prob >= 0.30 and (est_damage_pct is None or est_damage_pct <= 5.5):
        vis_condition = "Good"
        est_quality = "Good"
        prelim_grade = "A"
    elif (est_damage_pct is None or est_damage_pct <= 11.5):
        vis_condition = f"Fair ({defect_entries[0]['label']})"
        est_quality = "Fair"
        prelim_grade = "B"
    else:
        vis_condition = f"Visible Stress ({defect_entries[0]['label']})"
        est_quality = "Processing / Urgent Dispatch"
        prelim_grade = "C"

    return {
        "criteria_group": group,
        "criteria_checked": [lbl for _, lbl, _ in defect_specs[1:]],
        "visible_condition": vis_condition,
        "estimated_visual_quality": est_quality,
        "preliminary_grade": prelim_grade,
        "visible_defects": detected_defects,
        "estimated_damage_pct": est_damage_pct,
        "defect_probabilities": scored,
    }


def analyze_produce_images(
    images: List[str],
    crop_hint: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Run genuine zero-shot CLIP vision classification + surface defect analysis across 1..4 photos.
    Never returns hardcoded crops or pretends unreadable uploads are clear.
    """
    if not images:
        raise ValueError("At least one produce photograph is required for Crop Vision analysis.")

    decoded: List[Image.Image] = [decode_base64_image(raw) for raw in images[:4]]
    embeds = [_CLIP_ENGINE.encode_image(img) for img in decoded]
    avg_embed = np.mean(np.stack(embeds, axis=0), axis=0)
    avg_embed = avg_embed / max(float(np.linalg.norm(avg_embed)), 1e-8)

    # Surface analysis averaged across uploaded photos
    surfaces = [compute_pixel_surface_metrics(img) for img in decoded]
    avg_surface = {
        "image_count": len(decoded),
        "dimensions": [f"{s['width']}x{s['height']}" for s in surfaces],
        "mean_luma": round(float(np.mean([s["mean_luma"] for s in surfaces])), 1),
        "contrast_std": round(float(np.mean([s["contrast_std"] for s in surfaces])), 1),
        "edge_sharpness": round(float(np.mean([s["edge_sharpness"] for s in surfaces])), 1),
        "green_pigment_pct": round(float(np.mean([s["green_pigment_pct"] for s in surfaces])), 1),
        "red_orange_pigment_pct": round(float(np.mean([s["red_orange_pigment_pct"] for s in surfaces])), 1),
        "yellowing_pct": round(float(np.mean([s["yellowing_pct"] for s in surfaces])), 1),
        "dark_spot_pct": round(float(np.mean([s["dark_spot_pct"] for s in surfaces])), 1),
        "pale_patch_pct": round(float(np.mean([s["pale_patch_pct"] for s in surfaces])), 1),
        "image_quality_ok": any(s["image_quality_ok"] for s in surfaces),
        "image_quality_notes": list({n for s in surfaces for n in s["image_quality_notes"]}),
    }

    ranked_crops = _CLIP_ENGINE.score_crops(avg_embed)
    top_crop, top_conf = ranked_crops[0]
    second_crop, second_conf = ranked_crops[1]
    margin = top_conf - second_conf

    # Identify if farmer passed a manual hint, while preserving authentic model detection
    evaluated_crop = normalize_commodity(crop_hint) if crop_hint else top_crop

    # Multi-commodity check (secondary crops close in probability or CLIP mixed scene score > 0.24)
    multi_score = _CLIP_ENGINE.multi_commodity_score(avg_embed)
    secondary_crops = [
        {"commodity": c, "confidence": round(p, 4)}
        for c, p in ranked_crops[1:4]
        if p >= max(0.14, top_conf * 0.55)
    ]

    # Variety prediction if defined for the detected crop
    detected_variety = "Unknown / Standard"
    if evaluated_crop in VARIETY_PROMPTS:
        v_specs = VARIETY_PROMPTS[evaluated_crop]
        v_probs = _CLIP_ENGINE.score_prompts(avg_embed, [p for _, p in v_specs])
        best_idx = int(np.argmax(v_probs))
        if v_probs[best_idx] >= 0.30:
            detected_variety = f"{v_specs[best_idx][0]} ({round(v_probs[best_idx] * 100)}% match)"

    defect_res = _evaluate_commodity_defects(evaluated_crop, avg_embed, avg_surface)

    uncertain = (
        (not avg_surface["image_quality_ok"])
        or (top_conf < 0.22)
        or (margin < 0.03)
    )
    manual_recommended = uncertain or (defect_res["preliminary_grade"] in ("C", None)) or bool(secondary_crops)

    if not avg_surface["image_quality_ok"]:
        recommendation = (
            "Image lighting or sharpness is insufficient for reliable automated screening. "
            "Retake photo in daylight or route directly to physical hub inspection."
        )
    elif uncertain:
        recommendation = (
            "Model confidence is moderate/uncertain between candidate crops "
            f"({top_crop} vs {second_crop}). Confirm crop manually and proceed to physical hub inspection."
        )
    else:
        recommendation = (
            "Proceed to physical quality inspection at your assigned BeleSiri Hub to confirm final certified grade."
        )

    return {
        "model_name": MODEL_ID,
        "model_version": MODEL_VERSION,
        "runtime": "onnxruntime-cpu",
        "analyzed_at": datetime.now(timezone.utc).isoformat(),
        "preliminary_screening_only": True,
        "detected_crop": top_crop,
        "evaluated_for_crop": evaluated_crop,
        "detected_variety": detected_variety,
        "confidence": round(top_conf, 4),
        "confidence_pct": round(top_conf * 100.0, 1),
        "candidate_crops": [
            {"commodity": c, "confidence": round(p, 4), "confidence_pct": round(p * 100.0, 1)}
            for c, p in ranked_crops[:5]
        ],
        "secondary_commodities": secondary_crops,
        "multi_commodity_signal": round(multi_score, 4),
        "uncertain": uncertain,
        "manual_inspection_recommended": manual_recommended,
        "recommendation": recommendation,
        "visible_condition": defect_res["visible_condition"],
        "estimated_visual_quality": defect_res["estimated_visual_quality"],
        "preliminary_grade": defect_res["preliminary_grade"],
        "visible_defects": defect_res["visible_defects"],
        "estimated_damage_pct": defect_res["estimated_damage_pct"],
        "evaluation_criteria": {
            "group": defect_res["criteria_group"],
            "parameters_checked": defect_res["criteria_checked"],
        },
        "pixel_metrics": avg_surface,
        "disclaimer": AI_SCREENING_DISCLAIMER,
    }
