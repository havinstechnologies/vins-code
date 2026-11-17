from .helpers import S, T, W, F

DAY = 49  # Reading and Writing Files (Sprint 3: file handling)

TOPIC = T(
    "Reading and Writing Files",
    "open() and close(), with, read(), readline(), readlines(), write and append, file modes r w a r+ w+ a+ x, seek and tell, FileNotFoundError",
    W("Keep a diary file",
      "Files keep data after the program ends. open() a file with a mode (w to write, a to append, r to read), and use with so Python closes it for you, even if an error happens.",
      ["Write <code>Mon: started OOP</code> and <code>Tue: inheritance</code> (one per line) to <code>diary.txt</code> with mode <code>\"w\"</code>",
       "Append <code>Wed: file handling</code> with mode <code>\"a\"</code>",
       "Read the lines with <code>readlines()</code> and print <code>Entries: 3</code> and <code>First: Mon: started OOP</code>",
       "Loop over the file with <code>enumerate(f, start=1)</code> and print <code>Line 3: Wed: file handling</code> for lines containing \"file\"",
       "Read the whole text and print <code>Characters: 53</code>, then <code>Closed: True</code> after the with block",
       "Print <code>Missing file handled</code> when opening <code>no_such_diary.txt</code> raises FileNotFoundError"],
      ["Entries: 3", "First: Mon: started OOP", "Line 3: Wed: file handling", "Characters: 53", "Closed: True", "Missing file handled"],
      r'''with open("diary.txt", "w") as f:
    f.write("Mon: started OOP\n")
    f.write("Tue: inheritance\n")
with open("diary.txt", "a") as f:
    f.write("Wed: file handling\n")

with open("diary.txt") as f:
    lines = f.readlines()
print("Entries:", len(lines))
print("First:", lines[0].strip())

with open("diary.txt") as f:
    for number, line in enumerate(f, start=1):
        if "file" in line:
            print(f"Line {number}: {line.strip()}")

with open("diary.txt") as f:
    text = f.read()
print("Characters:", len(text))
print("Closed:", f.closed)

try:
    open("no_such_diary.txt")
except FileNotFoundError:
    print("Missing file handled")
''',
      "write() doesn't add a newline for you; put \\n at the end of each line."),
    F("Fix the to-do file",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["End the first task with a newline: <code>\"buy milk\\n\"</code>.",
       "End the second task with a newline too: <code>\"call Riya\\n\"</code>.",
       "Adding to a file needs mode <code>\"a\"</code>; <code>\"w\"</code> wipes it first."],
      r'''with open("todo.txt", "w") as f:
    f.write("buy milk")
    f.write("call Riya")

with open("todo.txt", "w") as f:
    f.write("pay fees\n")

with open("todo.txt") as f:
    tasks = f.read().splitlines()

print("Tasks:", tasks)
print("Count:", len(tasks))
''',
      "Tasks: ['buy milk', 'call Riya', 'pay fees']\nCount: 3",
      r'''with open("todo.txt", "w") as f:
    f.write("buy milk\n")
    f.write("call Riya\n")

with open("todo.txt", "a") as f:
    f.write("pay fees\n")

with open("todo.txt") as f:
    tasks = f.read().splitlines()

print("Tasks:", tasks)
print("Count:", len(tasks))
''',
      "Opening with \"w\" empties the file straight away, before you write anything.",
      mistakes=3),
)

QUIZ = [
    ("Which mode adds to the end of a file without erasing it?", ["\"a\"", "\"w\"", "\"r\"", "\"x\""], 0,
     "Append."),
    ("Why use <code>with open(...) as f:</code>?", ["The file is closed automatically, even after an error", "It reads faster", "It encrypts the file", "It's the only way to open files"], 0,
     "A context manager."),
    ("What does <code>readlines()</code> return?", ["A list of lines, each ending with \\n", "One string", "The first line", "The number of lines"], 0,
     "Strip them if needed."),
    ("Which error does opening a missing file for reading raise?", ["FileNotFoundError", "KeyError", "ValueError", "EOFError"], 0,
     "Catch it with try/except."),
    ("What does <code>f.seek(0)</code> do?", ["Moves back to the start of the file", "Deletes the file", "Closes the file", "Reads 0 characters"], 0,
     "Then read again."),
]

