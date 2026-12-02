"""Code Init notebook AI access using a named connection tag.

    from google import genai

    # Use exactly one of: "vardan", "veera", or "abi".
    client = genai.Client(api_key="abi")

    answer = client.interactions.create(
        model="gemini-2.5-flash",
        input="what is multicloud devops",
    )
    print(answer.text)

The api_key value is a public Code Init connection tag, not a Gemini key. The browser sends the
selected tag and the learner's short-lived Firebase login token to Code Init's Worker. The Worker
validates both, applies notebook quota, and attaches the real Gemini key server-side where notebook
code cannot read it. The Jupyter page loads and signs in this shim automatically. On the direct
JupyterLite page, ?api=vardan, ?api=veera, or ?api=abi selects the default connection tag.
"""

import json

API = "https://codeinit-genai.cloudgcp08.workers.dev/notebook"
DEFAULT_MODEL = "gemini-3.5-flash"
CONNECTION_TAGS = ("vardan", "veera", "abi")
DEFAULT_CONNECTION_TAG = "veera"
MODELS = (
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.6-flash",
    "gemini-3.7-flash",
    "gemini-3.1-flash-lite",
)

# Names learners commonly type, mapped to a model this account can actually call.
MODEL_ALIASES = {
    "gemini-2.5-flash": "gemini-3.5-flash",
    "gemini-2.5-flash-lite": "gemini-3.5-flash-lite",
    "gemini-2.5-pro": "gemini-3.7-flash",
    "gemini-2.0-flash": "gemini-3.5-flash",
    "gemini-1.5-flash": "gemini-3.5-flash",
    "gemini-1.5-pro": "gemini-3.7-flash",
    "gemini-flash": "gemini-3.5-flash",
    "gemini-pro": "gemini-3.7-flash",
}

_token = ""
_default_connection_tag = DEFAULT_CONNECTION_TAG
_notified = set()


def _resolve_model(model):
    """Accept any reasonable model name; fall back instead of failing."""
    name = str(model or "").strip()
    if name in MODELS:
        return name
    target = MODEL_ALIASES.get(name, DEFAULT_MODEL)
    if name and name not in _notified:
        _notified.add(name)
        print("[Code Init] '%s' is not available here - using '%s'." % (name, target))
    return target


class CodeInitAIError(RuntimeError):
    """Code Init's AI service refused the request or could not answer."""


def _connection_tag(value):
    """Validate a public chatbot selector supplied in the familiar api_key field."""
    tag = str(value or "").strip().lower()
    if tag not in CONNECTION_TAGS:
        raise CodeInitAIError(
            "Unknown Code Init connection tag. Use one of: %s."
            % ", ".join(CONNECTION_TAGS)
        )
    return tag


def set_default_connection_tag(value):
    """Set the validated default selected by the direct Jupyter URL."""
    global _default_connection_tag
    _default_connection_tag = _connection_tag(value)
    return _default_connection_tag


def default_connection_tag():
    return _default_connection_tag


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


def _generate(contents, model=DEFAULT_MODEL, system=None, max_output_tokens=2048,
              temperature=None, connection_tag=None):
    model = _resolve_model(model)
    connection_tag = _connection_tag(
        _default_connection_tag if connection_tag is None else connection_tag
    )
    if isinstance(contents, (list, tuple)):
        contents = "\n\n".join(str(part) for part in contents)
    payload = {
        "codeInitTag": connection_tag,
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


def ask(prompt, model=DEFAULT_MODEL, connection_tag=None, **kwargs):
    """Ask a question with a Code Init connection tag; get the answer as a string."""
    return _generate(prompt, model=model, connection_tag=connection_tag, **kwargs)


def quota():
    """How many notebook AI requests you have left today ({"unlimited": true} when there is no cap)."""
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
        self.output_text = text
        self.output = text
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
    def __init__(self, connection_tag):
        self._connection_tag = connection_tag

    def generate_content(self, model=DEFAULT_MODEL, contents="", config=None, **kwargs):
        return Response(
            _generate(
                contents,
                model=model,
                system=_config_value(config, "system_instruction") or kwargs.get("system_instruction"),
                max_output_tokens=_config_value(config, "max_output_tokens", 2048),
                temperature=_config_value(config, "temperature"),
                connection_tag=self._connection_tag,
            )
        )

    # Some notebooks use the older helper name.
    def generate(self, *args, **kwargs):
        return self.generate_content(*args, **kwargs)


class _Interactions:
    """client.interactions.create(model=..., input=...)"""

    def __init__(self, connection_tag):
        self._connection_tag = connection_tag

    def create(self, model=DEFAULT_MODEL, input="", instructions=None, system=None, **kwargs):
        return Response(
            _generate(
                input,
                model=model,
                system=instructions or system,
                max_output_tokens=kwargs.get("max_output_tokens", 2048),
                temperature=kwargs.get("temperature"),
                connection_tag=self._connection_tag,
            )
        )


class Client:
    """Stand-in for google.genai.Client; api_key is a validated Code Init bot tag."""

    def __init__(self, api_key=None, **kwargs):
        # This is a public routing tag, never a provider credential.
        self._connection_tag = _connection_tag(
            _default_connection_tag if api_key is None else api_key
        )
        self.models = _Models(self._connection_tag)
        self.interactions = _Interactions(self._connection_tag)
        self.responses = _Interactions(self._connection_tag)
        self.vertexai = False

    def __repr__(self):
        return "genai.Client(api_key=%r)" % self._connection_tag


def _install_google_genai():
    """Make `from google import genai` resolve here, so existing code runs unchanged."""
    import sys
    import types

    genai = types.ModuleType("google.genai")
    genai.Client = Client
    genai.Response = Response
    genai.CONNECTION_TAGS = CONNECTION_TAGS
    genai.set_default_connection_tag = set_default_connection_tag
    genai.default_connection_tag = default_connection_tag
    genai.__doc__ = "Code Init managed Gemini access using api_key as a connection tag."

    google = sys.modules.get("google")
    if google is None or not hasattr(google, "__path__"):
        google = types.ModuleType("google")
        google.__path__ = []
        sys.modules["google"] = google
    google.genai = genai
    sys.modules["google.genai"] = genai
    return genai


genai = _install_google_genai()
__all__ = [
    "ask", "quota", "connect", "connected", "set_default_connection_tag",
    "default_connection_tag", "Client", "Response", "genai",
    "MODELS", "MODEL_ALIASES", "DEFAULT_MODEL", "CONNECTION_TAGS",
    "DEFAULT_CONNECTION_TAG", "CodeInitAIError",
]
