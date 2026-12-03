from .helpers import S, T, W, F

DAY = 51  # Working with JSON Files

TOPIC = T(
    "JSON Files",
    "json module, dumps and loads for strings, dump and load for files, indent and sort_keys, Python to JSON type mapping, nested data, updating JSON, JSONDecodeError",
    W("Store students as JSON",
      "JSON (JavaScript Object Notation) is the text format APIs and config files use. Python dicts and lists map straight onto JSON objects and arrays: json.dump()/json.load() work with files, json.dumps()/json.loads() with strings.",
      ["Save two students (id, name, marks list, active flag) to <code>students.json</code> with <code>json.dump(..., indent=2)</code>",
       "Load them with <code>json.load</code> and print <code>Loaded: 2 students</code> and <code>Same data: True</code>",
       "Print <code>Riya marks: [91, 84]</code>",
       "Print Rahul as JSON text with <code>json.dumps</code>: <code>As text: {\"id\": 2, \"name\": \"Rahul\", \"marks\": [67, 72], \"active\": false}</code>",
       "Print <code>Active names: ['Riya']</code>",
       "Parse <code>'{\"name\": \"Asha\", \"marks\": [88], \"active\": true, \"mentor\": null}'</code> with <code>json.loads</code> and print the dict"],
      ["Loaded: 2 students", "Same data: True", "Riya marks: [91, 84]", 'As text: {"id": 2, "name": "Rahul", "marks": [67, 72], "active": false}',
       "Active names: ['Riya']", "Parsed: {'name': 'Asha', 'marks': [88], 'active': True, 'mentor': None}"],
      r'''import json

students = [
    {"id": 1, "name": "Riya", "marks": [91, 84], "active": True},
    {"id": 2, "name": "Rahul", "marks": [67, 72], "active": False},
]
with open("students.json", "w") as f:
    json.dump(students, f, indent=2)

with open("students.json") as f:
    loaded = json.load(f)
print("Loaded:", len(loaded), "students")
print("Same data:", loaded == students)
print("Riya marks:", loaded[0]["marks"])
print("As text:", json.dumps(loaded[1]))
print("Active names:", [s["name"] for s in loaded if s["active"]])
data = json.loads('{"name": "Asha", "marks": [88], "active": true, "mentor": null}')
print("Parsed:", data)
''',
      "The s in dumps/loads stands for string. Without the s, the function works with a file."),
    F("Fix the settings file",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Writing to a file is <code>json.dump(settings, f)</code>; <code>dumps</code> only returns a string.",
       "Reading from a file is <code>json.load(f)</code>; <code>loads</code> expects a string.",
       "The option is <code>sort_keys=True</code>."],
      r'''import json

settings = {"theme": "dark", "font": 14, "beta": False}
with open("settings.json", "w") as f:
    json.dumps(settings, f)

with open("settings.json") as f:
    loaded = json.loads(f)

loaded["font"] += 2
print("Font:", loaded["font"])
print("Beta:", loaded["beta"])
print(json.dumps(loaded, sort_key=True))
''',
      'Font: 16\nBeta: False\n{"beta": false, "font": 16, "theme": "dark"}',
      r'''import json

settings = {"theme": "dark", "font": 14, "beta": False}
with open("settings.json", "w") as f:
    json.dump(settings, f)

with open("settings.json") as f:
    loaded = json.load(f)

loaded["font"] += 2
print("Font:", loaded["font"])
print("Beta:", loaded["beta"])
print(json.dumps(loaded, sort_keys=True))
''',
      "the JSON object must be str, bytes or bytearray, not TextIOWrapper means loads() was given a file.",
      mistakes=3),
)

