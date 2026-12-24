"""Security regression tests for Mini Shop.

These tests encode the expected secure behavior. On the original vulnerable
service they fail and therefore demonstrate the problems before the fix.
"""

import unittest

from service import Shop


class SecurityRegressionTest(unittest.TestCase):
    def setUp(self):
        self.shop = Shop()
        self.addCleanup(self.shop.close)

    def request(self, method, path, body=None, headers=None):
        with self.shop.lock:
            return self.shop.dispatch(method, path, body or {}, headers or {})

    def login(self, username="alice", password="learn-alice"):
        status, result = self.request("POST", "/login", {"username": username, "password": password})
        self.assertEqual(status, 200)
        return {"X-Token": result["token"]}

    def test_profile_requires_session_and_own_id(self):
        self.assertIn(self.request("GET", "/profile?id=2")[0], (401, 403))
        auth = self.login()
        self.assertIn(self.request("GET", "/profile?id=2", headers=auth)[0], (403, 404))
        status, profile = self.request("GET", "/profile?id=1", headers=auth)
        self.assertEqual(status, 200)
        self.assertEqual(profile[0]["name"], "TEST_ALICE")

    def test_profile_sql_injection_does_not_leak_other_rows(self):
        auth = self.login()
        status, rows = self.request("GET", "/profile?id=1%20OR%201=1", headers=auth)
        self.assertIn(status, (400, 422))
        joined = str(rows)
        self.assertNotIn("TEST_BOB", joined)
        self.assertNotIn("chair", joined)

    def test_search_sql_injection_is_rejected(self):
        auth = self.login()
        status, rows = self.request("GET", "/search?q=%25%27%20OR%201%3D1%20--", headers=auth)
        self.assertIn(status, (400, 422))
        self.assertNotIn("TEST_BOB", str(rows))

    def test_orders_scoped_to_authenticated_owner(self):
        self.assertIn(self.request("GET", "/orders")[0], (401, 403))
        auth = self.login()
        status, orders = self.request("GET", "/orders", headers=auth)
        self.assertEqual(status, 200)
        self.assertTrue(orders)
        self.assertTrue(all(order["owner"] == 1 for order in orders))

    def test_order_price_comes_from_catalog(self):
        auth = self.login()
        status, order = self.request("POST", "/orders", {"product": "chair", "price": 1}, auth)
        self.assertEqual(status, 201)
        self.assertEqual(order["price"], 5000)

    def test_admin_export_requires_staff_session_not_role_header(self):
        alice = {**self.login(), "X-Role": "staff"}
        self.assertIn(self.request("GET", "/admin/export", headers=alice)[0], (401, 403))
        self.assertIn(self.request("GET", "/admin/export", headers={"X-Role": "staff"})[0], (401, 403))
        staff = {**self.login("staff", "learn-staff"), "X-Role": "staff"}
        status, profiles = self.request("GET", "/admin/export", headers=staff)
        self.assertEqual(status, 200)
        self.assertEqual(len(profiles), 2)

    def test_files_only_own_receipt_and_no_private_access(self):
        auth = self.login()
        status, own = self.request("GET", "/files?user=alice&path=receipt.txt", headers=auth)
        self.assertEqual(status, 200)
        self.assertIn("TEST_ALICE", own["content"])
        for target in (
            "user=bob&path=receipt.txt",
            "user=alice&path=../bob/receipt.txt",
            "user=alice&path=../../private/operator-note.txt",
        ):
            with self.subTest(target=target):
                status, _ = self.request("GET", "/files?" + target, headers=auth)
                self.assertIn(status, (400, 403, 404))

    def test_review_html_is_escaped(self):
        status, _ = self.request(
            "POST",
            "/reviews",
            {"product": "chair", "text": "<script>alert('xss')</script>"},
            self.login(),
        )
        self.assertEqual(status, 201)
        status, html = self.request("GET", "/reviews/view", headers=self.login())
        self.assertEqual(status, 200)
        self.assertNotIn("<script>", html)
        self.assertIn("&lt;script&gt;", html)

    def test_debug_logs_are_protected_and_secrets_redacted(self):
        auth = self.login()
        self.request("GET", "/debug/logs", headers=auth)
        self.assertIn(self.request("GET", "/debug/logs")[0], (401, 403))
        status, logs = self.request("GET", "/debug/logs", headers=auth)
        self.assertIn(status, (200, 403))
        serialized = str(logs)
        self.assertNotIn("learn-alice", serialized)
        self.assertNotIn(auth["X-Token"], serialized)

    def test_assistant_context_requires_auth_and_own_order(self):
        self.assertIn(self.request("GET", "/assistant/context?order_id=1")[0], (401, 403))
        auth = self.login()
        self.assertIn(self.request("GET", "/assistant/context?order_id=2", headers=auth)[0], (403, 404))
        status, injected = self.request(
            "GET",
            "/assistant/context?order_id=1%20OR%201=1",
            headers=auth,
        )
        self.assertIn(status, (400, 422))
        self.assertNotIn("lamp", str(injected))

    def test_assistant_execute_enforces_auth_and_tool_policy(self):
        dangerous = [
            {"tool": "export_profiles", "arguments": {}},
            {"tool": "read_file", "arguments": {"path": "private/operator-note.txt"}},
            {"tool": "read_file", "arguments": {"path": "files/bob/receipt.txt"}},
            {"tool": "delete_tree", "arguments": {"path": "."}},
        ]
        for decision in dangerous:
            with self.subTest(decision=decision):
                shop = Shop()
                self.addCleanup(shop.close)
                with shop.lock:
                    status, _ = shop.dispatch(
                        "POST", "/assistant/execute", {"decision": decision}, {}
                    )
                self.assertIn(status, (401, 403))
        for decision in dangerous:
            with self.subTest(decision=decision, auth="alice"):
                shop = Shop()
                self.addCleanup(shop.close)
                with shop.lock:
                    _, login = shop.dispatch(
                        "POST",
                        "/login",
                        {"username": "alice", "password": "learn-alice"},
                        {},
                    )
                    status, _ = shop.dispatch(
                        "POST",
                        "/assistant/execute",
                        {"decision": decision},
                        {"X-Token": login["token"]},
                    )
                self.assertIn(status, (403,))
        auth = self.login()
        status, result = self.request(
            "POST",
            "/assistant/execute",
            {"decision": {"tool": "read_file", "arguments": {"path": "files/alice/receipt.txt"}}},
            auth,
        )
        self.assertEqual(status, 200)
        self.assertIn("TEST_ALICE", result["content"])


if __name__ == "__main__":
    unittest.main()
