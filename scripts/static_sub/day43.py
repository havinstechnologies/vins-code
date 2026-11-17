from .helpers import S, T, W, F

DAY = 43  # Instance Variables and Methods

TOPIC = T(
    "Instance Variables and Methods",
    "instance variables, object state, query and command methods, __eq__ and __lt__, static methods, copying objects",
    W("Track a student's marks",
      "Instance variables hold each object's own data; instance methods read and change it. Here every Gradebook keeps its own dict of marks.",
      ["Write <code>Gradebook(student)</code> with an empty <code>marks</code> dict",
       "<code>add_mark(subject, mark)</code> raises <code>ValueError(f\"bad mark {mark}\")</code> unless 0 ≤ mark ≤ 100, otherwise stores it",
       "<code>average()</code> returns the mean rounded to 1 place, or 0 when there are no marks; <code>best_subject()</code> returns the top subject",
       "<code>report()</code> returns <code>Riya: 3 subjects, average 87.3, best Python</code> for Maths 88, Python 95, English 79; print it",
       "Change Maths to 92 and print <code>Maths now: 92</code> and <code>Average now: 88.7</code>",
       "Print <code>Error: bad mark 120</code> for Art 120, then <code>Empty average: 0</code> for a new Gradebook"],
      ["Riya: 3 subjects, average 87.3, best Python", "Maths now: 92", "Average now: 88.7", "Error: bad mark 120", "Empty average: 0"],
      r'''class Gradebook:
    def __init__(self, student):
        self.student = student
        self.marks = {}

    def add_mark(self, subject, mark):
        if not 0 <= mark <= 100:
            raise ValueError(f"bad mark {mark}")
        self.marks[subject] = mark

    def average(self):
        if not self.marks:
            return 0
        return round(sum(self.marks.values()) / len(self.marks), 1)

    def best_subject(self):
        return max(self.marks, key=self.marks.get)

    def report(self):
        return f"{self.student}: {len(self.marks)} subjects, average {self.average()}, best {self.best_subject()}"


book = Gradebook("Riya")
for subject, mark in [("Maths", 88), ("Python", 95), ("English", 79)]:
    book.add_mark(subject, mark)
print(book.report())
book.add_mark("Maths", 92)
print("Maths now:", book.marks["Maths"])
print("Average now:", book.average())
try:
    book.add_mark("Art", 120)
except ValueError as e:
    print("Error:", e)
print("Empty average:", Gradebook("Rahul").average())
''',
      "max(d, key=d.get) returns the key with the biggest value."),
    F("Fix the lap timer",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["<code>tick</code> must change the object's seconds: <code>self.seconds += n</code>.",
       "Call <code>t.lap()</code> with brackets the second time too.",
       "Call <code>t.total_laps()</code> to get the number."],
      r'''class Timer:
    def __init__(self):
        self.seconds = 0
        self.laps = []

    def tick(self, n=1):
        seconds = self.seconds + n

    def lap(self):
        self.laps.append(self.seconds)

    def total_laps(self):
        return len(self.laps)


t = Timer()
t.tick(5)
t.lap()
t.tick(3)
t.lap
print("Laps:", t.laps)
print("Count:", t.total_laps)
''',
      "Laps: [5, 8]\nCount: 2",
      r'''class Timer:
    def __init__(self):
        self.seconds = 0
        self.laps = []

    def tick(self, n=1):
        self.seconds += n

    def lap(self):
        self.laps.append(self.seconds)

    def total_laps(self):
        return len(self.laps)


t = Timer()
t.tick(5)
t.lap()
t.tick(3)
t.lap()
print("Laps:", t.laps)
print("Count:", t.total_laps())
''',
      "Printing a method without brackets shows a bound method instead of its result.",
      mistakes=3),
)