QUIZ = [
    ("Which function writes Python data to a JSON file?", ["json.dump(data, f)", "json.dumps(data)", "json.write(data)", "json.save(f)"], 0,
     "dumps returns a string."),
    ("What does <code>json.loads('{\"a\": 1}')</code> return?", ["A dict {'a': 1}", "A string", "A list", "A JSON object type"], 0,
     "Parse a string."),
    ("What does Python's None become in JSON?", ["null", "None", "\"None\"", "0"], 0,
     "True becomes true too."),
    ("What does <code>indent=2</code> do?", ["Pretty-prints with 2-space indentation", "Limits the depth to 2", "Saves 2 copies", "Rounds numbers"], 0,
     "Easier to read."),
    ("Which quotes must JSON strings use?", ["Double quotes", "Single quotes", "Either", "Backticks"], 0,
     "'a' isn't valid JSON."),
]

SUBS = [
    S("JSON text with dumps and loads",
      W("Convert to and from JSON text",
        "json.dumps() turns Python data into a JSON string, and json.loads() turns JSON text back into Python. Most types map one to one, but tuples come back as lists.",
        ["Build a profile dict with a str, an int, a tuple of skills, False, None and a float (8.7)",
         "Print <code>JSON: {\"name\": \"Riya\", \"age\": 20, \"skills\": [\"Python\", \"SQL\"], \"married\": false, \"phone\": null, \"gpa\": 8.7}</code> and <code>Type: str</code>",
         "Load it back and print <code>Skills back: ['Python', 'SQL']</code> and <code>Tuple became list: list</code>",
         "Print <code>Round trip equal: False</code> (a tuple doesn't equal a list)",
         "Print <code>Numbers: [1, 2.5, -3]</code> from <code>json.loads(\"[1, 2.5, -3]\")</code>"],
        ['JSON: {"name": "Riya", "age": 20, "skills": ["Python", "SQL"], "married": false, "phone": null, "gpa": 8.7}', "Type: str",
         "Skills back: ['Python', 'SQL']", "Tuple became list: list", "Round trip equal: False", "Numbers: [1, 2.5, -3]"],
        r'''import json

profile = {"name": "Riya", "age": 20, "skills": ("Python", "SQL"), "married": False, "phone": None, "gpa": 8.7}
text = json.dumps(profile)
print("JSON:", text)
print("Type:", type(text).__name__)
back = json.loads(text)
print("Skills back:", back["skills"])
print("Tuple became list:", type(back["skills"]).__name__)
print("Round trip equal:", back == profile)
print("Numbers:", json.loads("[1, 2.5, -3]"))
''',
        "JSON has objects, arrays, strings, numbers, true/false and null; Python's extra types are converted or rejected."),
      F("Fix the JSON parsing",
        "Two mistakes. Fix them.",
        ["JSON object keys are always strings, so the int key 1 comes back as <code>\"1\"</code>: use <code>back[\"1\"]</code>.",
         "JSON needs double quotes: <code>'{\"debug\": true}'</code>."],
        r'''import json

ids = {1: "Riya", 2: "Rahul"}
back = json.loads(json.dumps(ids))
print("Keys:", list(back))
print("First:", back[1])
config = json.loads("{'debug': true}")
print("Debug:", config["debug"])
''',
        "Keys: ['1', '2']\nFirst: Riya\nDebug: True",
        r'''import json

ids = {1: "Riya", 2: "Rahul"}
back = json.loads(json.dumps(ids))
print("Keys:", list(back))
print("First:", back["1"])
config = json.loads('{"debug": true}')
print("Debug:", config["debug"])
''',
        "Expecting property name enclosed in double quotes means the JSON used single quotes."),
      [("What does <code>json.dumps</code> return?", ["A str", "A dict", "A file", "bytes"], 0, "JSON text."),
       ("What does Python's True become in JSON?", ["true", "True", "1", "\"True\""], 0, "Lower case."),
       ("What does a tuple become after a JSON round trip?", ["A list", "A tuple", "A set", "An error"], 0, "JSON only has arrays."),
       ("What happens to the int key 1 in <code>json.dumps({1: \"a\"})</code>?", ["It becomes the string \"1\"", "It stays an int", "It's dropped", "An error"], 0, "Object keys are strings."),
       ("Which is valid JSON?", ["{\"a\": [1, 2]}", "{'a': [1, 2]}", "{a: [1, 2]}", "{\"a\": (1, 2)}"], 0, "Double quotes, arrays."),
       ("What does <code>json.loads(\"null\")</code> return?", ["None", "\"null\"", "0", "An error"], 0, "null maps to None."),
       ("Which Python type can't be turned into JSON by default?", ["set", "list", "dict", "float"], 0, "TypeError: not JSON serializable."),
       ("What does <code>json.loads(\"3.5\")</code> return?", ["3.5 as a float", "\"3.5\"", "3", "An error"], 0, "Any JSON value works."),
       ("Why do APIs use JSON?", ["It's plain text almost every language can read and write", "It's binary and small", "Only Python understands it", "It's encrypted"], 0, "Language-neutral."),
       ("What does the s in <code>loads</code> mean?", ["String", "Safe", "Save", "Sort"], 0, "Works with strings.")]),

    S("Writing JSON files with dump",
      W("Save a cart",
        "json.dump(data, f) writes straight to an open file. indent makes it readable, sort_keys orders the keys, separators can make it compact, and unsupported types like sets raise TypeError.",
        ["Save a cart dict (user, items list of name/qty/price, paid) to <code>cart.json</code> with <code>indent=2</code>",
         "Read the text back and print <code>Lines: 16</code> and <code>Indent: 2</code> (the spaces before line 2)",
         "Print <code>Compact: {\"b\":1,\"a\":[1,2]}</code> using <code>separators=(\",\", \":\")</code>",
         "Print <code>Sorted: {\"a\": 2, \"b\": 1}</code> using <code>sort_keys=True</code>",
         "Print <code>Total: 690</code> from the items, then <code>Error: Object of type set is not JSON serializable</code> when dumping a set"],
        ["Lines: 16", "Indent: 2", 'Compact: {"b":1,"a":[1,2]}', 'Sorted: {"a": 2, "b": 1}', "Total: 690", "Error: Object of type set is not JSON serializable"],
        r'''import json

cart = {"user": "Riya", "items": [{"name": "pen", "qty": 2, "price": 20}, {"name": "bag", "qty": 1, "price": 650}], "paid": False}
with open("cart.json", "w") as f:
    json.dump(cart, f, indent=2)

with open("cart.json") as f:
    lines = f.read().splitlines()
print("Lines:", len(lines))
print("Indent:", len(lines[1]) - len(lines[1].lstrip()))
print("Compact:", json.dumps({"b": 1, "a": [1, 2]}, separators=(",", ":")))
print("Sorted:", json.dumps({"b": 1, "a": 2}, sort_keys=True))
print("Total:", sum(item["qty"] * item["price"] for item in cart["items"]))
try:
    json.dumps({"tags": {"new", "sale"}})
except TypeError as e:
    print("Error:", e)
''',
        "Convert sets to sorted lists before saving: sorted(tags)."),
      F("Fix the to-do saver",
        "Two mistakes. Fix them.",
        ["Open the file for writing: mode <code>\"w\"</code>.",
         "A list can't be passed to <code>write()</code>; use <code>json.dump(todo, f)</code>."],
        r'''import json

todo = ["read", "code", "sleep"]
with open("todo.json", "r") as f:
    f.write(todo)

with open("todo.json") as f:
    print("Tasks:", json.load(f))
''',
        "Tasks: ['read', 'code', 'sleep']",
        r'''import json

todo = ["read", "code", "sleep"]
with open("todo.json", "w") as f:
    json.dump(todo, f)

with open("todo.json") as f:
    print("Tasks:", json.load(f))
''',
        "write() only takes strings; json.dump turns the data into JSON text and writes it."),
      [("What's the difference between dump and dumps?", ["dump writes to a file; dumps returns a string", "No difference", "dumps is faster", "dump sorts keys"], 0, "File vs string."),
       ("What does <code>sort_keys=True</code> do?", ["Writes object keys in alphabetical order", "Sorts lists", "Sorts files", "Nothing"], 0, "Stable output."),
       ("What do <code>separators=(\",\", \":\")</code> remove?", ["The spaces after commas and colons", "All commas", "Newlines inside strings", "Quotes"], 0, "Compact JSON."),
       ("Which error does dumping a set raise?", ["TypeError", "ValueError", "KeyError", "JSONDecodeError"], 0, "Not serializable."),
       ("Which file mode do you use with json.dump?", ["\"w\"", "\"r\"", "\"rb\"", "\"x+\" only"], 0, "Write text."),
       ("What does <code>indent=None</code> (the default) produce?", ["Everything on one line", "2-space indents", "4-space indents", "An error"], 0, "Compact-ish."),
       ("How can you save a datetime in JSON?", ["Convert it to a string, e.g. d.isoformat()", "Directly", "As a set", "You can't at all"], 0, "Or use default=str."),
       ("What does <code>ensure_ascii=False</code> do?", ["Keeps non-English letters as-is instead of \\u escapes", "Removes non-ASCII", "Encrypts text", "Raises errors"], 0, "Readable Unicode."),
       ("Why pretty-print config files?", ["People can read and edit them", "They load faster", "JSON requires it", "They're smaller"], 0, "Human-friendly."),
       ("What does <code>default=str</code> in json.dumps do?", ["Calls str() on values JSON can't handle", "Makes every value a string", "Sets missing keys", "Nothing"], 0, "A fallback converter.")]),

    S("Reading JSON files with load",
      W("Dig into nested data",
        "Real JSON is nested: objects inside arrays inside objects. After json.load you navigate it with normal indexing: data[\"teams\"][0][\"members\"]. Use .get() for keys that might be missing.",
        ["Save a company dict (name, teams list with members, address dict) to <code>company.json</code> and load it back",
         "Print <code>City: Hyderabad</code> and <code>First backend dev: Riya</code>",
         "Print <code>Everyone: ['Riya', 'Rahul', 'Asha']</code> with a nested comprehension",
         "Print <code>Python devs: ['Riya']</code> and <code>Team sizes: {'Backend': 2, 'Frontend': 1}</code>",
         "Print <code>Website: not set</code> with <code>.get(\"website\", \"not set\")</code>"],
        ["City: Hyderabad", "First backend dev: Riya", "Everyone: ['Riya', 'Rahul', 'Asha']", "Python devs: ['Riya']", "Team sizes: {'Backend': 2, 'Frontend': 1}",
         "Website: not set"],
        r'''import json

company = {
    "name": "Vins Code",
    "teams": [
        {"team": "Backend", "members": [{"name": "Riya", "lang": "Python"}, {"name": "Rahul", "lang": "Go"}]},
        {"team": "Frontend", "members": [{"name": "Asha", "lang": "TypeScript"}]},
    ],
    "address": {"city": "Hyderabad", "pin": "500081"},
}
with open("company.json", "w") as f:
    json.dump(company, f)

with open("company.json") as f:
    data = json.load(f)
print("City:", data["address"]["city"])
print("First backend dev:", data["teams"][0]["members"][0]["name"])
members = [m for t in data["teams"] for m in t["members"]]
print("Everyone:", [m["name"] for m in members])
print("Python devs:", [m["name"] for m in members if m["lang"] == "Python"])
print("Team sizes:", {t["team"]: len(t["members"]) for t in data["teams"]})
print("Website:", data.get("website", "not set"))
''',
        "Read nested paths one step at a time: data, then [\"teams\"], then [0], and so on."),
      F("Fix the weather reader",
        "Two mistakes. Fix them.",
        ["Keys are case-sensitive: <code>data[\"city\"]</code>.",
         "There's no rain key: use <code>data.get(\"rain\", \"no data\")</code>."],
        r'''import json

with open("weather.json", "w") as f:
    json.dump({"city": "Pune", "days": [{"day": "Mon", "temp": 31}, {"day": "Tue", "temp": 29}]}, f)

with open("weather.json") as f:
    data = json.load(f)
print("City:", data["City"])
temps = [d["temp"] for d in data["days"]]
print("Hottest:", max(temps))
print("Rain:", data["rain"])
''',
        "City: Pune\nHottest: 31\nRain: no data",
        r'''import json

with open("weather.json", "w") as f:
    json.dump({"city": "Pune", "days": [{"day": "Mon", "temp": 31}, {"day": "Tue", "temp": 29}]}, f)

with open("weather.json") as f:
    data = json.load(f)
print("City:", data["city"])
temps = [d["temp"] for d in data["days"]]
print("Hottest:", max(temps))
print("Rain:", data.get("rain", "no data"))
''',
        "A KeyError on JSON data means the key is spelt differently or isn't there; print data.keys() to check."),
      [("What does <code>json.load(f)</code> return for a JSON object?", ["A dict", "A string", "A list", "A tuple"], 0, "Objects become dicts."),
       ("How do you get the first member of the first team?", ["data[\"teams\"][0][\"members\"][0]", "data.teams[0].members[0]", "data[0][0]", "data[\"members\"][0]"], 0, "Step by step."),
       ("What does <code>d.get(\"x\", 0)</code> return when x is missing?", ["0", "None", "An error", "\"x\""], 0, "A default."),
       ("Are JSON keys case-sensitive?", ["Yes", "No", "Only in Python", "Only for numbers"], 0, "\"City\" isn't \"city\"."),
       ("What does <code>[m for t in teams for m in t[\"members\"]]</code> do?", ["Flattens all members into one list", "Counts teams", "Sorts members", "Raises an error"], 0, "Nested loop."),
       ("What do JSON numbers like 31 become in Python?", ["int", "str", "float always", "Decimal"], 0, "31.0 becomes float."),
       ("What does a JSON array become in Python?", ["A list", "A tuple", "A set", "A dict"], 0, "Lists."),
       ("Why keep a pin code like 500081 as a string?", ["It's an identifier, not a number to calculate with", "JSON can't store it", "It's shorter", "No reason"], 0, "Leading zeros too."),
       ("How can you see which keys a loaded dict has?", ["list(data) or data.keys()", "data.size()", "json.keys(data)", "len(data)"], 0, "Inspect first."),
       ("What does <code>len(t[\"members\"])</code> give?", ["The number of members in team t", "The team name length", "An error", "Always 1"], 0, "List length.")]),

    S("Updating JSON data",
      W("Build a notes store",
        "To change JSON on disk: load it, change the Python data, and save it again. Wrap that in load/save helpers and you have a tiny database. A missing file just means \"start empty\".",
        ["Write <code>load(path)</code> returning <code>{\"next_id\": 1, \"notes\": []}</code> when the file is missing, and <code>save(path, data)</code>",
         "Write <code>add_note(path, text)</code> that stores <code>{\"id\", \"text\", \"done\": False}</code>, bumps next_id and returns the new id",
         "Write <code>mark_done(path, note_id)</code> that returns True after saving, or False if the id isn't found",
         "Delete any old <code>notes.json</code>, then print <code>Added: 1</code>, <code>Added: 2</code>, <code>Done 1: True</code> and <code>Done 7: False</code>",
         "Print <code>Open: ['build api']</code> and <code>Next id: 3</code>"],
        ["Added: 1", "Added: 2", "Done 1: True", "Done 7: False", "Open: ['build api']", "Next id: 3"],
        r'''import json
import os


def load(path):
    try:
        with open(path) as f:
            return json.load(f)
    except FileNotFoundError:
        return {"next_id": 1, "notes": []}


def save(path, data):
    with open(path, "w") as f:
        json.dump(data, f, indent=2)


def add_note(path, text):
    data = load(path)
    note = {"id": data["next_id"], "text": text, "done": False}
    data["notes"].append(note)
    data["next_id"] += 1
    save(path, data)
    return note["id"]


def mark_done(path, note_id):
    data = load(path)
    for note in data["notes"]:
        if note["id"] == note_id:
            note["done"] = True
            save(path, data)
            return True
    return False


if os.path.exists("notes.json"):
    os.remove("notes.json")
print("Added:", add_note("notes.json", "learn json"))
print("Added:", add_note("notes.json", "build api"))
print("Done 1:", mark_done("notes.json", 1))
print("Done 7:", mark_done("notes.json", 7))
data = load("notes.json")
print("Open:", [n["text"] for n in data["notes"] if not n["done"]])
print("Next id:", data["next_id"])
''',
        "Store next_id in the file so ids keep counting up even after notes are deleted."),
      F("Fix the visit counter",
        "Two mistakes. Fix them.",
        ["<code>data[\"visits\"] + 1</code> calculates but doesn't store: use <code>+= 1</code>.",
         "Save over the old JSON with <code>\"w\"</code>; appending makes two JSON objects in one file."],
        r'''import json

with open("counter.json", "w") as f:
    json.dump({"visits": 10}, f)

with open("counter.json") as f:
    data = json.load(f)
data["visits"] + 1
with open("counter.json", "a") as f:
    json.dump(data, f)

with open("counter.json") as f:
    print("Visits:", json.load(f)["visits"])
''',
        "Visits: 11",
        r'''import json

with open("counter.json", "w") as f:
    json.dump({"visits": 10}, f)

with open("counter.json") as f:
    data = json.load(f)
data["visits"] += 1
with open("counter.json", "w") as f:
    json.dump(data, f)

with open("counter.json") as f:
    print("Visits:", json.load(f)["visits"])
''',
        "JSONDecodeError: Extra data means the file holds more than one JSON value, often from appending."),
      [("How do you update one value in a JSON file?", ["Load, change in Python, save the whole thing", "Edit the line with seek", "Append the new value", "Use json.update"], 0, "Rewrite."),
       ("Why does appending JSON break the file?", ["A JSON file must hold one value; appending adds a second", "JSON can't be appended at all", "It's a Python bug", "It doesn't"], 0, "Extra data."),
       ("What should load() return when the file is missing?", ["Sensible empty data", "None always", "An error to the user", "The previous data"], 0, "First run."),
       ("Why keep <code>next_id</code> in the file?", ["Ids stay unique across runs", "JSON requires it", "To sort notes", "To count lines"], 0, "No reuse."),
       ("What does <code>os.remove(\"notes.json\")</code> do?", ["Deletes the file", "Empties it", "Renames it", "Closes it"], 0, "Fresh start."),
       ("Which format is one JSON object per line?", ["JSON Lines (.jsonl)", "CSV", "YAML", "XML"], 0, "Appending works there."),
       ("When does a JSON file stop being a good database?", ["With lots of data or many users writing at once", "Over 10 records", "Never", "Always"], 0, "Then use SQL or NoSQL."),
       ("What does <code>x + 1</code> on its own line do?", ["Calculates and throws the result away", "Adds 1 to x", "Raises an error", "Prints x+1"], 0, "Use +=."),
       ("Why use the same helpers for every change?", ["The file format is handled in one place", "It's faster", "JSON requires it", "To hide errors"], 0, "DRY."),
       ("What does <code>mark_done</code> return for a missing id?", ["False", "True", "None", "An error"], 0, "Nothing matched.")]),

    S("Handling bad JSON",
      W("Survive broken input",
        "JSON from users, files or the network can be broken. json.loads raises json.JSONDecodeError (a kind of ValueError). Catch it, then check the shape: valid JSON can still be the wrong type or miss keys.",
        ["Write <code>parse_user(text)</code> returning <code>invalid JSON</code>, <code>expected an object</code>, <code>missing name</code> or <code>user NAME</code>",
         "Run it on: a valid user, single quotes, a trailing comma, a list, an object without name, and an empty string; print <code>1: user Riya</code> and so on",
         "Print <code>JSONDecodeError is a ValueError: True</code>",
         "Write a cut-off JSON file, load it with a fallback, and print <code>Theme: light</code>"],
        ["1: user Riya", "2: invalid JSON", "3: invalid JSON", "4: expected an object", "5: missing name", "6: invalid JSON", "JSONDecodeError is a ValueError: True",
         "Theme: light"],
        r'''import json


def parse_user(text):
    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        return "invalid JSON"
    if not isinstance(data, dict):
        return "expected an object"
    if "name" not in data:
        return "missing name"
    return f"user {data['name']}"


samples = ['{"name": "Riya", "age": 20}', "{'name': 'Rahul'}", '{"name": "Asha",}', "[1, 2, 3]", '{"age": 30}', ""]
for number, text in enumerate(samples, start=1):
    print(f"{number}: {parse_user(text)}")
print("JSONDecodeError is a ValueError:", issubclass(json.JSONDecodeError, ValueError))

with open("broken.json", "w") as f:
    f.write('{"theme": "dark"')
try:
    with open("broken.json") as f:
        settings = json.load(f)
except json.JSONDecodeError:
    settings = {"theme": "light"}
print("Theme:", settings["theme"])
''',
        "JSON doesn't allow trailing commas or single quotes, even though Python does."),
      F("Fix the safe loader",
        "Two mistakes. Fix them.",
        ["The exception is <code>json.JSONDecodeError</code>.",
         "JSON spells None as <code>null</code>: <code>'{\"n\": null}'</code>."],
        r'''import json


def safe_load(text):
    try:
        return json.loads(text)
    except json.JSONError:
        return {}


print(safe_load('{"ok": true}'))
print(safe_load("{ok: true}"))
print(safe_load('{"n": None}'))
''',
        "{'ok': True}\n{}\n{'n': None}",
        r'''import json


def safe_load(text):
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {}


print(safe_load('{"ok": true}'))
print(safe_load("{ok: true}"))
print(safe_load('{"n": null}'))
''',
        "AttributeError: module 'json' has no attribute ... means the name after json. is misspelt."),
      [("Which error does <code>json.loads(\"{bad}\")</code> raise?", ["json.JSONDecodeError", "SyntaxError", "KeyError", "TypeError"], 0, "Catch it."),
       ("JSONDecodeError is a subclass of which error?", ["ValueError", "TypeError", "OSError", "KeyError"], 0, "except ValueError also works."),
       ("Is <code>{\"a\": 1,}</code> valid JSON?", ["No, trailing commas aren't allowed", "Yes", "Only in Python", "Only in arrays"], 0, "Strict format."),
       ("What does <code>json.loads(\"\")</code> do?", ["Raises JSONDecodeError", "Returns None", "Returns {}", "Returns \"\""], 0, "Empty isn't JSON."),
       ("Why check <code>isinstance(data, dict)</code> after parsing?", ["Valid JSON could be a list, number or string", "loads always returns a list", "To sort it", "It's required"], 0, "Validate the shape."),
       ("What should an app do with a corrupt settings file?", ["Fall back to defaults (and maybe warn)", "Crash", "Delete Python", "Loop forever"], 0, "Graceful."),
       ("Which of these is valid JSON?", ["[1, 2, 3]", "[1, 2, 3,]", "(1, 2, 3)", "{1, 2, 3}"], 0, "An array."),
       ("What does <code>e.pos</code> on a JSONDecodeError give?", ["The character position of the error", "The line text", "The file name", "The key"], 0, "Also e.lineno."),
       ("Why is <code>{ok: true}</code> invalid JSON?", ["Keys need double quotes", "true should be True", "Braces are wrong", "It is valid"], 0, "\"ok\"."),
       ("Where do you put validation for API input?", ["Right where the data enters, before using it", "At the end of the program", "Nowhere", "In print statements"], 0, "Fail early.")]),
]
