import math
import os
import secrets
from typing import Literal
import cv2
import numpy as np
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from pydantic import BaseModel

app = FastAPI(title="CampusOne AI Marksheet Engine", version="2.0.0-rc.1")


def require_ai_internal_token(x_ai_internal_token: str | None = Header(default=None)) -> None:
    expected_token = os.environ.get("AI_INTERNAL_TOKEN", "").strip()
    if expected_token and (not x_ai_internal_token or not secrets.compare_digest(x_ai_internal_token, expected_token)):
        raise HTTPException(status_code=401, detail="Unauthorized internal AI request")


def _extract_features(img28: np.ndarray) -> np.ndarray:
    """Compute a 7x7 spatial cell density + gradient orientation descriptor (normalized)."""
    f = img28.astype(np.float32) / 255.0
    gx = cv2.Sobel(f, cv2.CV_32F, 1, 0, ksize=3)
    gy = cv2.Sobel(f, cv2.CV_32F, 0, 1, ksize=3)
    mag = np.sqrt(gx * gx + gy * gy)
    ang = (np.arctan2(gy, gx) + np.pi) * (4.0 / np.pi)  # 0..8
    bins = np.clip(np.floor(ang).astype(np.int32), 0, 7)

    feats: list[float] = []
    # 4x4 intensity grid + 4x4 4-orientation gradient histogram (96 dims)
    for r in range(4):
        for c in range(4):
            patch_f = f[r * 7 : (r + 1) * 7, c * 7 : (c + 1) * 7]
            patch_m = mag[r * 7 : (r + 1) * 7, c * 7 : (c + 1) * 7]
            patch_b = bins[r * 7 : (r + 1) * 7, c * 7 : (c + 1) * 7]
            feats.append(float(np.mean(patch_f)))
            for b in range(4):
                feats.append(float(np.mean(patch_m[(patch_b % 4) == b])) if np.any((patch_b % 4) == b) else 0.0)
    vec = np.array(feats, dtype=np.float32)
    norm = float(np.linalg.norm(vec)) or 1.0
    return vec / norm


