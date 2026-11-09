"""Unit test rule engine Siaga Karhutla.

Jalankan dari folder backend:
    .\\.venv\\Scripts\\python.exe -m unittest test_rule_engine -v
"""

import unittest

from main import (
    CRITICAL_HUMIDITY,
    CRITICAL_SMOKE,
    CRITICAL_TEMP,
    CRITICAL_WIND,
    WARNING_HUMIDITY,
    WARNING_SMOKE,
    WARNING_TEMP,
    WARNING_WIND,
    evaluate_risk,
)


class RuleEngineTest(unittest.TestCase):
    def test_safe_conditions(self) -> None:
        result = evaluate_risk(30.0, 70.0, 100.0, 10.0)
        self.assertEqual(result.level, "safe")
        self.assertEqual(result.severity, "info")
        self.assertEqual(len(result.reasons_id), 1)
        self.assertEqual(len(result.reasons_en), 1)

    def test_critical_temperature_boundary(self) -> None:
        result = evaluate_risk(CRITICAL_TEMP, 60.0, 100.0, 10.0)
        self.assertEqual(result.level, "critical")
        self.assertEqual(result.severity, "critical")

    def test_critical_smoke_boundary(self) -> None:
        result = evaluate_risk(30.0, 60.0, CRITICAL_SMOKE, 10.0)
        self.assertEqual(result.level, "critical")

    def test_critical_humidity_boundary(self) -> None:
        result = evaluate_risk(30.0, CRITICAL_HUMIDITY, 100.0, 10.0)
        self.assertEqual(result.level, "critical")

    def test_critical_wind_boundary(self) -> None:
        result = evaluate_risk(30.0, 60.0, 100.0, CRITICAL_WIND)
        self.assertEqual(result.level, "critical")

    def test_hot_dry_combination_is_critical(self) -> None:
        # Masing-masing di bawah ambang critical, tetapi kombinasi memicu critical.
        result = evaluate_risk(35.5, 38.0, 100.0, 10.0)
        self.assertEqual(result.level, "critical")

    def test_warning_temperature_boundary(self) -> None:
        result = evaluate_risk(WARNING_TEMP, 60.0, 100.0, 10.0)
        self.assertEqual(result.level, "warning")
        self.assertEqual(result.severity, "warning")

    def test_warning_smoke_boundary(self) -> None:
        result = evaluate_risk(30.0, 60.0, WARNING_SMOKE, 10.0)
        self.assertEqual(result.level, "warning")

    def test_warning_humidity_boundary(self) -> None:
        result = evaluate_risk(30.0, WARNING_HUMIDITY, 100.0, 10.0)
        self.assertEqual(result.level, "warning")

    def test_warning_wind_boundary(self) -> None:
        result = evaluate_risk(30.0, 60.0, 100.0, WARNING_WIND)
        self.assertEqual(result.level, "warning")

    def test_just_below_all_warning_thresholds_is_safe(self) -> None:
        result = evaluate_risk(
            WARNING_TEMP - 0.1,
            WARNING_HUMIDITY + 0.1,
            WARNING_SMOKE - 0.1,
            WARNING_WIND - 0.1,
        )
        self.assertEqual(result.level, "safe")

    def test_critical_takes_priority_over_warning(self) -> None:
        # Suhu critical + asap warning + angin warning -> tetap critical.
        result = evaluate_risk(39.0, 45.0, 350.0, 26.0)
        self.assertEqual(result.level, "critical")

    def test_reasons_are_bilingual_and_balanced(self) -> None:
        result = evaluate_risk(39.0, 30.0, 700.0, 45.0)
        self.assertEqual(len(result.reasons_id), len(result.reasons_en))
        self.assertGreaterEqual(len(result.reasons_id), 4)


if __name__ == "__main__":
    unittest.main()
