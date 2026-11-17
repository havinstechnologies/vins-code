"""Small stand-ins for libraries the browser can't run, pasted at the top of a task's starter and solution.

MONGO    an in-memory collection with pymongo's names (MongoClient, insert_one, find, update_one, delete_one, ...)
FASTAPI  FastAPI, HTTPException, BaseModel and TestClient with the real names, so the learner's code is real FastAPI code
Each ends with a marker line; the learner's code goes below it.
"""

MONGO = '''# ---- Mini MongoDB (in memory, same method names as pymongo; real code: from pymongo import MongoClient) ----
import copy
import itertools


class Result:
    def __init__(self, **values):
        self.__dict__.update(values)


def _get(doc, key):
    for part in key.split("."):
        if not isinstance(doc, dict) or part not in doc:
            return None
        doc = doc[part]
    return doc


def _matches(doc, query):
    for key, want in query.items():
        if key == "$or":
            if not any(_matches(doc, q) for q in want):
                return False
            continue
        value = _get(doc, key)
        tests = want.items() if isinstance(want, dict) and want and all(k.startswith("$") for k in want) else [("$eq", want)]
        for op, arg in tests:
            values = value if isinstance(value, list) and op in ("$eq", "$in") else [value]
            ok = {"$eq": lambda: any(v == arg for v in values), "$ne": lambda: value != arg,
                  "$gt": lambda: value is not None and value > arg, "$gte": lambda: value is not None and value >= arg,
                  "$lt": lambda: value is not None and value < arg, "$lte": lambda: value is not None and value <= arg,
                  "$in": lambda: any(v in arg for v in values), "$nin": lambda: value not in arg,
                  "$exists": lambda: (_get(doc, key) is not None) == arg}[op]()
            if not ok:
                return False
    return True


class Cursor:
    def __init__(self, docs):
        self.docs = docs

    def sort(self, key, direction=1):
        self.docs.sort(key=lambda d: _get(d, key), reverse=direction == -1)
        return self

    def limit(self, n):
        self.docs = self.docs[:n]
        return self

    def __iter__(self):
        return iter(self.docs)


class Collection:
    def __init__(self):
        self.docs = []
        self.ids = itertools.count(1)

    def insert_one(self, doc):
        doc.setdefault("_id", next(self.ids))
        self.docs.append(copy.deepcopy(doc))
        return Result(inserted_id=doc["_id"])

    def insert_many(self, docs):
        return Result(inserted_ids=[self.insert_one(d).inserted_id for d in docs])

    def _show(self, doc, projection):
        doc = copy.deepcopy(doc)
        if projection:
            keep = [k for k, v in projection.items() if v and k != "_id"]
            if keep:
                doc = {k: doc[k] for k in ["_id"] + keep if k in doc}
            for k, v in projection.items():
                if not v:
                    doc.pop(k, None)
        return doc

    def find(self, query=None, projection=None):
        return Cursor([self._show(d, projection) for d in self.docs if _matches(d, query or {})])

    def find_one(self, query=None, projection=None):
        return next(iter(self.find(query, projection)), None)

    def count_documents(self, query):
        return sum(1 for d in self.docs if _matches(d, query))

    def _update(self, query, update, many):
        hits = [d for d in self.docs if _matches(d, query)][: None if many else 1]
        for d in hits:
            for k, v in update.get("$set", {}).items():
                d[k] = v
            for k, v in update.get("$inc", {}).items():
                d[k] = d.get(k, 0) + v
            for k in update.get("$unset", {}):
                d.pop(k, None)
            for k, v in update.get("$push", {}).items():
                d.setdefault(k, []).append(v)
            for k, v in update.get("$pull", {}).items():
                d[k] = [x for x in d.get(k, []) if x != v]
        return Result(matched_count=len(hits), modified_count=len(hits))

    def update_one(self, query, update):
        return self._update(query, update, False)

    def update_many(self, query, update):
        return self._update(query, update, True)

    def _delete(self, query, many):
        hits = [d for d in self.docs if _matches(d, query)][: None if many else 1]
        self.docs = [d for d in self.docs if not any(d is h for h in hits)]
        return Result(deleted_count=len(hits))

    def delete_one(self, query):
        return self._delete(query, False)

    def delete_many(self, query):
        return self._delete(query, True)


class Database(dict):
    def __missing__(self, name):
        self[name] = Collection()
        return self[name]


class MongoClient(dict):
    def __init__(self, uri="mongodb://localhost:27017/"):
        super().__init__()

    def __missing__(self, name):
        self[name] = Database()
        return self[name]
# ---- end of Mini MongoDB: your code goes below ----
'''