SUBS = [
    S("Opening and closing files",
      W("Open, use, close",
        "open(name, mode) returns a file object. Close it when you're done so the data is saved; with does that for you. The file object remembers its name, mode and whether it's closed.",
        ["Open <code>hello.txt</code> for writing with <code>encoding=\"utf-8\"</code>, write <code>Hello, files!</code>, and print <code>Open now: True</code>",
         "Call <code>close()</code> and print <code>Closed after close(): True</code>",
         "Reopen it with <code>with</code> and print <code>Inside with: Hello, files!</code>",
         "After the block print <code>Closed after with: True</code>",
         "Print <code>Name: hello.txt</code> and <code>Mode: r</code>"],
        ["Open now: True", "Closed after close(): True", "Inside with: Hello, files!", "Closed after with: True", "Name: hello.txt", "Mode: r"],
        r'''f = open("hello.txt", "w", encoding="utf-8")
f.write("Hello, files!")
print("Open now:", not f.closed)
f.close()
print("Closed after close():", f.closed)
with open("hello.txt", encoding="utf-8") as f:
    print("Inside with:", f.read())
print("Closed after with:", f.closed)
print("Name:", f.name)
print("Mode:", f.mode)
''',
        "The default mode is \"r\" (read text), so open(name) alone opens for reading."),
      F("Fix the file handling",
        "Three mistakes. Fix them.",
        ["<code>close</code> is a method: <code>file.close()</code>.",
         "A with line ends with a colon.",
         "<code>closed</code> is an attribute, not a method: <code>file.closed</code>."],
        r'''file = open("greet.txt", "w")
file.write("Namaste")
file.close

with open("greet.txt") as file
    message = file.read()

print("Message:", message)
print("Closed:", file.closed())
''',
        "Message: Namaste\nClosed: True",
        r'''file = open("greet.txt", "w")
file.write("Namaste")
file.close()

with open("greet.txt") as file:
    message = file.read()

print("Message:", message)
print("Closed:", file.closed)
''',
        "Data you write may sit in a buffer until the file is closed; closing saves it."),
      [("What does <code>open(\"a.txt\")</code> use as the mode?", ["\"r\" (read text)", "\"w\"", "\"a\"", "No mode"], 0, "Read is the default."),
       ("What does <code>f.close()</code> do?", ["Saves buffered data and releases the file", "Deletes the file", "Empties the file", "Nothing"], 0, "Always close files."),
       ("When does a <code>with</code> block close the file?", ["When the block ends, even after an error", "Never", "When the program ends", "After one read"], 0, "Automatic."),
       ("What does <code>f.closed</code> tell you?", ["Whether the file is closed", "The file size", "The mode", "The name"], 0, "True or False."),
       ("Why pass <code>encoding=\"utf-8\"</code>?", ["So text with any language's letters is read and written the same everywhere", "It's faster", "It compresses the file", "It's required for numbers"], 0, "Be explicit."),
       ("What happens if you write to a file opened with \"r\"?", ["io.UnsupportedOperation error", "It works", "The file is deleted", "Nothing"], 0, "Not writable."),
       ("What does <code>f.name</code> hold?", ["The file name you opened", "The first line", "The folder", "The size"], 0, "e.g. hello.txt."),
       ("Can you read from a closed file?", ["No, ValueError: I/O operation on closed file", "Yes", "Only the first line", "Only in binary"], 0, "Open it again."),
       ("Which keyword makes the file close automatically?", ["with", "try", "def", "close"], 0, "with open(...) as f."),
       ("What does <code>f.write(\"Hi\")</code> return?", ["2, the number of characters written", "None", "True", "\"Hi\""], 0, "A count.")]),

    S("Reading files",
      W("Read in different ways",
        "read() returns everything as one string, readline() returns the next line, readlines() returns a list of lines, and looping over the file gives one line at a time (best for big files).",
        ["Write a 4-line poem to <code>poem.txt</code>: Twinkle twinkle / little star / how I wonder / what you are",
         "Read two lines with <code>readline()</code> and the rest with <code>read()</code>; print <code>First: Twinkle twinkle</code>, <code>Second: little star</code> and <code>Rest lines: 2</code>",
         "Print the first two items of <code>readlines()</code>",
         "Loop over the file to count words and print <code>Words: 10</code>",
         "Print <code>First 7 chars: Twinkle</code> with <code>f.read(7)</code>"],
        ["First: Twinkle twinkle", "Second: little star", "Rest lines: 2", "readlines: ['Twinkle twinkle\\n', 'little star\\n']", "Words: 10", "First 7 chars: Twinkle"],
        r'''with open("poem.txt", "w") as f:
    f.write("Twinkle twinkle\nlittle star\nhow I wonder\nwhat you are\n")

with open("poem.txt") as f:
    first = f.readline()
    second = f.readline()
    rest = f.read()
print("First:", first.strip())
print("Second:", second.strip())
print("Rest lines:", len(rest.splitlines()))

with open("poem.txt") as f:
    lines = f.readlines()
print("readlines:", lines[:2])

with open("poem.txt") as f:
    words = sum(len(line.split()) for line in f)
print("Words:", words)

with open("poem.txt") as f:
    print("First 7 chars:", f.read(7))
''',
        "Each read continues from where the last one stopped; reopen or seek(0) to start again."),
      F("Fix the score reader",
        "Two mistakes. Fix them.",
        ["Loop over the file itself (<code>for line in f</code>); <code>readline()</code> returns one line, and looping over it gives characters.",
         "Scores are read as text: add <code>int(score)</code>."],
        r'''with open("scores.txt", "w") as f:
    f.write("Riya 91\nRahul 78\nAsha 85\n")

total = 0
with open("scores.txt") as f:
    for line in f.readline():
        name, score = line.split()
        total += score
print("Total:", total)
''',
        "Total: 254",
        r'''with open("scores.txt", "w") as f:
    f.write("Riya 91\nRahul 78\nAsha 85\n")

total = 0
with open("scores.txt") as f:
    for line in f:
        name, score = line.split()
        total += int(score)
print("Total:", total)
''',
        "Everything read from a text file is a string; convert numbers before doing maths."),
      [("What does <code>f.read()</code> return?", ["The whole file as one string", "A list of lines", "The first line", "The file name"], 0, "Everything at once."),
       ("What does <code>f.readline()</code> return at the end of the file?", ["An empty string", "None", "An error", "\\n"], 0, "\"\" means done."),
       ("What's the most memory-friendly way to read a huge file?", ["for line in f:", "f.read()", "f.readlines()", "list(f)"], 0, "One line at a time."),
       ("What does <code>f.read(7)</code> do?", ["Reads at most 7 characters", "Reads line 7", "Reads 7 lines", "Skips 7 characters"], 0, "A size limit."),
       ("Why use <code>line.strip()</code>?", ["To remove the newline and spaces at the ends", "To split words", "To lower-case", "To count lines"], 0, "Lines end with \\n."),
       ("What does <code>\"a b\\n\".split()</code> give?", ["['a', 'b']", "['a b']", "['a', 'b', '\\n']", "['a', ' b']"], 0, "split() also drops the newline."),
       ("After <code>readline()</code> twice, where does <code>read()</code> start?", ["At line 3", "At the start", "At the end", "At line 2"], 0, "The position moves forward."),
       ("What does <code>text.splitlines()</code> do?", ["Splits text into lines without the \\n", "Splits on spaces", "Counts lines", "Joins lines"], 0, "Handy after read()."),
       ("What type is every value read from a text file?", ["str", "int", "bytes", "Depends on the content"], 0, "Convert numbers."),
       ("How do you read the file again from the beginning?", ["f.seek(0) or open it again", "f.reset()", "f.start()", "You can't"], 0, "Move the position.")]),

    S("Writing and appending",
      W("Write and add lines",
        "Mode \"w\" creates the file, or empties it if it exists; mode \"a\" adds to the end. write() returns how many characters it wrote, writelines() writes many strings, and print(..., file=f) writes a line too.",
        ["Write <code>Class list</code> to <code>class.txt</code> with <code>\"w\"</code>, keep the count write() returns, and add Riya, Rahul and Asha with <code>writelines</code>",
         "Print <code>Header characters: 11</code>",
         "Append John with <code>write</code> and Meena with <code>print(\"Meena\", file=f)</code>",
         "Print <code>Lines: ['Class list', 'Riya', 'Rahul', 'Asha', 'John', 'Meena']</code>",
         "Open with <code>\"w\"</code> again, write <code>reset</code> and print <code>After w: reset</code>"],
        ["Header characters: 11", "Lines: ['Class list', 'Riya', 'Rahul', 'Asha', 'John', 'Meena']", "After w: reset"],
        r'''names = ["Riya", "Rahul", "Asha"]
with open("class.txt", "w") as f:
    count = f.write("Class list\n")
    f.writelines(name + "\n" for name in names)
print("Header characters:", count)

with open("class.txt", "a") as f:
    f.write("John\n")
with open("class.txt", "a") as f:
    print("Meena", file=f)

with open("class.txt") as f:
    lines = f.read().splitlines()
print("Lines:", lines)

with open("class.txt", "w") as f:
    f.write("reset\n")
with open("class.txt") as f:
    print("After w:", f.read().strip())
''',
        "writelines() doesn't add newlines between items, so add them yourself."),
      F("Fix the log writer",
        "Three mistakes. Fix them.",
        ["Start a fresh log each run with mode <code>\"w\"</code>.",
         "Give each entry its own line: <code>f.write(entry + \"\\n\")</code>.",
         "A file opened with <code>\"r\"</code> can't be written; add to it with <code>\"a\"</code>."],
        r'''log = ["start", "load", "done"]
with open("log.txt", "a") as f:
    for entry in log:
        f.write(entry)

with open("log.txt", "r") as f:
    f.write("extra\n")

with open("log.txt") as f:
    print(f.read().splitlines())
''',
        "['start', 'load', 'done', 'extra']",
        r'''log = ["start", "load", "done"]
with open("log.txt", "w") as f:
    for entry in log:
        f.write(entry + "\n")

with open("log.txt", "a") as f:
    f.write("extra\n")

with open("log.txt") as f:
    print(f.read().splitlines())
''',
        "io.UnsupportedOperation: not writable means the file was opened for reading only."),
      [("What does mode \"w\" do to an existing file?", ["Empties it", "Adds to the end", "Refuses to open", "Reads it"], 0, "Truncates."),
       ("What does mode \"a\" do if the file doesn't exist?", ["Creates it", "Raises an error", "Reads it", "Does nothing"], 0, "Then appends."),
       ("Does <code>f.write(\"Hi\")</code> add a newline?", ["No", "Yes", "Only in \"a\" mode", "Only on Windows"], 0, "Add \\n yourself."),
       ("What does <code>print(\"x\", file=f)</code> do?", ["Writes x and a newline to f", "Prints x on screen", "Reads x", "Deletes f"], 0, "print can target a file."),
       ("What does <code>writelines([\"a\", \"b\"])</code> write?", ["ab", "a\\nb", "['a', 'b']", "a b"], 0, "No separators."),
       ("What does <code>len(\"Class list\\n\")</code> give?", ["11", "10", "12", "2"], 0, "\\n counts as one."),
       ("Why might a log opened with \"a\" grow each time you run?", ["Append keeps the old content", "It's a bug in Python", "Logs always double", "It doesn't"], 0, "Use \"w\" to start fresh."),
       ("Which mode creates a file but fails if it already exists?", ["\"x\"", "\"w\"", "\"a\"", "\"r\""], 0, "Exclusive create."),
       ("When is written data guaranteed to be in the file?", ["After close() or flush()", "Immediately always", "After a minute", "Never"], 0, "Buffers are flushed."),
       ("What does <code>f.flush()</code> do?", ["Pushes buffered data to the file without closing it", "Empties the file", "Closes the file", "Deletes it"], 0, "Useful for logs.")]),

    S("File modes",
      W("Read and write in one go",
        "Modes with + allow reading and writing: r+ (file must exist, no wiping), w+ (wipes first) and a+ (writes always go to the end). f.seek(pos) moves the position and f.tell() reports it. Mode x creates a new file and fails if it exists.",
        ["Open <code>notes.txt</code> with <code>\"w+\"</code>, write alpha and beta lines, <code>seek(0)</code> and print <code>w+ read back: ['alpha', 'beta']</code>",
         "Open with <code>\"r+\"</code>, read the first line, seek to 0, write <code>ALPHA</code>; then print <code>r+ changed: alpha -> ALPHA</code>",
         "Open with <code>\"a+\"</code>, write gamma and print <code>a+ position at end: 17</code> using <code>tell()</code>",
         "Seek to 0 and print <code>a+ all: ['ALPHA', 'beta', 'gamma']</code>",
         "Print <code>x refuses an existing file</code> when mode <code>\"x\"</code> raises FileExistsError"],
        ["w+ read back: ['alpha', 'beta']", "r+ changed: alpha -> ALPHA", "a+ position at end: 17", "a+ all: ['ALPHA', 'beta', 'gamma']", "x refuses an existing file"],
        r'''with open("notes.txt", "w+") as f:
    f.write("alpha\nbeta\n")
    f.seek(0)
    print("w+ read back:", f.read().split())

with open("notes.txt", "r+") as f:
    first = f.readline().strip()
    f.seek(0)
    f.write("ALPHA")
with open("notes.txt") as f:
    print("r+ changed:", first, "->", f.readline().strip())

with open("notes.txt", "a+") as f:
    f.write("gamma\n")
    print("a+ position at end:", f.tell())
    f.seek(0)
    print("a+ all:", f.read().split())

try:
    open("notes.txt", "x")
except FileExistsError:
    print("x refuses an existing file")
''',
        "r+ overwrites characters in place: ALPHA replaced alpha because they're the same length."),
      F("Fix the counter file",
        "Two mistakes. Fix them.",
        ["To read and then write the same file, open it with <code>\"r+\"</code>.",
         "To print the value, open the file for reading (<code>\"r\"</code>); <code>\"w\"</code> wipes it and can't read."],
        r'''with open("counter.txt", "w") as f:
    f.write("5")

with open("counter.txt", "r") as f:
    value = int(f.read())
    f.seek(0)
    f.write(str(value + 1))

with open("counter.txt", "w") as f:
    print("Counter:", f.read())
''',
        "Counter: 6",
        r'''with open("counter.txt", "w") as f:
    f.write("5")

with open("counter.txt", "r+") as f:
    value = int(f.read())
    f.seek(0)
    f.write(str(value + 1))

with open("counter.txt", "r") as f:
    print("Counter:", f.read())
''',
        "io.UnsupportedOperation: not readable means the mode doesn't allow reading."),
      [("Which mode reads and writes without wiping the file?", ["\"r+\"", "\"w+\"", "\"w\"", "\"x\""], 0, "The file must exist."),
       ("What does \"w+\" do first?", ["Empties (or creates) the file", "Reads it", "Appends", "Fails if it exists"], 0, "Then read and write."),
       ("Where do writes go in \"a+\" mode?", ["Always to the end", "Where you seek to", "The start", "Nowhere"], 0, "Reads can be anywhere."),
       ("What does <code>f.tell()</code> return?", ["The current position in the file", "The file size always", "The line number", "The mode"], 0, "Use with seek."),
       ("What does mode \"x\" do?", ["Creates a new file and fails if it exists", "Deletes a file", "Executes a file", "Reads in binary"], 0, "Exclusive create."),
       ("Which error does \"x\" raise for an existing file?", ["FileExistsError", "FileNotFoundError", "PermissionError", "ValueError"], 0, "Safe creation."),
       ("Which mode reads binary data like images?", ["\"rb\"", "\"r\"", "\"rt\"", "\"r+\""], 0, "Returns bytes."),
       ("What does \"r+\" do if the file doesn't exist?", ["Raises FileNotFoundError", "Creates it", "Opens an empty file", "Appends"], 0, "Like \"r\"."),
       ("Why call <code>seek(0)</code> after writing in \"w+\"?", ["To move back to the start before reading", "To save the file", "To delete the text", "It's required to close"], 0, "The position is at the end."),
       ("What does <code>f.seek(0, 2)</code> do?", ["Moves to the end of the file", "Moves to line 2", "Reads 2 characters", "Closes the file"], 0, "Whence 2 means from the end.")]),

    S("Handling file errors",
      W("Fail gracefully",
        "File operations can fail: the file may be missing, or closed. Wrap them in try/except; else runs when nothing went wrong and finally always runs. os.path.exists() checks first.",
        ["Write <code>read_config(path)</code>: on FileNotFoundError return <code>missing.cfg: not found, using defaults</code>; in <code>else</code> return <code>app.cfg: 2 settings</code>; in <code>finally</code> print <code>checked path</code>",
         "Write <code>theme=dark</code> and <code>lang=en</code> to <code>app.cfg</code>, then print <code>read_config</code> for app.cfg and missing.cfg",
         "Print <code>Exists: True False</code> with <code>os.path.exists</code>",
         "Read from a closed file and print <code>Error: I/O operation on closed file.</code>"],
        ["checked app.cfg", "app.cfg: 2 settings", "checked missing.cfg", "missing.cfg: not found, using defaults", "Exists: True False", "Error: I/O operation on closed file."],
        r'''import os


def read_config(path):
    try:
        with open(path) as f:
            text = f.read()
    except FileNotFoundError:
        return f"{path}: not found, using defaults"
    else:
        return f"{path}: {len(text.splitlines())} settings"
    finally:
        print("checked", path)


with open("app.cfg", "w") as f:
    f.write("theme=dark\nlang=en\n")
print(read_config("app.cfg"))
print(read_config("missing.cfg"))
print("Exists:", os.path.exists("app.cfg"), os.path.exists("missing.cfg"))
f = open("app.cfg")
f.close()
try:
    f.read()
except ValueError as e:
    print("Error:", e)
''',
        "finally runs before the function actually returns, so checked appears before the result."),
      F("Fix the average reader",
        "Two mistakes. Fix them.",
        ["The exception class is <code>FileNotFoundError</code>.",
         "<code>int(\"ten\")</code> raises <code>ValueError</code>, so catch that."],
        r'''def average_from(path):
    try:
        with open(path) as f:
            numbers = [int(line) for line in f]
    except FileNotFound:
        return "no file"
    except TypeError:
        return "bad number"
    return sum(numbers) / len(numbers)


with open("nums.txt", "w") as f:
    f.write("10\n20\n30\n")
with open("bad.txt", "w") as f:
    f.write("10\nten\n")
print(average_from("nums.txt"))
print(average_from("bad.txt"))
print(average_from("nowhere.txt"))
''',
        "20.0\nbad number\nno file",
        r'''def average_from(path):
    try:
        with open(path) as f:
            numbers = [int(line) for line in f]
    except FileNotFoundError:
        return "no file"
    except ValueError:
        return "bad number"
    return sum(numbers) / len(numbers)


with open("nums.txt", "w") as f:
    f.write("10\n20\n30\n")
with open("bad.txt", "w") as f:
    f.write("10\nten\n")
print(average_from("nums.txt"))
print(average_from("bad.txt"))
print(average_from("nowhere.txt"))
''',
        "Python only checks an except clause's name when an error actually reaches it, so a typo can hide for a while."),
      [("Which error means the file doesn't exist?", ["FileNotFoundError", "IOError only", "KeyError", "NameError"], 0, "A subclass of OSError."),
       ("When does the <code>else</code> block of a try run?", ["When no exception happened", "Always", "Only after an error", "Never"], 0, "Success path."),
       ("When does <code>finally</code> run?", ["Always, error or not", "Only on errors", "Only on success", "Never"], 0, "Clean-up code."),
       ("What does <code>os.path.exists(\"a.txt\")</code> return?", ["True if the path exists", "The file text", "The size", "An error if missing"], 0, "No exception."),
       ("Which error does <code>int(\"ten\")</code> raise?", ["ValueError", "TypeError", "NameError", "KeyError"], 0, "Bad value."),
       ("Which is the base class of file errors like FileNotFoundError?", ["OSError", "ValueError", "LookupError", "ArithmeticError"], 0, "PermissionError too."),
       ("Which error might opening a protected system file raise?", ["PermissionError", "ZeroDivisionError", "IndexError", "SyntaxError"], 0, "No access."),
       ("What's wrong with <code>except:</code> on its own?", ["It catches everything, hiding real bugs", "It's a SyntaxError", "It's slow", "Nothing"], 0, "Name the errors you expect."),
       ("Why return a default instead of crashing for a missing config?", ["The program can still run with sensible settings", "Crashing is faster", "Files are optional in Python", "It hides the error forever"], 0, "Graceful fallback."),
       ("What message does reading a closed file give?", ["I/O operation on closed file.", "File not found", "Permission denied", "End of file"], 0, "A ValueError.")]),
]
