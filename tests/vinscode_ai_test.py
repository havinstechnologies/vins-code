"""Tests for dashboard/jupyter/vinscode_ai.py — run: python3 tests/vinscode_ai_test.py

Loads the shim the way the Jupyter page does (exec into a module), stubs the network layer,
and then runs the code a learner would actually write.
"""

import json
import pathlib
import sys
import types

ROOT = pathlib.Path(__file__).resolve().parent.parent
SHIM = ROOT / "dashboard" / "jupyter" / "vinscode_ai.py"

passed = 0
failed = 0


def check(name, fn):
    global passed, failed
    try:
        fn()
        passed += 1
        print("PASS", name)
    except AssertionError as exc:
        failed += 1
        print("FAIL", name, "-", exc)
    except Exception as exc:  # noqa: BLE001 - surface any error as a failure
        failed += 1
        print("FAIL", name, "-", type(exc).__name__, exc)


def load_shim():
    """Exactly how the page loads it: exec the source into a fresh module."""
    module = types.ModuleType("vinscode_ai")
    module.__file__ = str(SHIM)
    exec(compile(SHIM.read_text(), "vinscode_ai.py", "exec"), module.__dict__)  # noqa: S102
    sys.modules["vinscode_ai"] = module
    return module


sent = []


def stub_network(module, answer="Multicloud DevOps means running delivery across clouds."):
    """Replace the browser call with a recorder, so the rest runs for real."""

    def fake_request(path, payload):
        sent.append({"path": path, "payload": payload})
        return {"candidates": [{"content": {"parts": [{"text": answer}]}}]}

    module._request = fake_request
    module.connect("test-login-token")


ci = load_shim()
stub_network(ci)


def test_learner_code_runs():
    """The exact snippet from the request."""
    sent.clear()
    from google import genai  # provided by the shim, not the real SDK

    client = genai.Client(api_key="abi")
    answer = client.interactions.create(
        model="gemini-2.5-flash",
        input="what is multicloud devops",
    )
    assert "Multicloud DevOps" in answer.text, answer.text
    assert str(answer) == answer.text
    assert answer.output_text == answer.text, "OpenAI-style field also works"
    assert len(sent) == 1, sent
    assert sent[0]["payload"]["contents"][0]["parts"][0]["text"] == "what is multicloud devops"
    assert sent[0]["payload"]["vinsCodeTag"] == "abi"


def test_all_three_connection_tags_route():
    assert ci.CONNECTION_TAGS == ("vardan", "veera", "abi")
    for tag in ci.CONNECTION_TAGS:
        sent.clear()
        client = ci.genai.Client(api_key=tag.upper())
        client.interactions.create(model="gemini-3.5-flash", input="hello")
        assert sent[0]["payload"]["vinsCodeTag"] == tag
        assert client._connection_tag == tag
        assert not hasattr(client, "api_key"), "the selector must not masquerade as a provider key"
        assert tag in repr(client)


def test_invalid_connection_tag_is_rejected():
    for tag in ("", "abinash", "cloudinit.site", "unknown"):
        try:
            ci.genai.Client(api_key=tag)
            raise AssertionError("expected invalid tag to fail: %r" % (tag,))
        except ci.VinsCodeAIError as exc:
            message = str(exc)
            assert "vardan" in message and "veera" in message and "abi" in message


def test_url_selected_default_tag_is_used_when_key_is_omitted():
    sent.clear()
    assert ci.set_default_connection_tag("ABI") == "abi"
    assert ci.default_connection_tag() == "abi"
    client = ci.genai.Client()
    client.interactions.create(model="gemini-3.5-flash", input="hello")
    assert sent[0]["payload"]["vinsCodeTag"] == "abi"
    ci.set_default_connection_tag("veera")


def test_legacy_model_is_mapped_not_rejected():
    sent.clear()
    ci.genai.Client(api_key="vardan").interactions.create(model="gemini-2.5-flash", input="hi")
    assert sent[0]["path"] == "/v1beta/models/gemini-3.5-flash:generateContent", sent[0]["path"]
    sent.clear()
    ci.genai.Client(api_key="vardan").interactions.create(model="totally-made-up", input="hi")
    assert ci.DEFAULT_MODEL in sent[0]["path"], sent[0]["path"]


def test_supported_model_passes_through():
    sent.clear()
    ci.ask("hello", model="gemini-3.7-flash")
    assert "gemini-3.7-flash:generateContent" in sent[0]["path"]


def test_google_genai_call_shape_also_works():
    sent.clear()
    out = ci.genai.Client(api_key="veera").models.generate_content(
        model="gemini-3.5-flash", contents="hello"
    )
    assert out.text
    assert sent[0]["payload"]["contents"][0]["role"] == "user"


def test_system_instruction_is_forwarded():
    sent.clear()
    ci.genai.Client(api_key="abi").interactions.create(
        model="gemini-3.5-flash", input="hi", instructions="be brief"
    )
    assert sent[0]["payload"]["systemInstruction"]["parts"][0]["text"] == "be brief"


def test_without_connect_it_explains_itself():
    fresh = load_shim()
    try:
        fresh.ask("hi")
        raise AssertionError("expected an error before connect()")
    except fresh.VinsCodeAIError as exc:
        assert "not connected" in str(exc).lower(), str(exc)


def test_shim_holds_no_provider_key():
    import re

    source = SHIM.read_text()
    assert not re.search(r"AIza[0-9A-Za-z_-]{10,}", source), "no Gemini key in the shim"
    assert "GEMINI_API_KEY" not in source
    assert "/notebook" in source, "calls the Worker proxy"
    assert 'CONNECTION_TAGS = ("vardan", "veera", "abi")' in source


def test_empty_answer_is_reported():
    sent.clear()
    ci._request = lambda path, payload: {"candidates": []}
    try:
        ci.ask("hi")
        raise AssertionError("expected an error for an empty answer")
    except ci.VinsCodeAIError as exc:
        assert "empty" in str(exc).lower()
    stub_network(ci)


for _name, _fn in list(globals().items()):
    if _name.startswith("test_"):
        check(_name[5:].replace("_", " "), _fn)

print(f"\n{passed} passed" + (f", {failed} failed" if failed else ""))
sys.exit(1 if failed else 0)
