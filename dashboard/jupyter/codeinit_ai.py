"""Code Init notebook AI access — write normal code, no API key needed.

    from google import genai
    client = genai.Client(api_key="null")          # the key you pass is ignored
    answer = client.models.generate_content(
        model="gemini-3.5-flash",
        contents="what is multicloud devops",
    )
    print(answer.text)

    import codeinit_ai
    print(codeinit_ai.ask("what is multicloud devops"))

Why your key is ignored, and why no real key is ever placed here: this kernel runs inside your
own browser, so anything Python can read you could also print. A provider key put in this
environment would be readable by anyone on the page. So the request instead goes to Code Init's
Worker, which checks your login, counts your daily quota, and attaches the Gemini key on the
server where the browser cannot reach it.

The Jupyter page's "Connect AI" button writes this file and calls connect() with your own
short-lived Code Init login token. That token is yours, not a provider secret, and it expires on
its own. Press Connect AI again if a cell reports that it expired.
"""

import json

API = "https://codeinit-genai.cloudgcp08.workers.dev/notebook"
DEFAULT_MODEL = "gemini-3.5-flash"
MODELS = (
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.7-flash",
    "gemini-3.1-flash-lite",
)

_token = ""


class CodeInitAIError(RuntimeError):
    """Code Init's AI service refused the request or could not answer."""


def connect(token):
    """Called by the Jupyter page's Connect AI button. Returns True when ready."""
    global _token
    _token = str(token or "")
    return bool(_token)


def connected():
    return bool(_token)


def _request(path, payload):
    """POST to the Worker. Synchronous on purpose so notebook code needs no await."""
    if not _token:
        raise CodeInitAIError(
            "Code Init AI is not connected. Press 'Connect AI' in the AI helper panel on the "
            "Jupyter page, run that cell, then try again."
        )
    try:
        from js import XMLHttpRequest
    except ImportError as exc:  # pragma: no cover - only outside Pyodide
        raise CodeInitAIError("This helper only runs inside a Code Init Jupyter notebook.") from exc

    # A blocking request is allowed here because the kernel has its own worker thread.
    xhr = XMLHttpRequest.new()
    xhr.open("POST", API + path, False)
    xhr.setRequestHeader("Content-Type", "application/json")
    xhr.setRequestHeader("Authorization", "Bearer " + _token)
    xhr.send(json.dumps(payload))

    try:
        data = json.loads(xhr.responseText)
    except ValueError:
        raise CodeInitAIError("Unexpected answer from the AI service (HTTP %s)." % xhr.status)
    if xhr.status < 200 or xhr.status >= 300:
        message = (data.get("error") or {}).get("message") or ("HTTP %s" % xhr.status)
        if xhr.status == 401:
            message = "Your Code Init session expired. Press 'Connect AI' again on the Jupyter page."
        raise CodeInitAIError(message)
    return data


def _answer_text(data):
    for candidate in data.get("candidates") or []:
        parts = ((candidate.get("content") or {}).get("parts")) or []
        text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
        if text.strip():
            return text.strip()
    return ""


def _generate(contents, model=DEFAULT_MODEL, system=None, max_output_tokens=2048, temperature=None):
    if model not in MODELS:
        raise CodeInitAIError("Use one of these models: %s" % ", ".join(MODELS))
    if isinstance(contents, (list, tuple)):
        contents = "\n\n".join(str(part) for part in contents)
    payload = {
        "contents": [{"role": "user", "parts": [{"text": str(contents)}]}],
        "generationConfig": {"maxOutputTokens": int(max_output_tokens)},
    }
    if temperature is not None:
        payload["generationConfig"]["temperature"] = float(temperature)
    if system:
        payload["systemInstruction"] = {"parts": [{"text": str(system)}]}
    text = _answer_text(_request("/v1beta/models/%s:generateContent" % model, payload))
    if not text:
        raise CodeInitAIError("The AI returned an empty answer.")
    return text


def ask(prompt, model=DEFAULT_MODEL, **kwargs):
    """Ask a question, get the answer as a string."""
    return _generate(prompt, model=model, **kwargs)


def quota():
    """How many notebook AI requests you have left today."""
    if not _token:
        raise CodeInitAIError("Code Init AI is not connected.")
    from js import XMLHttpRequest

    xhr = XMLHttpRequest.new()
    xhr.open("GET", API + "/quota", False)
    xhr.setRequestHeader("Authorization", "Bearer " + _token)
    xhr.send()
    return json.loads(xhr.responseText)


class Response:
    """The part of a google-genai response that notebooks actually use."""

    def __init__(self, text):
        self.text = text
        self.candidates = [{"content": {"parts": [{"text": text}]}}]

    def __str__(self):
        return self.text

    def __repr__(self):
        return "Response(text=%r)" % self.text


def _config_value(config, key, default=None):
    if isinstance(config, dict):
        return config.get(key, default)
    return getattr(config, key, default)


class _Models:
    def generate_content(self, model=DEFAULT_MODEL, contents="", config=None, **kwargs):
        return Response(
            _generate(
                contents,
                model=model,
                system=_config_value(config, "system_instruction") or kwargs.get("system_instruction"),
                max_output_tokens=_config_value(config, "max_output_tokens", 2048),
                temperature=_config_value(config, "temperature"),
            )
        )

    # Some notebooks use the older helper name.
    def generate(self, *args, **kwargs):
        return self.generate_content(*args, **kwargs)


class Client:
    """Stand-in for google.genai.Client. Any api_key passed in is ignored on purpose."""

    def __init__(self, api_key=None, **kwargs):
        # Never stored: notebook code must not hold a provider key.
        self.models = _Models()
        self.vertexai = False

    def __repr__(self):
        return "genai.Client(api_key='managed by Code Init')"


def _install_google_genai():
    """Make `from google import genai` resolve here, so existing code runs unchanged."""
    import sys
    import types

    genai = types.ModuleType("google.genai")
    genai.Client = Client
    genai.Response = Response
    genai.__doc__ = "Code Init managed Gemini access. The API key is handled server-side."

    google = sys.modules.get("google")
    if google is None or not hasattr(google, "__path__"):
        google = types.ModuleType("google")
        google.__path__ = []
        sys.modules["google"] = google
    google.genai = genai
    sys.modules["google.genai"] = genai
    return genai


genai = _install_google_genai()
__all__ = ["ask", "quota", "connect", "connected", "Client", "Response", "genai", "MODELS", "DEFAULT_MODEL", "CodeInitAIError"]
