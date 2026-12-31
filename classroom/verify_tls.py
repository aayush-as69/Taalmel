from classroom.service import create_app
from unittest.mock import patch
import http.client, json, os, secrets, ssl, subprocess, tempfile, threading
from werkzeug.serving import make_server


def main():
    if not __debug__ or not os.environ["CLASS_DSN"].endswith("_test"):
        raise RuntimeError(
            "Use an isolated classroom _test database with assertions enabled"
        )
    with patch.dict(os.environ, LOCAL_HTTP="0", CLASS_HOSTS="127.0.0.1"):
        with tempfile.TemporaryDirectory() as temp:
            cert = temp + "/public.pem"
            key = temp + "/private.pem"
            subprocess.run(
                [
                    "openssl",
                    "req",
                    "-x509",
                    "-newkey",
                    "rsa:2048",
                    "-nodes",
                    "-keyout",
                    key,
                    "-out",
                    cert,
                    "-subj",
                    "/CN=localhost",
                    "-addext",
                    "subjectAltName=IP:127.0.0.1",
                    "-days",
                    "1",
                ],
                check=True,
                stderr=subprocess.DEVNULL,
            )
            with make_server(
                "127.0.0.1", 0, create_app(), ssl_context=(cert, key)
            ) as server:
                worker = threading.Thread(target=server.serve_forever, daemon=True)
                worker.start()
                try:

                    def post(op, data, cookie=""):
                        with_context = ssl.create_default_context(cafile=cert)
                        c = http.client.HTTPSConnection(
                            "127.0.0.1",
                            server.server_port,
                            context=with_context,
                            timeout=20,
                        )
                        c.request(
                            "POST",
                            "/api/v1/" + op,
                            json.dumps(data),
                            {
                                "Content-Type": "application/json",
                                "X-Taalmel": "1",
                                "Cookie": cookie,
                            },
                        )
                        r = c.getresponse()
                        r.read()
                        assert (
                            r.headers["Cache-Control"] == "no-store"
                            and r.headers["Strict-Transport-Security"]
                            == "max-age=31536000"
                        )
                        return r.status, r.headers.get("Set-Cookie", "")

                    status, header = post(
                        "register",
                        {
                            "name": secrets.token_hex(12),
                            "password": secrets.token_hex(20),
                        },
                    )
                    assert status == 200 and all(
                        value in header
                        for value in [
                            "Secure",
                            "HttpOnly",
                            "SameSite=Strict",
                            "Max-Age=28800",
                        ]
                    )
                    cookie = header.split(";")[0]
                    assert post("home", {}, cookie)[0] == 200
                    status, header = post("logout", {}, cookie)
                    assert status == 200 and "Max-Age=0" in header
                    assert post("home", {}, cookie)[0] == 401
                    print("TLS and cookie check passed")
                finally:
                    server.shutdown()
                    worker.join()


if __name__ == "__main__":
    main()
