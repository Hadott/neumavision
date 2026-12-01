import base64
import unittest
from types import SimpleNamespace
from unittest.mock import Mock, patch

import cv2
import numpy as np
from fastapi.testclient import TestClient

import api


class InferenceApiTests(unittest.TestCase):
    def test_cuda_required_for_container_startup(self):
        torch = Mock()
        with (
            patch.dict("os.environ", {"INFERENCE_REQUIRE_CUDA": "1", "INFERENCE_PRELOAD": "1",
                                      "INFERENCE_TOKEN": "test-token"}),
            patch.dict("sys.modules", {"torch": torch}),
            patch.object(api, "load_road_model") as load_road,
            patch.object(api, "load_rock_model") as load_rock,
        ):
            torch.cuda.is_available.return_value = False
            with self.assertRaisesRegex(RuntimeError, "CUDA no está disponible"):
                with TestClient(api.app):
                    self.fail("El servicio arrancó sin CUDA")
            load_road.assert_not_called()
            load_rock.assert_not_called()

            torch.cuda.is_available.return_value = True
            torch.version = SimpleNamespace(cuda="12.6")
            torch.__version__ = "2.8.0"
            with TestClient(api.app) as client:
                self.assertEqual(client.get("/health").status_code, 200)
            torch.empty.assert_called_once_with(1, device="cuda")
            load_road.assert_called_once_with(api.ROAD_WEIGHTS)
            load_rock.assert_called_once_with(api.ROCK_WEIGHTS)

    def test_valid_invalid_missing_mask_and_failure(self):
        client = TestClient(api.app)
        ok, encoded = cv2.imencode(".jpg", np.zeros((20, 30, 3), dtype=np.uint8))
        self.assertTrue(ok)
        image = encoded.tobytes()
        def fake_run(source, output, **kwargs):
            (output / "image_alarms.jpg").write_bytes(image)
            cv2.imwrite(str(output / "image_road_mask.png"), np.full((20, 30), 255, dtype=np.uint8))
            return {"width": 30, "height": 20, "segmentation": {"class_id": 1},
                    "cross_status": "evaluated", "detections": [
                        {"alarm": True, "bbox": [1, 1, 3, 3], "confidence": 0.5},
                        {"alarm": False, "bbox": [5, 5, 7, 7], "confidence": 0.5}]}
        with patch.dict("os.environ", {"INFERENCE_TOKEN": "test-token"}):
            self.assertEqual(client.post("/predict", files={"file": ("a.jpg", image)}).status_code, 401)
            headers = {"Authorization": "Bearer test-token"}
            self.assertEqual(client.post("/predict", headers=headers, files={"file": ("a.jpg", b"invalid")}).status_code, 422)
            with patch.object(api, "run", side_effect=fake_run):
                response = client.post("/predict", headers=headers, files={"file": ("a.jpg", image)})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(len(response.json()["detections"]), 1)
                self.assertEqual(len(response.json()["off_road_detections"]), 1)
                self.assertIsNotNone(response.json()["road_mask_png"])
                self.assertEqual(base64.b64decode(response.json()["overlay_jpeg"]), image)
            with patch.object(api, "run", return_value={"cross_status": "no_road_mask"}):
                self.assertEqual(client.post("/predict", headers=headers, files={"file": ("a.jpg", image)}).status_code, 422)
            with patch.object(api, "run", side_effect=RuntimeError("model failed")):
                self.assertEqual(client.post("/predict", headers=headers, files={"file": ("a.jpg", image)}).status_code, 503)


if __name__ == "__main__":
    unittest.main()