FASTAPI = '''# ---- Mini FastAPI (runs in the browser, same names as the real library; real code:
#      from fastapi import FastAPI, HTTPException; from fastapi.testclient import TestClient; from pydantic import BaseModel) ----
import inspect
import json as _json
import re
from urllib.parse import parse_qsl, urlsplit


class HTTPException(Exception):
    def __init__(self, status_code, detail=None):
        self.status_code = status_code
        self.detail = detail


def _fields(cls):
    fields = {}
    for klass in reversed(cls.__mro__):
        fields.update(inspect.get_annotations(klass))
    return fields


class BaseModel:
    def __init__(self, **data):
        for name, kind in _fields(type(self)).items():
            if name in data:
                value = data[name]
            elif hasattr(type(self), name):
                value = getattr(type(self), name)
            else:
                raise HTTPException(422, f"{name}: field required")
            if kind in (int, float) and isinstance(value, str):
                try:
                    value = kind(value)
                except ValueError:
                    raise HTTPException(422, f"{name}: must be {kind.__name__}")
            if kind is float and type(value) is int:
                value = float(value)
            if not isinstance(value, kind) or (kind is not bool and type(value) is bool):
                raise HTTPException(422, f"{name}: must be {kind.__name__}")
            setattr(self, name, value)

    def model_dump(self):
        return {name: getattr(self, name) for name in _fields(type(self))}


class Response:
    def __init__(self, status_code, data):
        self.status_code = status_code
        self.data = data

    def json(self):
        return _json.loads(_json.dumps(self.data, default=lambda o: o.model_dump()))


class FastAPI:
    def __init__(self):
        self.routes = []

    def _route(self, method, path, status_code):
        pattern = re.compile("^" + re.sub(r"{(\\w+)}", r"(?P<\\1>[^/]+)", path) + "$")

        def decorator(func):
            self.routes.append((method, pattern, func, status_code))
            return func
        return decorator

    def get(self, path, status_code=200):
        return self._route("GET", path, status_code)

    def post(self, path, status_code=200):
        return self._route("POST", path, status_code)

    def put(self, path, status_code=200):
        return self._route("PUT", path, status_code)

    def delete(self, path, status_code=200):
        return self._route("DELETE", path, status_code)

    def handle(self, method, url, body=None):
        parts = urlsplit(url)
        query = dict(parse_qsl(parts.query))
        path_found = False
        for route_method, pattern, func, status in self.routes:
            match = pattern.match(parts.path)
            if not match:
                continue
            path_found = True
            if route_method != method:
                continue
            try:
                kwargs = {}
                for name, param in inspect.signature(func).parameters.items():
                    kind = param.annotation
                    if isinstance(kind, type) and issubclass(kind, BaseModel):
                        kwargs[name] = kind(**(body or {}))
                        continue
                    if name in match.groupdict():
                        raw = match[name]
                    elif name in query:
                        raw = query[name]
                    elif param.default is not param.empty:
                        kwargs[name] = param.default
                        continue
                    else:
                        raise HTTPException(422, f"{name}: field required")
                    try:
                        kwargs[name] = kind(raw) if kind in (int, float) else raw
                    except ValueError:
                        raise HTTPException(422, f"{name}: must be {kind.__name__}")
                return Response(status, func(**kwargs))
            except HTTPException as error:
                return Response(error.status_code, {"detail": error.detail})
        return Response(405, {"detail": "Method Not Allowed"}) if path_found else Response(404, {"detail": "Not Found"})


class TestClient:
    def __init__(self, app):
        self.app = app

    def get(self, url):
        return self.app.handle("GET", url)

    def post(self, url, json=None):
        return self.app.handle("POST", url, json)

    def put(self, url, json=None):
        return self.app.handle("PUT", url, json)

    def delete(self, url):
        return self.app.handle("DELETE", url)
# ---- end of Mini FastAPI: your code goes below ----
'''
