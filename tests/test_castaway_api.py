import http.client
import json
import threading
import unittest
from http.server import HTTPServer

from api.castaway_island import handler


class CastawayApiHttpTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = HTTPServer(("127.0.0.1", 0), handler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.host, cls.port = cls.server.server_address
        cls.origin = f"http://{cls.host}:{cls.port}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def request(self, method, path="/api/castaway_island", body=None, headers=None):
        connection = http.client.HTTPConnection(self.host, self.port, timeout=5)
        connection.request(method, path, body=body, headers=headers or {})
        response = connection.getresponse()
        result = response.read()
        result_headers = dict(response.getheaders())
        status = response.status
        connection.close()
        return status, result_headers, result

    def json_post(self, payload, headers=None):
        request_headers = {"Content-Type": "application/json"}
        request_headers.update(headers or {})
        return self.request("POST", body=json.dumps(payload), headers=request_headers)

    def test_health_is_json_uncached_and_accepts_matching_origin(self):
        status, headers, body = self.request(
            "GET",
            headers={"Origin": self.origin, "X-Forwarded-Proto": "http"},
        )
        payload = json.loads(body)
        self.assertEqual(status, 200)
        self.assertTrue(payload["ok"])
        self.assertEqual(headers["Content-Type"], "application/json; charset=utf-8")
        self.assertEqual(headers["Cache-Control"], "no-store")
        self.assertEqual(headers["Access-Control-Allow-Origin"], self.origin)
        self.assertEqual(headers["X-Content-Type-Options"], "nosniff")

    def test_cross_origin_requests_are_rejected_without_wildcard_cors(self):
        status, headers, body = self.request(
            "GET",
            headers={"Origin": "https://attacker.example", "X-Forwarded-Proto": "http"},
        )
        payload = json.loads(body)
        self.assertEqual(status, 403)
        self.assertEqual(payload["code"], "origin_not_allowed")
        self.assertNotIn("Access-Control-Allow-Origin", headers)
        self.assertNotEqual(headers.get("Access-Control-Allow-Origin"), "*")

    def test_seed_summary_post_works_with_bounded_grid(self):
        status, _headers, body = self.json_post({"operation": "seed/summary", "seed": 41041, "grid": 4})
        payload = json.loads(body)
        self.assertEqual(status, 200)
        self.assertTrue(payload["ok"])
        self.assertIn("hash", payload)
        self.assertEqual(payload["grid"], 4)

    def test_malformed_parameters_return_stable_json_errors(self):
        status, headers, body = self.json_post({"operation": "seed/summary", "grid": 2.5})
        payload = json.loads(body)
        self.assertEqual(status, 400)
        self.assertEqual(payload["code"], "invalid_parameter")
        self.assertEqual(headers["Content-Type"], "application/json; charset=utf-8")
        self.assertIsInstance(payload["error"], str)

    def test_ecology_forecast_accepts_bounded_inputs(self):
        status, _headers, body = self.json_post({
            "operation": "ecology/forecast",
            "days": 3,
            "ecology": {"fish": 100, "plants": 0.6, "day": 9},
            "harvest": {"fish": 2},
        })
        payload = json.loads(body)
        self.assertEqual(status, 200)
        self.assertEqual(payload["days"], 3)
        self.assertIn("fish", payload["forecast"])
        self.assertEqual(payload["populations"]["day"], 12)

    def test_invalid_ecology_shapes_and_values_are_rejected(self):
        status, _headers, body = self.json_post({"operation": "ecology/forecast", "ecology": {"fish": "many"}})
        self.assertEqual(status, 400)
        self.assertEqual(json.loads(body)["code"], "invalid_parameter")

    def test_out_of_range_integer_seed_is_rejected_without_a_server_error(self):
        status, _headers, body = self.json_post({"operation": "seed/validate", "seed": 10**400})
        self.assertEqual(status, 400)
        self.assertEqual(json.loads(body)["code"], "invalid_parameter")

    def test_sync_writes_are_disabled_without_authenticated_server_validation(self):
        status, _headers, body = self.json_post({"operation": "sync", "items": [{"type": "scoreboard"}]})
        payload = json.loads(body)
        self.assertEqual(status, 403)
        self.assertEqual(payload["code"], "writes_disabled")
        self.assertIn("authenticated", payload["error"])

    def test_bad_json_wrong_media_type_and_oversized_body_use_json_errors(self):
        status, headers, body = self.request(
            "POST",
            body="{broken",
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 400)
        self.assertEqual(headers["Content-Type"], "application/json; charset=utf-8")
        self.assertEqual(json.loads(body)["code"], "invalid_json")

        status, _headers, body = self.request(
            "POST",
            body="{}",
            headers={"Content-Type": "text/plain"},
        )
        self.assertEqual(status, 415)
        self.assertEqual(json.loads(body)["code"], "unsupported_media_type")

        status, _headers, body = self.request(
            "POST",
            body="x" * (64_001),
            headers={"Content-Type": "application/json"},
        )
        self.assertEqual(status, 413)
        self.assertEqual(json.loads(body)["code"], "payload_too_large")

    def test_unsupported_method_returns_json_405(self):
        status, headers, body = self.request("PUT")
        payload = json.loads(body)
        self.assertEqual(status, 405)
        self.assertEqual(payload["code"], "method_not_allowed")
        self.assertEqual(headers["Content-Type"], "application/json; charset=utf-8")
        self.assertIn("POST", headers["Allow"])

    def test_head_keeps_json_headers_without_a_response_body(self):
        status, headers, body = self.request("HEAD")
        self.assertEqual(status, 200)
        self.assertGreater(int(headers["Content-Length"]), 0)
        self.assertEqual(body, b"")


if __name__ == "__main__":
    unittest.main()