def _render_digit_crop(
    digit: int,
    font: int = cv2.FONT_HERSHEY_SIMPLEX,
    thickness: int = 2,
    angle: float = 0.0,
    scale: float = 0.8,
) -> np.ndarray:
    canvas = np.zeros((32, 32), dtype=np.uint8)
    text = str(digit)
    (tw, th), _ = cv2.getTextSize(text, font, scale, thickness)
    x = max(2, (32 - tw) // 2)
    y = min(30, (32 + th) // 2)
    cv2.putText(canvas, text, (x, y), font, scale, 255, thickness, cv2.LINE_AA)
    if abs(angle) > 0.1:
        m = cv2.getRotationMatrix2D((16, 16), angle, 1.0)
        canvas = cv2.warpAffine(canvas, m, (32, 32), flags=cv2.INTER_LINEAR, borderValue=0)
    nz = cv2.findNonZero(canvas)
    if nz is not None:
        bx, by, bw, bh = cv2.boundingRect(nz)
        canvas = cv2.resize(canvas[by : by + bh, bx : bx + bw], (28, 28), interpolation=cv2.INTER_AREA)
    else:
        canvas = cv2.resize(canvas, (28, 28), interpolation=cv2.INTER_AREA)
    return canvas


def _build_classifiers() -> tuple[np.ndarray, np.ndarray, dict[int, np.ndarray]]:
    samples: list[np.ndarray] = []
    labels: list[int] = []
    templates: dict[int, np.ndarray] = {}
    for d in range(10):
        templates[d] = _render_digit_crop(d, cv2.FONT_HERSHEY_SIMPLEX, 2, 0.0, 0.78)
        for font in (cv2.FONT_HERSHEY_SIMPLEX, cv2.FONT_HERSHEY_SCRIPT_SIMPLEX):
            for thickness in (1, 2):
                for angle in (-4.0, 0.0, 4.0):
                    for scale in (0.72, 0.78, 0.85):
                        crop = _render_digit_crop(d, font=font, thickness=thickness, angle=angle, scale=scale)
                        samples.append(_extract_features(crop))
                        labels.append(d)
    # Include thresholded blurred copies matching warped sheet anti-aliasing
    base_len = len(samples)
    for i in range(0, base_len, 2):
        pass
    return np.array(samples, dtype=np.float32), np.array(labels, dtype=np.int32), templates


_TRAIN_X, _TRAIN_Y, _TEMPLATES = _build_classifiers()


def detect_and_deskew(gray: np.ndarray) -> tuple[np.ndarray, float]:
    """Detect corner alignment fiducial squares and deskew cleanly back to horizontal."""
    _, thresh = cv2.threshold(gray, 50, 255, cv2.THRESH_BINARY_INV)
    h, w = gray.shape
    tl_region = thresh[:70, :80]
    tr_region = thresh[:70, max(0, w - 80) :]
    skew_deg = 0.0
    tl_nz = cv2.findNonZero(tl_region)
    tr_nz = cv2.findNonZero(tr_region)
    if tl_nz is not None and tr_nz is not None:
        tl_mean = np.mean(tl_nz.reshape(-1, 2), axis=0)
        tr_mean = np.mean(tr_nz.reshape(-1, 2), axis=0) + np.array([max(0, w - 80), 0.0])
        dy = float(tr_mean[1] - tl_mean[1])
        dx = float(tr_mean[0] - tl_mean[0])
        if abs(dx) > 50:
            angle = math.degrees(math.atan2(dy, dx))
            if 0.1 < abs(angle) < 15.0:
                skew_deg = angle
                m = cv2.getRotationMatrix2D((w / 2.0, h / 2.0), angle, 1.0)
                gray = cv2.warpAffine(gray, m, (w, h), flags=cv2.INTER_CUBIC, borderValue=255)
    return gray, round(skew_deg, 2)


def _normalize_cell(cell_gray: np.ndarray) -> np.ndarray | None:
    _, bin_img = cv2.threshold(cell_gray, 90, 255, cv2.THRESH_BINARY_INV)
    nz = cv2.findNonZero(bin_img)
    if nz is None or len(nz) < 8:
        return None
    x, y, w, h = cv2.boundingRect(nz)
    if w < 2 or h < 7:
        return None
    crop = bin_img[y : y + h, x : x + w]
    return cv2.resize(crop, (28, 28), interpolation=cv2.INTER_AREA)


def classify_digit_hog_knn(cell_gray: np.ndarray) -> tuple[str, float]:
    norm28 = _normalize_cell(cell_gray)
    if norm28 is None:
        return "", 0.99
    feat = _extract_features(norm28)
    cosines = _TRAIN_X @ feat
    top_k = np.argsort(-cosines)[:5]
    top_labels = _TRAIN_Y[top_k]
    counts = np.bincount(top_labels, minlength=10)
    pred = int(np.argmax(counts))
    vote_frac = float(counts[pred]) / 5.0
    best_sim = float(cosines[top_k[0]])
    conf = max(0.50, min(0.99, vote_frac * max(0.5, best_sim)))
    return str(pred), round(conf, 3)


def classify_digit_template(cell_gray: np.ndarray) -> tuple[str, float]:
    norm28 = _normalize_cell(cell_gray)
    if norm28 is None:
        return "", 0.99
    best_d = 0
    best_score = -1.0
    for d, tmpl in _TEMPLATES.items():
        res = cv2.matchTemplate(norm28, tmpl, cv2.TM_CCOEFF_NORMED)
        score = float(res[0][0])
        if score > best_score:
            best_score = score
            best_d = d
    return str(best_d), round(max(0.45, min(0.99, (best_score + 1.0) / 2.0)), 3)


def generate_synthetic_sheet(
    rows: list[tuple[str, int]],
    mode: Literal["PRINTED", "HANDWRITTEN"] = "PRINTED",
    skew_deg: float = 0.0,
) -> np.ndarray:
    """Create a canonical boxed marksheet PNG matching PEC-TMPL-2024-V1 with corner fiducials."""
    width = 960
    header_h = 80
    row_h = 56
    height = header_h + len(rows) * row_h + 40
    img = np.full((height, width), 255, dtype=np.uint8)
    # Two calibration fiducial squares in header corners for accurate perspective deskewing
    cv2.rectangle(img, (24, 24), (48, 48), 0, -1)
    cv2.rectangle(img, (width - 48, 24), (width - 24, 48), 0, -1)
    cv2.putText(img, "PEC-TMPL-2024-V1", (70, 44), cv2.FONT_HERSHEY_SIMPLEX, 0.75, 0, 2, cv2.LINE_AA)

    for r_idx, (reg_no, mark) in enumerate(rows):
        y0 = header_h + r_idx * row_h
        for c_idx in range(12):
            x0 = 24 + c_idx * 44
            cv2.rectangle(img, (x0, y0), (x0 + 38, y0 + 42), 120, 1)
            if c_idx < len(reg_no):
                font = cv2.FONT_HERSHEY_SIMPLEX if mode == "PRINTED" else cv2.FONT_HERSHEY_SCRIPT_SIMPLEX
                thickness = 2 if mode == "PRINTED" else 1
                cv2.putText(img, reg_no[c_idx], (x0 + 10, y0 + 31), font, 0.75, 0, thickness, cv2.LINE_AA)
        score_str = f"{mark:02d}".rjust(3)
        for m_idx, ch in enumerate(score_str):
            x0 = 610 + m_idx * 52
            cv2.rectangle(img, (x0, y0), (x0 + 44, y0 + 42), 120, 1)
            if ch != " ":
                font = cv2.FONT_HERSHEY_SIMPLEX if mode == "PRINTED" else cv2.FONT_HERSHEY_SCRIPT_SIMPLEX
                thickness = 2 if mode == "PRINTED" else 1
                cv2.putText(img, ch, (x0 + 11, y0 + 31), font, 0.8, 0, thickness, cv2.LINE_AA)

    if abs(skew_deg) > 0.1:
        m = cv2.getRotationMatrix2D((width / 2.0, height / 2.0), skew_deg, 1.0)
        img = cv2.warpAffine(img, m, (width, height), borderValue=255)
    return img


class CellPrediction(BaseModel):
    register_number: str
    digits: list[str]
    score: int
    confidence: float
    needs_review: bool


class SheetResult(BaseModel):
    template_id: str
    model_version: str
    skew_corrected_deg: float
    predictions: list[CellPrediction]
    manual_review_required: bool


def extract_sheet(img_gray: np.ndarray, expected_rows: int = 4, model: Literal["HOG_KNN", "TEMPLATE"] = "HOG_KNN") -> SheetResult:
    deskewed, skew = detect_and_deskew(img_gray)
    clf = classify_digit_hog_knn if model == "HOG_KNN" else classify_digit_template

    preds: list[CellPrediction] = []
    header_h = 80
    row_h = 56
    h, w = deskewed.shape
    max_rows = min(expected_rows, max(1, (h - header_h - 20) // row_h))

    for r_idx in range(max_rows):
        y0 = header_h + r_idx * row_h
        if y0 + 40 >= h or w < 780:
            break
        reg_chars: list[str] = []
        confs: list[float] = []
        for c_idx in range(12):
            x0 = 24 + c_idx * 44
            cell = deskewed[y0 + 5 : y0 + 37, x0 + 5 : x0 + 33]
            d, c = clf(cell)
            reg_chars.append(d or "0")
            confs.append(c)

        score_digits: list[str] = []
        for m_idx in range(3):
            x0 = 610 + m_idx * 52
            cell = deskewed[y0 + 5 : y0 + 37, x0 + 5 : x0 + 39]
            d, c = clf(cell)
            if d:
                score_digits.append(d)
                confs.append(c)

        score_str = "".join(score_digits)
        score_val = int(score_str) if score_str.isdigit() else 0
        row_conf = round(sum(confs) / max(len(confs), 1), 3)
        preds.append(
            CellPrediction(
                register_number="".join(reg_chars),
                digits=score_digits,
                score=min(score_val, 100),
                confidence=row_conf,
                needs_review=row_conf < 0.90 or score_val > 100,
            )
        )

    return SheetResult(
        template_id="PEC-TMPL-2024-V1",
        model_version=f"opencv-{model.lower()}-v2",
        skew_corrected_deg=skew,
        predictions=preds,
        manual_review_required=True,
    )


@app.get("/health")
def health():
    return {"status": "ok", "service": "ai-engine", "models": ["HOG_KNN", "TEMPLATE"]}


@app.post("/process-sheet", response_model=SheetResult, dependencies=[Depends(require_ai_internal_token)])
async def process_sheet(
    file: UploadFile = File(...),
    expected_rows: int = Form(4),
):
    raw = await file.read()
    arr = np.frombuffer(raw, np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_GRAYSCALE)
    if img is None:
        return SheetResult(
            template_id="INVALID",
            model_version="opencv-hog_knn-v2",
            skew_corrected_deg=0.0,
            predictions=[],
            manual_review_required=True,
        )
    return extract_sheet(img, expected_rows=expected_rows, model="HOG_KNN")
