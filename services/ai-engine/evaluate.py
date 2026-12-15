import json
from main import extract_sheet, generate_synthetic_sheet


def evaluate_batch(mode: str, model: str, skew_deg: float) -> dict:
    ground_truth = [
        ("111423104001", 89),
        ("111423104002", 74),
        ("111423104003", 92),
        ("111423104004", 65),
        ("111423104005", 58),
    ]
    sheet_img = generate_synthetic_sheet(ground_truth, mode=mode, skew_deg=skew_deg)  # type: ignore[arg-type]
    result = extract_sheet(sheet_img, expected_rows=len(ground_truth), model=model)  # type: ignore[arg-type]

    total_chars = 0
    correct_chars = 0
    exact_fields = 0
    student_matches = 0
    manual_needed = 0

    for (exp_reg, exp_score), pred in zip(ground_truth, result.predictions):
        exp_str = str(exp_score)
        pred_str = str(pred.score)
        total_chars += len(exp_str)
        correct_chars += sum(1 for a, b in zip(exp_str, pred_str) if a == b)
        if pred.score == exp_score:
            exact_fields += 1
        if pred.register_number == exp_reg:
            student_matches += 1
        if pred.needs_review:
            manual_needed += 1

    n = max(len(ground_truth), 1)
    return {
        "mode": mode,
        "model": model,
        "skew_deg": skew_deg,
        "char_accuracy": round(correct_chars / max(total_chars, 1), 4),
        "field_accuracy": round(exact_fields / n, 4),
        "student_match_accuracy": round(student_matches / n, 4),
        "manual_correction_share": round(manual_needed / n, 4),
    }


if __name__ == "__main__":
    report = {
        "printed": {
            "hog_knn": evaluate_batch("PRINTED", "HOG_KNN", skew_deg=2.5),
            "template_corr": evaluate_batch("PRINTED", "TEMPLATE", skew_deg=2.5),
        },
        "handwritten": {
            "hog_knn": evaluate_batch("HANDWRITTEN", "HOG_KNN", skew_deg=-3.0),
            "template_corr": evaluate_batch("HANDWRITTEN", "TEMPLATE", skew_deg=-3.0),
        },
    }
    print(json.dumps(report, indent=2))
