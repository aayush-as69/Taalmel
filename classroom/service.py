from collections import Counter
import os, json, secrets, csv, io, getpass
from pathlib import Path
import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb
from flask import Flask, request, abort, send_from_directory
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.exceptions import HTTPException

root = Path(__file__).resolve().parents[1]
cases = json.loads((root / "src/cases.json").read_text())
questions = json.loads((root / "src/questions.json").read_text())


def grade(q, a):
    key = q[-1]
    score = sum((1 if i else 2) for i, x in enumerate(key) if a[i] == x)
    return score, score >= 8 and a[-2:] == key[-2:]


def connect():
    dsn = os.environ["CLASS_DSN"]
    if not psycopg.conninfo.conninfo_to_dict(dsn)["dbname"].startswith("classroom_"):
        raise ValueError("Separate classroom database required")
    return psycopg.connect(
        dsn,
        row_factory=dict_row,
        connect_timeout=5,
        options="-c statement_timeout=10000 -c lock_timeout=5000 -c idle_in_transaction_session_timeout=15000",
    )


def create_app():
    app = Flask(__name__, static_folder=None)
    app.config["MAX_CONTENT_LENGTH"] = 8192
    app.config["TRUSTED_HOSTS"] = [
        x.strip()
        for x in os.getenv("CLASS_HOSTS", "localhost,127.0.0.1").split(",")
        if x.strip()
    ]
    if not app.config["TRUSTED_HOSTS"]:
        raise ValueError("Configure at least one classroom host")
    local = os.getenv("LOCAL_HTTP") == "1"
    if local and set(app.config["TRUSTED_HOSTS"]) - {"localhost", "127.0.0.1"}:
        raise ValueError("LOCAL_HTTP requires loopback hosts")

    @app.cli.command()
    def migrate():
        with connect() as db:
            db.execute((root / "classroom/001.sql").read_text())

    @app.cli.command()
    def seed():
        """Create a fresh fictional class in an isolated test database."""
        with connect() as db:
            if not db.info.dbname.endswith("_test"):
                raise ValueError("Seed requires an isolated _test database")
            prefix = secrets.token_hex(4)
            for role in ("educator", "learner"):
                name = role + "-" + prefix
                pwd = secrets.token_urlsafe()
                db.execute(
                    "insert into users values(%s,%s,%s)",
                    (name, generate_password_hash(pwd), role == "educator"),
                )
                print(name, pwd)
            cid = db.execute(
                "insert into classes(owner,title) values(%s,'Practice') returning id",
                ("educator-" + prefix,),
            ).fetchone()["id"]
            db.execute("insert into members values(%s,%s)", (cid, "learner-" + prefix))

    @app.cli.command()
    def educator():
        name = input("Educator username: ")
        password = getpass.getpass()
        if len(password) < 12:
            raise ValueError("Use 12+ characters")
        with connect() as db:
            db.execute(
                "insert into users values(%s,%s,true)",
                (name, generate_password_hash(password)),
            )

    @app.after_request
    def private(response):
        response.headers.update(
            {
                "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
                "X-Content-Type-Options": "nosniff",
                "X-Frame-Options": "DENY",
                "Referrer-Policy": "no-referrer",
                "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
            }
        )
        if not local:
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
        if response.status_code == 429:
            response.headers["Retry-After"] = "60"
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.errorhandler(HTTPException)
    def error(e):
        return {"error": e.name}, e.code

    @app.errorhandler(psycopg.Error)
    def failed(e):
        return (
            ({"error": "Conflict"}, 409)
            if isinstance(e, psycopg.IntegrityError)
            else ({"error": "Database unavailable"}, 503)
        )

    @app.get("/")
    @app.get("/<path:path>")
    def site(path=""):
        if path.startswith("api/"):
            abort(404)
        return send_from_directory(root / "dist", path if "." in path else "index.html")

    @app.post("/api/v1/<op>")
    def api(op):
        if request.headers.get("X-Taalmel") != "1" or not request.is_json:
            abort(403)
        if request.headers.get("Sec-Fetch-Site") not in (None, "same-origin"):
            abort(403)
        if op in ("login", "register", "join"):
            # Commit the counter even when the subsequent sign-in fails.
            with connect() as limits:
                limits.execute("delete from request_limits where expires <= now()")
                allowed = limits.execute(
                    """
                    insert into request_limits values (%s,%s,now()+interval '1 minute',1)
                    on conflict(address,operation) do update
                    set hits=request_limits.hits+1 where request_limits.hits < 20
                    returning hits
                    """,
                    (request.remote_addr, op),
                ).fetchone()
            if not allowed:
                abort(429)
        d = request.json
        if not isinstance(d, dict):
            abort(400)

        def field(k):
            v = d.get(k)
            if type(v) != str or not 1 <= len(v) <= 250:
                abort(400)
            return v

        token = request.cookies.get("sid", "")
        with connect() as db:

            def one(sql, *args):
                return db.execute(sql, args).fetchone()

            if op in ("login", "register"):
                u, p = field("name"), field("password")
                if op == "register":
                    if len(p) < 12:
                        abort(400)
                    db.execute(
                        "insert into users(name,password) values(%s,%s)",
                        (u, generate_password_hash(p)),
                    )
                row = one("select * from users where name=%s", u)
                if not row or not check_password_hash(row["password"], p):
                    abort(401)
                db.execute("delete from sessions where token=%s", (token,))
                db.execute("delete from sessions where expires<=now()")
                sid = secrets.token_urlsafe()
                db.execute("insert into sessions(token,who) values(%s,%s)", (sid, u))
                response = app.json.response(ok=True)
                response.set_cookie(
                    "sid",
                    sid,
                    httponly=True,
                    samesite="Strict",
                    secure=not local,
                    max_age=28800,
                )
                return response
            user = one(
                "select name,teacher from sessions join users on who=name where token=%s and expires>now()",
                token,
            )
            if not user:
                abort(401)
            u = user["name"]
            if op == "logout":
                db.execute("delete from sessions where token=%s", (token,))
                response = app.json.response({})
                response.delete_cookie(
                    "sid", secure=not local, httponly=True, samesite="Strict"
                )
                return response
            if op == "create" and user["teacher"]:
                db.execute(
                    "insert into classes(owner,title) values(%s,%s)",
                    (u, field("title")),
                )
                return {}
            if op == "join" and not user["teacher"]:
                room = one(
                    "select id from classes where invite=%s and expires>now() and not archived for update",
                    field("invite"),
                )
                if not room:
                    abort(403)
                db.execute("insert into members values(%s,%s)", (room["id"], u))
                return {}
            if op == "home":
                rooms = db.execute(
                    "select id,title,owner=%s as admin from classes where not archived and (owner=%s or id in(select cid from members where who=%s))",
                    (u, u, u),
                ).fetchall()
                for room in rooms:
                    cid = room["id"]
                    admin = room["admin"]
                    if admin:
                        room.update(
                            one("select invite,expires from classes where id=%s", cid)
                        )
                        room["members"] = db.execute(
                            "select who from members where cid=%s", (cid,)
                        ).fetchall()
                    tasks = db.execute(
                        "select id,lesson,due,maximum,released,hindi,variant,language,hints from tasks where cid=%s and (%s or id in(select task from recipients where who=%s)) order by id",
                        (cid, admin, u),
                    ).fetchall()
                    for task in tasks:
                        tid = task["id"]
                        task["work"] = db.execute(
                            "select r.who,a.id,score,mastery,feedback,submitted,a.assisted,a.breakdown from recipients r left join attempts a using(task,who) where r.task=%s and (%s or r.who=%s) order by a.id",
                            (tid, admin, u),
                        ).fetchall()
                        if admin:
                            key = one("select content from tasks where id=%s", tid)[
                                "content"
                            ][-1]
                            first = db.execute(
                                "select distinct on(who) answers,assisted from attempts where task=%s order by who,id",
                                (tid,),
                            ).fetchall()
                            errors = Counter(
                                i
                                for row in first
                                for i, x in enumerate(row["answers"])
                                if x != key[i]
                            )
                            task["review"] = dict(
                                total=len(first),
                                independent=sum(not row["assisted"] for row in first),
                                hinted=len(
                                    {w["who"] for w in task["work"] if w["assisted"]}
                                ),
                                prediction=sum(
                                    row["answers"][0] == key[0]
                                    for row in first
                                    if not row["assisted"]
                                ),
                                transfer=sum(
                                    row["answers"][-2:] == key[-2:] for row in first
                                ),
                                mastery=len(
                                    {w["who"] for w in task["work"] if w["mastery"]}
                                ),
                                mistake=errors.most_common(1),
                            )
                        if not admin:
                            if not task["released"]:
                                for w in task["work"]:
                                    for prop in (
                                        "mastery",
                                        "feedback",
                                        "score",
                                        "breakdown",
                                    ):
                                        w.pop(prop, None)
                            task["draft"] = one(
                                "select active,assisted, coalesce((select string_agg(choice,'' order by position) from decisions d where d.task=r.task and d.who=r.who and d.nonce=r.active),'') as answers from recipients r where task=%s and who=%s",
                                tid,
                                u,
                            )
                            task["questions"] = one(
                                "select content from tasks where id=%s", tid
                            )["content"][:-1]
                    room["tasks"] = tasks
                return dict(user=user, rooms=rooms)
            if op == "hint":
                if type(d.get("task")) != int or not one(
                    "update recipients r set assisted=true from tasks t join classes c on c.id=t.cid join members m on m.cid=c.id where r.who=%s and r.who=m.who and r.task=t.id and t.id=%s and t.hints and t.due>now() and not c.archived returning r.task",
                    u,
                    d["task"],
                ):
                    abort(403)
                return {"assisted": True}
            if op in ("submit", "answer"):
                if set(d) != {"task", "answers", "nonce"} or type(d["task"]) != int:
                    abort(400)
                tid, a, key = d["task"], field("answers"), field("nonce")
                if (len(a) != 9 if op == "submit" else not 1 <= len(a) <= 9) or set(
                    a
                ) - set("01-"):
                    abort(400)
                task = one(
                    "select content,maximum,r.assisted,due>now() as open from tasks t join classes c on c.id=t.cid join recipients r on r.task=t.id join members m on m.cid=c.id and m.who=r.who where t.id=%s and r.who=%s and not archived for update",
                    tid,
                    u,
                )
                if not task:
                    abort(403)
                old = one(
                    "select id,answers,task from attempts where who=%s and nonce=%s",
                    u,
                    key,
                )
                if old:
                    if op != "submit" or (old["answers"], old["task"]) != (a, tid):
                        abort(409)
                    return {"receipt": old["id"]}
                if (
                    not task["open"]
                    or one(
                        "select count(*) as n from attempts where task=%s and who=%s",
                        tid,
                        u,
                    )["n"]
                    >= task["maximum"]
                ):
                    abort(409)
                active = one(
                    "select active from recipients where task=%s and who=%s", tid, u
                )["active"]
                if active and active != key:
                    abort(409)
                previous = "".join(
                    r["choice"]
                    for r in db.execute(
                        "select choice from decisions where task=%s and who=%s and nonce=%s order by position",
                        (tid, u, key),
                    )
                )
                if op == "answer":
                    if previous == a:
                        return {"saved": len(a)}
                    if previous != a[:-1]:
                        abort(409)
                    db.execute(
                        "update recipients set active=%s where task=%s and who=%s",
                        (key, tid, u),
                    )
                    db.execute(
                        "insert into decisions(task,who,nonce,position,choice) values(%s,%s,%s,%s,%s)",
                        (tid, u, key, len(previous), a[-1]),
                    )
                    return {"saved": len(a)}
                if previous != a:
                    abort(409)
                db.execute(
                    "update recipients set active=null,assisted=false where task=%s and who=%s",
                    (tid, u),
                )
                score, passed = grade(task["content"], a)
                matches = [
                    int(x == y) for x, y in zip(a, task["content"][-1], strict=True)
                ]
                breakdown = dict(
                    predict=2 * matches[0],
                    diagnose=sum(matches[1:4]),
                    repair=sum(matches[4:7]),
                    transfer=sum(matches[7:]),
                    missed=[i + 1 for i, x in enumerate(matches) if not x],
                )
                return one(
                    "insert into attempts(task,who,nonce,answers,score,mastery,assisted,breakdown) values(%s,%s,%s,%s,%s,%s,%s,%s) returning id as receipt",
                    tid,
                    u,
                    key,
                    a,
                    score,
                    passed,
                    task["assisted"],
                    Jsonb(breakdown),
                )
            cid = d.get("cid")
            if type(cid) != int or not one(
                "select id from classes where owner=%s and id=%s and not archived for update",
                u,
                cid,
            ):
                abort(403)
            if op == "report":
                after, limit = d.get("after", 0), d.get("limit", 25)
                if (
                    type(after) != int
                    or after < 0
                    or type(limit) != int
                    or not 1 <= limit <= 100
                ):
                    abort(400)
                rows = db.execute(
                    "select a.id,a.task,a.who,a.score,a.mastery,a.assisted,a.submitted,t.lesson,t.variant from attempts a join tasks t on t.id=a.task where t.cid=%s and a.id>%s order by a.id limit %s",
                    (cid, after, limit + 1),
                ).fetchall()
                return dict(
                    rows=rows[:limit],
                    next=rows[limit - 1]["id"] if len(rows) > limit else None,
                )
            if op == "delete":
                if d.get("confirm") != "DELETE":
                    abort(400)
                db.execute("delete from classes where id=%s", (cid,))
            elif op == "release":
                if type(d.get("task")) != int or not one(
                    "update tasks set released=true where id=%s and cid=%s returning id",
                    d["task"],
                    cid,
                ):
                    abort(403)
            elif op == "invite":
                db.execute(
                    "update classes set invite=%s,expires=now()+interval '1 day' where id=%s",
                    (secrets.token_urlsafe(), cid),
                )
            elif op == "revoke":
                db.execute("update classes set invite=null where id=%s", (cid,))
            elif op == "archive":
                db.execute("update classes set archived=true where id=%s", (cid,))
            elif op == "remove":
                db.execute(
                    "delete from members where cid=%s and who=%s", (cid, field("who"))
                )
            elif op == "assign":
                lesson = field("lesson")
                variant = d.get("variant", "k4")
                language = d.get("language", "en")
                hints = d.get("hints", False)
                if (
                    variant not in ("k4", "m7")
                    or language not in ("en", "hi")
                    or type(hints) != bool
                    or d.get("release", "immediate") not in ("manual", "immediate")
                ):
                    abort(400)
                maximum = d.get("maximum")
                if (
                    lesson not in questions
                    or type(maximum) != int
                    or not 1 <= maximum <= 10
                ):
                    abort(400)
                tid = one(
                    "insert into tasks(cid,lesson,content,due,maximum,released,hindi,variant,language,hints) values(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s) returning id",
                    cid,
                    lesson,
                    Jsonb(questions[lesson] if variant == "k4" else cases[lesson][0]),
                    field("due"),
                    maximum,
                    d.get("release", "immediate") == "immediate",
                    Jsonb(
                        json.loads((root / "src/hi.json").read_text())[lesson]
                        if variant == "k4"
                        else cases[lesson][1]
                    ),
                    variant,
                    language,
                    hints,
                )["id"]
                db.execute(
                    "insert into recipients select %s,who from members where cid=%s",
                    (tid, cid),
                )
            elif op == "feedback":
                if type(d.get("attempt")) != int or not one(
                    "update attempts set feedback=%s where id=%s and task in(select id from tasks where cid=%s) returning id",
                    field("feedback"),
                    d["attempt"],
                    cid,
                ):
                    abort(403)
            elif op == "export":
                out = io.StringIO()
                writer = csv.writer(out)
                writer.writerow(["Task", "Learner", "Score"])
                for row in db.execute(
                    "select task,who,score from attempts join tasks on task=tasks.id where cid=%s",
                    (cid,),
                ):
                    writer.writerow([row["task"], "'" + row["who"], row["score"]])
                return {"csv": out.getvalue()}
            else:
                abort(403)
            return {}

    return app
