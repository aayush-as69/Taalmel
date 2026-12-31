from concurrent.futures import ThreadPoolExecutor
import secrets, unittest, os
from classroom.service import create_app, connect, generate_password_hash, grade


class Workflow(unittest.TestCase):
    def test_journey(self):
        self.assertTrue(os.environ["CLASS_DSN"].endswith("_test"))
        app = create_app()
        self.assertEqual(app.test_cli_runner().invoke(args=["migrate"]).exit_code, 0)
        code = secrets.token_hex(8)

        def call(c, op, status=200, **body):
            r = c.post("/api/v1/" + op, json=body, headers={"X-Taalmel": "1"})
            self.assertEqual(r.status_code, status, r.data)
            return r.json

        teachers = []
        for i in range(2):
            t = app.test_client()
            name = str(i) + code
            with connect() as db:
                db.execute(
                    "insert into users values(%s,%s,true)",
                    (name, generate_password_hash(code)),
                )
            call(t, "login", name=name, password=code)
            call(t, "create", title="Demo")
            teachers.append(t)
        t, other = teachers
        room = lambda: call(t, "home")["rooms"][0]
        cid = room()["id"]
        call(t, "invite", cid=cid)
        for i in range(2):
            s = app.test_client()
            call(s, "register", name="S" + str(i) + code, password=code)
            call(s, "join", invite=room()["invite"])
        call(
            t, "assign", cid=cid, lesson="transfers", maximum=1, due="2099-01-01T00:00Z"
        )
        tid = room()["tasks"][0]["id"]
        body = dict(task=tid, answers="110110101", nonce=code)
        call(s, "submit", 400, **body, score=10)
        call(s, "submit", 409, **body)
        for i in range(1, 10):
            call(s, "answer", **dict(body, answers=body["answers"][:i]))
        self.assertEqual(
            call(s, "home")["rooms"][0]["tasks"][0]["draft"]["answers"], body["answers"]
        )
        restarted = create_app().test_client()
        restarted.set_cookie("sid", s.get_cookie("sid").value)
        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(
                pool.map(lambda c: call(c, "submit", **body), [s, restarted])
            )
        self.assertEqual(results[0], results[1])
        self.assertEqual(
            len(call(restarted, "home")["rooms"][0]["tasks"][0]["work"]), 1
        )
        self.assertEqual(call(s, "submit", **body), results[0])
        call(s, "submit", 409, **dict(body, nonce="again"))
        call(other, "submit", 403, **body)
        for op in ["archive", "export", "invite", "remove", "assign"]:
            call(other, op, 403, cid=cid)
        self.assertEqual(room()["tasks"][0]["work"][0]["score"], 10)
        call(s, "submit", 409, **dict(body, answers="000000000"))
        call(
            t,
            "assign",
            cid=cid,
            lesson="delivery",
            maximum=2,
            due="2099-01-01T00:00Z",
            release="manual",
        )
        new = room()["tasks"][-1]["id"]
        other_body = dict(task=new, nonce="second", answers="010110110")
        for i in range(1, 10):
            call(s, "answer", **dict(other_body, answers=other_body["answers"][:i]))
        receipt = call(s, "submit", **other_body)["receipt"]

        def work():
            return next(
                task
                for task in call(s, "home")["rooms"][0]["tasks"]
                if task["id"] == new
            )["work"][0]

        self.assertNotIn("score", work())
        self.assertNotIn("breakdown", work())
        call(other, "report", 403, cid=cid)
        page = call(t, "report", cid=cid, limit=1)
        self.assertIsNotNone(page["next"])
        self.assertEqual(
            call(t, "report", cid=cid, after=page["next"])["rows"][0]["id"], receipt
        )
        call(other, "release", 403, cid=cid, task=new)
        call(other, "feedback", 403, cid=cid, attempt=receipt, feedback="outside")
        call(t, "feedback", cid=cid, attempt=receipt, feedback="Check R28")
        call(t, "release", cid=cid, task=new)
        self.assertEqual(work()["score"], 10)
        self.assertEqual(work()["breakdown"]["transfer"], 2)
        call(s, "hint", 403, task=new)
        call(
            t,
            "assign",
            cid=cid,
            lesson="transfers",
            maximum=1,
            due="2099-01-01T00:00Z",
            language="hi",
            variant="m7",
            hints=True,
        )
        follow = room()["tasks"][-1]["id"]
        call(s, "hint", task=follow)
        draft = call(s, "home")["rooms"][0]["tasks"][-1]
        self.assertTrue(draft["draft"]["assisted"])
        self.assertEqual(draft["language"], "hi")
        self.assertEqual(len(draft["questions"]), 10)
        self.assertNotIn("content", draft)
        self.assertEqual(work()["feedback"], "Check R28")
        self.assertIn("10", call(t, "export", cid=cid)["csv"])
        expired = room()["invite"]
        with connect() as db:
            db.execute(
                "update classes set expires=now()-interval '1 second' where id=%s",
                (cid,),
            )
        call(s, "join", 403, invite=expired)
        call(t, "invite", cid=cid)
        expired = room()["invite"]
        call(t, "revoke", cid=cid)
        call(s, "join", 403, invite=expired)
        call(other, "delete", 403, cid=cid, confirm="DELETE")
        call(t, "delete", 400, cid=cid)
        call(t, "delete", cid=cid, confirm="DELETE")
        self.assertEqual(call(s, "home")["rooms"], [])
        call(s, "logout")
        call(s, "home", 401)
        self.assertEqual(grade(["111111111"], "111111110"), (9, False))
        self.assertEqual(grade(["111111111"], "011111111"), (8, True))


class Deployment(unittest.TestCase):
    def test_shared_limits_and_headers(self):
        from unittest.mock import patch

        self.assertTrue(os.environ["CLASS_DSN"].endswith("_test"))
        with patch.dict(os.environ, LOCAL_HTTP="0", CLASS_HOSTS="localhost"):
            app = create_app()
            self.assertEqual(
                app.test_cli_runner().invoke(args=["migrate"]).exit_code, 0
            )
            clients = [app.test_client(), create_app().test_client()]
            c = clients[0]
            self.assertEqual(
                c.get("/", headers={"Host": "outside.invalid"}).status_code, 400
            )
            headers = {"X-Taalmel": "1"}
            path = "/api/v1/login"
            denied = c.post(
                path, json={}, headers={**headers, "Sec-Fetch-Site": "cross-site"}
            )
            self.assertEqual(denied.status_code, 403)
            self.assertEqual(denied.headers["Cache-Control"], "no-store")
            self.assertIn(
                "frame-ancestors 'none'", denied.headers["Content-Security-Policy"]
            )
            self.assertIn("max-age", denied.headers["Strict-Transport-Security"])
            address = "2001:db8::" + secrets.token_hex(2)
            for i in range(21):
                r = clients[i % 2].post(
                    path,
                    json={},
                    headers=headers,
                    environ_overrides={"REMOTE_ADDR": address},
                )
                self.assertEqual(r.status_code, 400 if i < 20 else 429)
            self.assertEqual(r.headers["Retry-After"], "60")
            with connect() as db:
                db.execute(
                    "update request_limits set expires=now() where address=%s",
                    (address,),
                )
            self.assertEqual(
                c.post(
                    path,
                    json={},
                    headers=headers,
                    environ_overrides={"REMOTE_ADDR": address},
                ).status_code,
                400,
            )
        with patch.dict(os.environ, LOCAL_HTTP="1", CLASS_HOSTS="outside.invalid"):
            with self.assertRaises(ValueError):
                create_app()