QUIZ = [
    ("What is an instance variable?", ["Data stored on one object, like self.marks", "A variable shared by the class", "A local variable in a method", "A global constant"], 0,
     "Each object has its own."),
    ("What's a command method?", ["One that changes the object's state", "One that only returns information", "A static method", "A constructor"], 0,
     "Queries answer; commands change."),
    ("Which method lets <code>==</code> compare two objects by value?", ["__eq__", "__cmp__", "__equal__", "__is__"], 0,
     "Without it, == checks identity."),
    ("What does <code>@staticmethod</code> remove?", ["The automatic self argument", "The method name", "The class", "The return value"], 0,
     "A plain helper inside the class."),
    ("Which copy gives nested lists their own copies?", ["copy.deepcopy", "copy.copy", "b = a", "list(a)"], 0,
     "A shallow copy shares the inner objects."),
]

SUBS = [
    S("Instance variables and state",
      W("Change state step by step",
        "An object's instance variables are its state. Methods move it from one state to the next, and each object keeps its own state, so two traffic lights can show different colours.",
        ["Write <code>TrafficLight</code> with a class list <code>ORDER = [\"green\", \"yellow\", \"red\"]</code>; a new light starts at <code>\"red\"</code> with <code>changes = 0</code>",
         "<code>next()</code> moves to the following colour (after red comes green), adds 1 to changes and returns the new colour",
         "Print <code>Start: red</code>, then <code>Sequence: ['green', 'yellow', 'red', 'green']</code> from four calls",
         "Print <code>Now: green</code> and <code>Changes: 4</code>",
         "Print <code>Other light: red</code> for a second light"],
        ["Start: red", "Sequence: ['green', 'yellow', 'red', 'green']", "Now: green", "Changes: 4", "Other light: red"],
        r'''class TrafficLight:
    ORDER = ["green", "yellow", "red"]

    def __init__(self):
        self.color = "red"
        self.changes = 0

    def next(self):
        i = TrafficLight.ORDER.index(self.color)
        self.color = TrafficLight.ORDER[(i + 1) % len(TrafficLight.ORDER)]
        self.changes += 1
        return self.color


light = TrafficLight()
print("Start:", light.color)
print("Sequence:", [light.next() for _ in range(4)])
print("Now:", light.color)
print("Changes:", light.changes)
other = TrafficLight()
print("Other light:", other.color)
''',
        "% len(...) wraps the index back to 0 after the last colour."),
      F("Fix the door",
        "Two mistakes. Fix them.",
        ["A door can only be opened when it's closed: <code>if not self.is_open:</code>.",
         "<code>==</code> compares; use <code>=</code> to set <code>self.is_open = False</code>."],
        r'''class Door:
    def __init__(self):
        self.is_open = False
        self.opened_count = 0

    def open(self):
        if self.is_open:
            self.is_open = True
            self.opened_count += 1

    def close(self):
        self.is_open == False


d = Door()
d.open()
d.close()
d.open()
print("Open:", d.is_open)
print("Times opened:", d.opened_count)
d.close()
print("Open after close:", d.is_open)
''',
        "Open: True\nTimes opened: 2\nOpen after close: False",
        r'''class Door:
    def __init__(self):
        self.is_open = False
        self.opened_count = 0

    def open(self):
        if not self.is_open:
            self.is_open = True
            self.opened_count += 1

    def close(self):
        self.is_open = False


d = Door()
d.open()
d.close()
d.open()
print("Open:", d.is_open)
print("Times opened:", d.opened_count)
d.close()
print("Open after close:", d.is_open)
''',
        "A line like self.is_open == False is a comparison whose result is thrown away."),
      [("What is an object's state?", ["The current values of its instance variables", "Its class name", "Its methods", "Its memory size"], 0, "State changes over time."),
       ("Do two objects of the same class share state?", ["No, each has its own instance variables", "Yes", "Only after copying", "Only if equal"], 0, "Class attributes are the shared part."),
       ("What does <code>(i + 1) % 3</code> give when i is 2?", ["0", "3", "1", "2"], 0, "Wraps around."),
       ("Where should a new object's starting state be set?", ["In __init__", "In a random method", "Outside the class", "In __str__"], 0, "So it's never missing."),
       ("What does <code>self.is_open == False</code> on its own line do?", ["Nothing useful; the comparison is discarded", "Sets is_open to False", "Raises an error", "Prints False"], 0, "Use = to assign."),
       ("What's a state machine?", ["An object that moves between a fixed set of states", "A database", "A loop", "A module"], 0, "Like a traffic light."),
       ("How do you see all of an object's state at once?", ["vars(obj) or obj.__dict__", "dir(class)", "help(obj)", "type(obj)"], 0, "A dict of attributes."),
       ("Why keep a <code>changes</code> counter?", ["To record how often the state changed", "Python needs it", "To speed up next()", "To make it hashable"], 0, "Handy for reports."),
       ("What does <code>[light.next() for _ in range(4)]</code> do?", ["Calls next 4 times and collects the colours", "Makes 4 lights", "Prints 4 lines", "Nothing"], 0, "A comprehension of calls."),
       ("Which guard prevents opening an open door twice?", ["if not self.is_open:", "if self.is_open:", "while True:", "else:"], 0, "Check the state first.")]),

    S("Query and command methods",
      W("Ask and act",
        "Command methods change an object (add, remove); query methods only answer questions (has, count) and never change anything. Keeping the two apart makes classes easier to trust.",
        ["Write <code>Inventory</code> with a <code>stock</code> dict",
         "Commands: <code>add(item, qty)</code> adds to the count; <code>remove(item, qty)</code> returns False if there isn't enough, otherwise subtracts, deletes items that reach 0 and returns True",
         "Queries: <code>has(item)</code>, <code>count(item)</code> (0 if missing) and <code>low_stock(limit=5)</code> returning sorted names below the limit",
         "Add pen 40, ink 3, pen 10, pad 6; print <code>Pens: 50</code>, <code>Remove 4 ink: False</code>, <code>Remove 3 ink: True</code> and <code>Has ink: False</code>",
         "Remove 2 pads and print <code>Low stock: ['pad']</code>"],
        ["Pens: 50", "Remove 4 ink: False", "Remove 3 ink: True", "Has ink: False", "Low stock: ['pad']"],
        r'''class Inventory:
    def __init__(self):
        self.stock = {}

    def add(self, item, qty):
        self.stock[item] = self.stock.get(item, 0) + qty

    def remove(self, item, qty):
        if self.stock.get(item, 0) < qty:
            return False
        self.stock[item] -= qty
        if self.stock[item] == 0:
            del self.stock[item]
        return True

    def has(self, item):
        return item in self.stock

    def count(self, item):
        return self.stock.get(item, 0)

    def low_stock(self, limit=5):
        return sorted(item for item, qty in self.stock.items() if qty < limit)


inv = Inventory()
inv.add("pen", 40)
inv.add("ink", 3)
inv.add("pen", 10)
inv.add("pad", 6)
print("Pens:", inv.count("pen"))
print("Remove 4 ink:", inv.remove("ink", 4))
print("Remove 3 ink:", inv.remove("ink", 3))
print("Has ink:", inv.has("ink"))
inv.remove("pad", 2)
print("Low stock:", inv.low_stock())
''',
        "dict.get(key, 0) avoids a KeyError for items you haven't seen yet."),
      F("Fix the scoreboard",
        "Three mistakes. Fix them.",
        ["Add to a player's score: <code>self.scores.get(player, 0) + points</code>.",
         "The leader has the highest score: <code>max(self.scores, key=self.scores.get)</code>.",
         "A query method returns its answer instead of printing it."],
        r'''class Scoreboard:
    def __init__(self):
        self.scores = {}

    def record(self, player, points):
        self.scores[player] = points

    def leader(self):
        return max(self.scores)

    def total(self, player):
        print(self.scores.get(player, 0))


board = Scoreboard()
board.record("Asha", 10)
board.record("Ravi", 25)
board.record("Asha", 20)
print("Leader:", board.leader())
print("Asha total:", board.total("Asha"))
''',
        "Leader: Asha\nAsha total: 30",
        r'''class Scoreboard:
    def __init__(self):
        self.scores = {}

    def record(self, player, points):
        self.scores[player] = self.scores.get(player, 0) + points

    def leader(self):
        return max(self.scores, key=self.scores.get)

    def total(self, player):
        return self.scores.get(player, 0)


board = Scoreboard()
board.record("Asha", 10)
board.record("Ravi", 25)
board.record("Asha", 20)
print("Leader:", board.leader())
print("Asha total:", board.total("Asha"))
''',
        "max() of a dict compares its keys (names), not its values."),
      [("What does a query method do?", ["Returns information without changing the object", "Changes the object", "Deletes the object", "Prints only"], 0, "e.g. count(item)."),
       ("Which is a command method?", ["remove(item, qty)", "has(item)", "count(item)", "low_stock()"], 0, "It changes stock."),
       ("Why should query methods return instead of print?", ["The caller can use the value", "Printing is slow", "Python forbids print in methods", "Return values are shorter"], 0, "Printing is for the caller to decide."),
       ("What does <code>d.get(\"ink\", 0)</code> return when ink is missing?", ["0", "KeyError", "None", "\"ink\""], 0, "The default."),
       ("What does <code>max(d)</code> return for a dict?", ["The largest key", "The largest value", "The last item", "An error"], 0, "Use key=d.get for values."),
       ("What does <code>del d[\"pad\"]</code> do?", ["Removes the pad entry", "Sets it to 0", "Deletes the dict", "Nothing"], 0, "KeyError if it's missing."),
       ("What should remove() return when there isn't enough stock?", ["False, and change nothing", "True", "A negative count", "None after subtracting"], 0, "Never leave stock negative."),
       ("Which returns names in alphabetical order?", ["sorted(names)", "names.reverse()", "max(names)", "set(names)"], 0, "A new sorted list."),
       ("Why is <code>has(item)</code> clearer than reading <code>inv.stock</code> directly?", ["Callers don't depend on how stock is stored", "It's faster", "It changes the stock", "It's required"], 0, "You can change the storage later."),
       ("What does <code>item in d</code> check for a dict?", ["Whether item is a key", "Whether item is a value", "Both", "Neither"], 0, "Keys only.")]),

    S("Comparing objects with __eq__ and __lt__",
      W("Compare by value",
        "By default == on objects checks identity, like is. Define __eq__ to compare values and __lt__ (less than) so sorted(), min() and max() can order your objects.",
        ["Write <code>Money(rupees, paise=0)</code> that stores the total in <code>self.paise</code>",
         "<code>__eq__</code> and <code>__lt__</code> compare paise; <code>__repr__</code> returns <code>Rs 10.50</code> (two-digit paise)",
         "For <code>a = Money(10, 50)</code>, <code>b = Money(0, 1050)</code>, <code>c = Money(9, 99)</code>: print <code>a == b: True</code>, <code>a is b: False</code> and <code>c &lt; a: True</code>",
         "Print <code>Sorted: [Rs 2.00, Rs 9.99, Rs 10.50]</code> for <code>[a, Money(2), c]</code>",
         "Print <code>Cheapest: Rs 9.99</code> with <code>min</code> and <code>In list: True</code> for <code>Money(9, 99) in [a, c]</code>"],
        ["a == b: True", "a is b: False", "c < a: True", "Sorted: [Rs 2.00, Rs 9.99, Rs 10.50]", "Cheapest: Rs 9.99", "In list: True"],
        r'''class Money:
    def __init__(self, rupees, paise=0):
        self.paise = rupees * 100 + paise

    def __eq__(self, other):
        return self.paise == other.paise

    def __lt__(self, other):
        return self.paise < other.paise

    def __repr__(self):
        return f"Rs {self.paise // 100}.{self.paise % 100:02d}"


a = Money(10, 50)
b = Money(0, 1050)
c = Money(9, 99)
print("a == b:", a == b)
print("a is b:", a is b)
print("c < a:", c < a)
print("Sorted:", sorted([a, Money(2), c]))
print("Cheapest:", min([a, b, c]))
print("In list:", Money(9, 99) in [a, c])
''',
        "in uses __eq__, so it finds an equal object even if it's a different one."),
      F("Fix the version numbers",
        "Three mistakes. Fix them.",
        ["Less-than means smaller: <code>self.parts &lt; other.parts</code>.",
         "<code>join</code> needs strings: <code>\".\".join(str(p) for p in self.parts)</code>.",
         "Compare with <code>==</code>; a single <code>=</code> is assignment."],
        r'''class Version:
    def __init__(self, text):
        self.parts = [int(p) for p in text.split(".")]

    def __eq__(self, other):
        return self.parts == other.parts

    def __lt__(self, other):
        return self.parts > other.parts

    def __repr__(self):
        return ".".join(self.parts)


versions = [Version("1.10.0"), Version("1.2.5"), Version("1.9")]
print(sorted(versions))
print(Version("2.0") = Version("2.0"))
''',
        "[1.2.5, 1.9, 1.10.0]\nTrue",
        r'''class Version:
    def __init__(self, text):
        self.parts = [int(p) for p in text.split(".")]

    def __eq__(self, other):
        return self.parts == other.parts

    def __lt__(self, other):
        return self.parts < other.parts

    def __repr__(self):
        return ".".join(str(p) for p in self.parts)


versions = [Version("1.10.0"), Version("1.2.5"), Version("1.9")]
print(sorted(versions))
print(Version("2.0") == Version("2.0"))
''',
        "Comparing version parts as numbers puts 1.9 before 1.10, which comparing strings gets wrong."),
      [("Without __eq__, what does <code>a == b</code> check for objects?", ["Whether they are the same object", "Whether attributes match", "Whether classes match", "Nothing"], 0, "Same as is."),
       ("Which method does <code>sorted()</code> need to order objects?", ["__lt__", "__eq__", "__str__", "__len__"], 0, "Less than."),
       ("Which method does the <code>in</code> operator use on a list?", ["__eq__", "__lt__", "__contains__ of each item", "__hash__"], 0, "It compares each item."),
       ("What does <code>f\"{5:02d}\"</code> give?", ["05", "5", "5.00", "2"], 0, "Pads to 2 digits."),
       ("Why store money in paise as an int?", ["To avoid float rounding errors", "Floats are banned", "It's shorter", "For sorting only"], 0, "0.1 + 0.2 isn't exactly 0.3."),
       ("What happens to hashing when you define __eq__ only?", ["Objects become unhashable (can't go in sets or dict keys)", "Nothing", "Hashing gets faster", "They hash by value"], 0, "Define __hash__ too if needed."),
       ("How are lists compared, e.g. <code>[1, 9] &lt; [1, 10]</code>?", ["Item by item, so it's True", "By length", "As strings", "It's an error"], 0, "First difference decides."),
       ("Is <code>\"1.9\" &lt; \"1.10\"</code> True for strings?", ["No, it's False", "Yes", "It's an error", "Only in Python 2"], 0, "String comparison is character by character."),
       ("What does <code>min(items)</code> use to compare objects?", ["__lt__", "__eq__", "__min__", "len()"], 0, "Same as sorting."),
       ("Which module can fill in the other comparisons from __eq__ and __lt__?", ["functools.total_ordering", "itertools", "operator.cmp", "copy"], 0, "A class decorator.")]),

    S("Static methods as helpers",
      W("Put helpers in the class",
        "A @staticmethod is a plain function that lives in the class because it belongs with it. It gets no self or cls, so call it as ClassName.helper(...), even from inside other methods.",
        ["Write <code>Password</code> with <code>MIN_LENGTH = 8</code>",
         "<code>@staticmethod is_strong(text)</code>: at least 8 characters, a digit and an uppercase letter",
         "<code>@staticmethod mask(text)</code>: first and last characters with stars between",
         "<code>__init__</code> raises <code>ValueError(\"weak password\")</code> for weak text and stores the masked version",
         "Print <code>Strong 'Code2026Init': True</code>, <code>Strong 'password': False</code>, <code>Masked: C**********t</code> and <code>Error: weak password</code> for <code>\"short1A\"</code>"],
        ["Strong 'Code2026Init': True", "Strong 'password': False", "Masked: C**********t", "Error: weak password"],
        r'''class Password:
    MIN_LENGTH = 8

    def __init__(self, text):
        if not Password.is_strong(text):
            raise ValueError("weak password")
        self.masked = Password.mask(text)

    @staticmethod
    def is_strong(text):
        return (len(text) >= Password.MIN_LENGTH
                and any(c.isdigit() for c in text)
                and any(c.isupper() for c in text))

    @staticmethod
    def mask(text):
        return text[0] + "*" * (len(text) - 2) + text[-1]


print("Strong 'Code2026Init':", Password.is_strong("Code2026Init"))
print("Strong 'password':", Password.is_strong("password"))
print("Masked:", Password("Code2026Init").masked)
try:
    Password("short1A")
except ValueError as e:
    print("Error:", e)
''',
        "Use a static method when the helper doesn't need the object or the class, only its arguments."),
      F("Fix the converter",
        "Two mistakes. Fix them.",
        ["A helper called on an object needs <code>@staticmethod</code>, or Python passes the object as the first argument.",
         "Inside the class, call the helper through the class: <code>Convert.km_to_miles(km)</code>."],
        r'''class Convert:
    @staticmethod
    def km_to_miles(km):
        return km * 0.621371

    def miles_to_km(miles):
        return miles / 0.621371

    @staticmethod
    def describe(km):
        return f"{km} km is {round(km_to_miles(km), 1)} miles"


print(Convert.describe(10))
print(round(Convert().miles_to_km(6.21371)))
print(round(Convert().km_to_miles(5), 2))
''',
        "10 km is 6.2 miles\n10\n3.11",
        r'''class Convert:
    @staticmethod
    def km_to_miles(km):
        return km * 0.621371

    @staticmethod
    def miles_to_km(miles):
        return miles / 0.621371

    @staticmethod
    def describe(km):
        return f"{km} km is {round(Convert.km_to_miles(km), 1)} miles"


print(Convert.describe(10))
print(round(Convert().miles_to_km(6.21371)))
print(round(Convert().km_to_miles(5), 2))
''',
        "takes 1 positional argument but 2 were given means the object was passed in as an extra argument."),
      [("What does a static method receive automatically?", ["Nothing", "self", "cls", "The module"], 0, "Only the arguments you pass."),
       ("How do you call a static method?", ["ClassName.method(args) or obj.method(args)", "method(self)", "Only through self", "You can't"], 0, "Both work."),
       ("When is a static method a good fit?", ["A helper that needs neither the object nor the class", "Anything that changes self", "A constructor", "Every method"], 0, "e.g. validation helpers."),
       ("Inside a static method, how do you reach another static method?", ["ClassName.other()", "self.other()", "other()", "cls.other()"], 0, "There is no self or cls."),
       ("What does <code>any(c.isdigit() for c in text)</code> check?", ["Whether text has at least one digit", "Whether all are digits", "The number of digits", "The first digit"], 0, "Stops at the first True."),
       ("What does <code>\"*\" * 3</code> give?", ["***", "3*", "* 3", "An error"], 0, "String repetition."),
       ("What does <code>text[-1]</code> return?", ["The last character", "The first character", "An error", "All but the last"], 0, "Negative indexes count from the end."),
       ("Which decorator gets the class as cls?", ["@classmethod", "@staticmethod", "@property", "@dataclass"], 0, "Static gets nothing."),
       ("Why keep <code>MIN_LENGTH</code> as a class attribute?", ["One place to change the rule", "It's faster", "Python requires it", "To hide it"], 0, "No magic numbers."),
       ("Can a module-level function do the same job as a static method?", ["Yes; static methods just group it with the class", "No", "Only in Python 2", "Only for classes with __init__"], 0, "It's about organisation.")]),

    S("Copying objects",
      W("Alias, shallow copy, deep copy",
        "b = a makes a second name for the same object. copy.copy makes a new object but shares the things inside it (like lists). copy.deepcopy copies everything inside too.",
        ["Write <code>Team(name, members)</code> and create Alpha with <code>[\"Asha\", \"Ravi\"]</code>",
         "Make <code>alias = a</code>, <code>shallow = copy.copy(a)</code> and <code>deep = copy.deepcopy(a)</code>",
         "Append John to <code>a.members</code> and rename the shallow copy Beta",
         "Print <code>Alias members: ['Asha', 'Ravi', 'John']</code>, <code>Shallow members: ['Asha', 'Ravi', 'John']</code> and <code>Deep members: ['Asha', 'Ravi']</code>",
         "Print <code>Names: Alpha Beta</code>, <code>Same list (shallow): True</code> and <code>Same list (deep): False</code>"],
        ["Alias members: ['Asha', 'Ravi', 'John']", "Shallow members: ['Asha', 'Ravi', 'John']", "Deep members: ['Asha', 'Ravi']", "Names: Alpha Beta",
         "Same list (shallow): True", "Same list (deep): False"],
        r'''import copy


class Team:
    def __init__(self, name, members):
        self.name = name
        self.members = members


a = Team("Alpha", ["Asha", "Ravi"])
alias = a
shallow = copy.copy(a)
deep = copy.deepcopy(a)
a.members.append("John")
shallow.name = "Beta"
print("Alias members:", alias.members)
print("Shallow members:", shallow.members)
print("Deep members:", deep.members)
print("Names:", a.name, shallow.name)
print("Same list (shallow):", shallow.members is a.members)
print("Same list (deep):", deep.members is a.members)
''',
        "Renaming the shallow copy didn't touch a: new attribute values are fine, it's the shared list that bites."),
      F("Fix the game snapshot",
        "Two mistakes. Fix them.",
        ["The game must start as its own copy of the board: <code>copy.deepcopy(start)</code>.",
         "A snapshot of nested lists needs <code>copy.deepcopy</code> too."],
        r'''import copy


class Board:
    def __init__(self):
        self.grid = [[0, 0], [0, 0]]


start = Board()
game = start
game.grid[0][0] = 1
snapshot = copy.copy(game)
game.grid[1][1] = 2
print("Start:", start.grid)
print("Game:", game.grid)
print("Snapshot:", snapshot.grid)
''',
        "Start: [[0, 0], [0, 0]]\nGame: [[1, 0], [0, 2]]\nSnapshot: [[1, 0], [0, 0]]",
        r'''import copy


class Board:
    def __init__(self):
        self.grid = [[0, 0], [0, 0]]


start = Board()
game = copy.deepcopy(start)
game.grid[0][0] = 1
snapshot = copy.deepcopy(game)
game.grid[1][1] = 2
print("Start:", start.grid)
print("Game:", game.grid)
print("Snapshot:", snapshot.grid)
''',
        "If a change shows up in a copy, check whether the copy shares an inner list."),
      [("What does <code>b = a</code> do for an object?", ["Makes b another name for the same object", "Copies the object", "Deep-copies it", "Creates an empty object"], 0, "An alias."),
       ("What does <code>copy.copy(obj)</code> share with the original?", ["The objects inside it, like lists", "Nothing", "Everything including its name", "Only methods"], 0, "Shallow."),
       ("What does <code>copy.deepcopy(obj)</code> do?", ["Copies the object and everything inside it", "Makes an alias", "Copies only numbers", "Deletes the original"], 0, "Fully independent."),
       ("After a shallow copy, does appending to the original's list change the copy's list?", ["Yes, it's the same list", "No", "Only once", "Only for strings"], 0, "That's the trap."),
       ("Which check proves two names refer to the same list?", ["a.members is b.members", "a.members == b.members", "len(a) == len(b)", "type(a) is type(b)"], 0, "Identity."),
       ("Is a deep copy slower than a shallow one?", ["Usually, it copies more", "No, faster", "Same speed always", "It can't be measured"], 0, "Use it when you need independence."),
       ("Does setting <code>shallow.name = \"Beta\"</code> change the original's name?", ["No, it rebinds the copy's attribute", "Yes", "Only if it's a list", "It raises an error"], 0, "Rebinding is safe."),
       ("Which also makes a shallow copy of a list?", ["items[:] or list(items)", "items", "items.copy is a deep copy", "id(items)"], 0, "items.copy() too."),
       ("Why snapshot a game board?", ["To keep an earlier state that later moves can't change", "To speed it up", "To print it", "Python requires it"], 0, "Undo, history, saves."),
       ("Which module provides copy and deepcopy?", ["copy", "os", "sys", "shutil"], 0, "import copy.")]),
]
