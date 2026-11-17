from .helpers import S, T, W, F

DAY = 42  # Constructors (__init__) and self

TOPIC = T(
    "Constructors and self",
    "__init__, self, default and optional arguments, validation, methods calling methods, returning self, alternative constructors",
    W("Open a bank account",
      "__init__ runs automatically when an object is created. Use it to check the arguments and give every attribute a starting value, so the object is never half-built.",
      ["Write <code>BankAccount(owner, balance=0)</code>; raise <code>ValueError(\"balance can't be negative\")</code> for a negative balance",
       "Give every account an empty <code>history</code> list in <code>__init__</code>",
       "<code>deposit(amount)</code> adds money and records <code>+amount</code>; <code>withdraw(amount)</code> returns <code>False</code> and records <code>refused amount</code> when the balance is too low, otherwise takes the money, records <code>-amount</code> and returns <code>True</code>",
       "For Asha with 500: deposit 250, then print <code>Withdraw 1000: False</code> and <code>Withdraw 300: True</code>",
       "Print <code>Asha: 450</code> and <code>History: ['+250', 'refused 1000', '-300']</code>",
       "Print <code>New account: 0</code> for <code>BankAccount(\"Ravi\")</code>, then try John with -50 and print <code>Error: balance can't be negative</code>"],
      ["Withdraw 1000: False", "Withdraw 300: True", "Asha: 450", "History: ['+250', 'refused 1000', '-300']", "New account: 0",
       "Error: balance can't be negative"],
      r'''class BankAccount:
    def __init__(self, owner, balance=0):
        if balance < 0:
            raise ValueError("balance can't be negative")
        self.owner = owner
        self.balance = balance
        self.history = []

    def deposit(self, amount):
        self.balance += amount
        self.history.append(f"+{amount}")

    def withdraw(self, amount):
        if amount > self.balance:
            self.history.append(f"refused {amount}")
            return False
        self.balance -= amount
        self.history.append(f"-{amount}")
        return True


acc = BankAccount("Asha", 500)
acc.deposit(250)
print("Withdraw 1000:", acc.withdraw(1000))
print("Withdraw 300:", acc.withdraw(300))
print(f"{acc.owner}: {acc.balance}")
print("History:", acc.history)
print("New account:", BankAccount("Ravi").balance)
try:
    BankAccount("John", -50)
except ValueError as e:
    print("Error:", e)
''',
      "Raising an error in __init__ stops a bad object from ever existing."),
    F("Fix the rectangle",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Store the height from the <code>height</code> parameter.",
       "Call the method with brackets: <code>r.area()</code>.",
       "Change the object's attribute: <code>self.width = self.width * factor</code>."],
      r'''class Rectangle:
    def __init__(self, width, height):
        self.width = width
        self.height = width

    def area(self):
        return self.width * self.height

    def scale(self, factor):
        width = self.width * factor
        self.height = self.height * factor


r = Rectangle(3, 4)
print("Area:", r.area)
r.scale(2)
print("Scaled area:", r.area())
''',
      "Area: 12\nScaled area: 48",
      r'''class Rectangle:
    def __init__(self, width, height):
        self.width = width
        self.height = height

    def area(self):
        return self.width * self.height

    def scale(self, factor):
        self.width = self.width * factor
        self.height = self.height * factor


r = Rectangle(3, 4)
print("Area:", r.area())
r.scale(2)
print("Scaled area:", r.area())
''',
      "A plain name like width inside a method is a local variable; it vanishes when the method returns.",
      mistakes=3),
)

QUIZ = [
    ("When does <code>__init__</code> run?", ["Automatically when an object is created", "When the program ends", "Only when called by name", "When the class is defined"], 0,
     "Student(\"Riya\", 20) calls __init__."),
    ("What does <code>__init__</code> usually do?", ["Gives the new object its starting attributes", "Deletes the object", "Prints the class", "Returns a new class"], 0,
     "It initialises the object."),
    ("What should <code>__init__</code> return?", ["Nothing (None)", "self", "The class", "True"], 0,
     "Returning a value raises TypeError."),
    ("Why use <code>None</code> instead of <code>[]</code> as a default argument?", ["A [] default is shared by every call", "None is faster", "[] isn't allowed", "It makes the list sorted"], 0,
     "Create the list inside __init__."),
    ("What is an alternative constructor?", ["A @classmethod that builds an object another way, like from_csv", "A second __init__", "A function outside the class", "A static variable"], 0,
     "It returns cls(...)."),
]

SUBS = [
    S("__init__ basics",
      W("Set up new objects",
        "__init__ is the constructor: Python calls it right after creating the object and passes your arguments to it. self is the new object, so self.title = title saves the value on it.",
        ["Write <code>class Movie</code> whose <code>__init__(self, title, year, rating)</code> stores all three and prints <code>Created: title</code>",
         "Add <code>summary()</code> returning <code>Title (year) - rating/10</code>",
         "Create Inception 2010 9 and Lagaan 2001 8",
         "Print both summaries: <code>Inception (2010) - 9/10</code> and <code>Lagaan (2001) - 8/10</code>",
         "Print <code>Newer: Inception</code> using <code>max(..., key=lambda m: m.year)</code>"],
        ["Created: Inception", "Created: Lagaan", "Inception (2010) - 9/10", "Lagaan (2001) - 8/10", "Newer: Inception"],
        r'''class Movie:
    def __init__(self, title, year, rating):
        self.title = title
        self.year = year
        self.rating = rating
        print("Created:", title)

    def summary(self):
        return f"{self.title} ({self.year}) - {self.rating}/10"


m1 = Movie("Inception", 2010, 9)
m2 = Movie("Lagaan", 2001, 8)
print(m1.summary())
print(m2.summary())
print("Newer:", max([m1, m2], key=lambda m: m.year).title)
''',
        "The Created lines print first because __init__ runs the moment each object is made."),
      F("Fix the constructor",
        "Three mistakes. Fix them.",
        ["The constructor is spelled <code>__init__</code> (init, not int).",
         "Pass every argument: Pune has <code>7_000_000</code> people.",
         "Call the method: <code>pune.describe()</code>."],
        r'''class City:
    def __int__(self, name, population):
        self.name = name
        self.population = population

    def describe(self):
        return f"{self.name}: {self.population} people"


hyd = City("Hyderabad", 10_000_000)
pune = City("Pune")
print(hyd.describe())
print(pune.describe)
''',
        "Hyderabad: 10000000 people\nPune: 7000000 people",
        r'''class City:
    def __init__(self, name, population):
        self.name = name
        self.population = population

    def describe(self):
        return f"{self.name}: {self.population} people"


hyd = City("Hyderabad", 10_000_000)
pune = City("Pune", 7_000_000)
print(hyd.describe())
print(pune.describe())
''',
        "TypeError: City() takes no arguments usually means __init__ is misspelled."),
      [("What is <code>__init__</code>?", ["The method that sets up a new object", "A way to delete objects", "A module", "A loop"], 0, "The constructor."),
       ("How many underscores surround <code>init</code>?", ["Two on each side", "One on each side", "None", "Two before only"], 0, "Double underscore, or dunder."),
       ("In <code>Movie(\"Inception\", 2010, 9)</code>, what does <code>self</code> get?", ["The new Movie object", "\"Inception\"", "2010", "The Movie class"], 0, "Python passes it for you."),
       ("What happens if you pass too few arguments?", ["TypeError: missing required argument", "They become None", "They become 0", "Nothing"], 0, "Python names the missing one."),
       ("Can <code>__init__</code> call other methods?", ["Yes, through self", "No", "Only static ones", "Only print"], 0, "e.g. self.reset()."),
       ("What does <code>self.title = title</code> do?", ["Saves the argument on the object", "Compares two values", "Prints the title", "Deletes title"], 0, "Left is the attribute, right is the parameter."),
       ("Must attribute names match parameter names?", ["No, but matching names is clearer", "Yes, always", "Only for strings", "Only in __init__"], 0, "self.t = title also works."),
       ("What does <code>10_000_000</code> mean in Python?", ["Ten million; underscores are ignored", "A string", "An error", "10"], 0, "Easier to read."),
       ("How many times does <code>__init__</code> run for 3 objects?", ["3", "1", "0", "Once per method"], 0, "Once per object."),
       ("What does a class without <code>__init__</code> accept?", ["No arguments", "Any arguments", "One argument", "Only keywords"], 0, "object.__init__ takes none.")]),

    S("Default and optional arguments",
      W("Make arguments optional",
        "Constructor parameters can have defaults, so callers only pass what's different. Defaults come after the required parameters. Never use a list as a default; use None and make the list inside.",
        ["Write <code>Order(item, price, qty=1, express=False, notes=None)</code>; set <code>self.notes</code> to a new list when notes is None",
         "<code>total()</code> is price × qty, plus 50 for express delivery",
         "Create Pen 20, Bag 650 with <code>qty=2, express=True</code>, and Book 150 with <code>express=True</code>",
         "Print <code>Pen total: 20</code>, <code>Bag total: 1350</code> and <code>Book total: 200</code>",
         "Append <code>\"gift wrap\"</code> to the Pen's notes and print <code>Pen notes: ['gift wrap']</code> and <code>Book notes: []</code>"],
        ["Pen total: 20", "Bag total: 1350", "Book total: 200", "Pen notes: ['gift wrap']", "Book notes: []"],
        r'''class Order:
    def __init__(self, item, price, qty=1, express=False, notes=None):
        self.item = item
        self.price = price
        self.qty = qty
        self.express = express
        self.notes = notes if notes is not None else []

    def total(self):
        return self.price * self.qty + (50 if self.express else 0)


a = Order("Pen", 20)
b = Order("Bag", 650, qty=2, express=True)
c = Order("Book", 150, express=True)
print("Pen total:", a.total())
print("Bag total:", b.total())
print("Book total:", c.total())
a.notes.append("gift wrap")
print("Pen notes:", a.notes)
print("Book notes:", c.notes)
''',
        "Keyword arguments like express=True make calls readable and let you skip the defaults in between."),
      F("Fix the playlist",
        "Three mistakes. Fix them.",
        ["Required parameters come before ones with defaults: <code>(self, owner, name=\"My mix\", songs=None)</code>.",
         "A list default is shared by every object: default to None and make a new list.",
         "The keyword is <code>name</code>, not <code>nam</code>."],
        r'''class Playlist:
    def __init__(self, name="My mix", owner, songs=[]):
        self.name = name
        self.owner = owner
        self.songs = songs

    def add(self, song):
        self.songs.append(song)


p1 = Playlist(owner="Asha")
p2 = Playlist(owner="Ravi", nam="Road trip")
p1.add("Song A")
print(p1.name, p1.songs)
print(p2.name, p2.songs)
''',
        "My mix ['Song A']\nRoad trip []",
        r'''class Playlist:
    def __init__(self, owner, name="My mix", songs=None):
        self.name = name
        self.owner = owner
        self.songs = songs if songs is not None else []

    def add(self, song):
        self.songs.append(song)


p1 = Playlist(owner="Asha")
p2 = Playlist(owner="Ravi", name="Road trip")
p1.add("Song A")
print(p1.name, p1.songs)
print(p2.name, p2.songs)
''',
        "SyntaxError: parameter without a default follows parameter with a default means the order is wrong."),
      [("Where do parameters with defaults go?", ["After the required ones", "Before the required ones", "Anywhere", "Only at the start"], 0, "def f(a, b=1)."),
       ("Why is <code>def __init__(self, items=[])</code> a bug?", ["Every object shares the same list", "Lists aren't allowed", "It's slow", "It makes a tuple"], 0, "The default is made once."),
       ("What's the safe pattern for a list default?", ["items=None, then self.items = items if items is not None else []", "items=[] with a copy later", "items=list", "No default"], 0, "A fresh list per object."),
       ("What does <code>Order(\"Pen\", 20, express=True)</code> leave qty as?", ["Its default, 1", "True", "None", "An error"], 0, "Skipped arguments use defaults."),
       ("What's a keyword argument?", ["An argument passed by name, like qty=2", "A reserved word", "A positional argument", "A global"], 0, "Order doesn't matter for them."),
       ("Can a positional argument come after a keyword argument in a call?", ["No, it's a SyntaxError", "Yes", "Only for numbers", "Only in __init__"], 0, "Positional first."),
       ("What does <code>a if cond else b</code> return when cond is False?", ["b", "a", "None", "cond"], 0, "A conditional expression."),
       ("What happens with an unknown keyword like <code>nam=</code>?", ["TypeError: unexpected keyword argument", "It's ignored", "It's stored", "It becomes name"], 0, "Python checks names."),
       ("Which default is safe to share?", ["An immutable value like 0, \"\" or None", "A list", "A dict", "A set"], 0, "Immutable values can't be changed in place."),
       ("How do you see a function's defaults?", ["func.__defaults__", "func.defaults()", "help only", "You can't"], 0, "A tuple of default values.")]),

    S("Validating in the constructor",
      W("Reject bad data early",
        "A constructor can check its arguments and raise ValueError when they make no sense. Code that creates objects then uses try/except to skip bad rows instead of crashing.",
        ["Write <code>Student(name, age, marks)</code>: strip the name and raise <code>ValueError(\"name is required\")</code> if it's empty",
         "Raise <code>ValueError(f\"bad age {age}\")</code> unless 5 ≤ age ≤ 100 and <code>ValueError(f\"bad marks {marks}\")</code> unless 0 ≤ marks ≤ 100",
         "Store the name in title case: <code>name.title()</code>",
         "Build students from <code>[(\"asha rao\", 20, 91), (\"\", 22, 70), (\"ravi\", 3, 80), (\"john\", 21, 105), (\"meena\", 19, 66)]</code>, printing <code>Skipped: reason</code> for bad rows",
         "Print <code>Valid: ['Asha Rao', 'Meena']</code>"],
        ["Skipped: name is required", "Skipped: bad age 3", "Skipped: bad marks 105", "Valid: ['Asha Rao', 'Meena']"],
        r'''class Student:
    def __init__(self, name, age, marks):
        name = name.strip()
        if not name:
            raise ValueError("name is required")
        if not 5 <= age <= 100:
            raise ValueError(f"bad age {age}")
        if not 0 <= marks <= 100:
            raise ValueError(f"bad marks {marks}")
        self.name = name.title()
        self.age = age
        self.marks = marks


rows = [("asha rao", 20, 91), ("", 22, 70), ("ravi", 3, 80), ("john", 21, 105), ("meena", 19, 66)]
students = []
for row in rows:
    try:
        students.append(Student(*row))
    except ValueError as e:
        print("Skipped:", e)
print("Valid:", [s.name for s in students])
''',
        "Student(*row) unpacks the tuple into the three arguments."),
      F("Fix the temperature check",
        "Three mistakes. Fix them.",
        ["Creating an error does nothing on its own: <code>raise ValueError(...)</code>.",
         "Fahrenheit is <code>celsius * 9 / 5 + 32</code>.",
         "The constructor raises ValueError, so catch <code>ValueError</code>."],
        r'''class Temperature:
    def __init__(self, celsius):
        if celsius < -273.15:
            ValueError("below absolute zero")
        self.celsius = celsius

    def fahrenheit(self):
        return self.celsius * 9 / 5 - 32


for value in [25, -300, 100]:
    try:
        t = Temperature(value)
        print(value, "->", t.fahrenheit())
    except TypeError as e:
        print(value, "-> error:", e)
''',
        "25 -> 77.0\n-300 -> error: below absolute zero\n100 -> 212.0",
        r'''class Temperature:
    def __init__(self, celsius):
        if celsius < -273.15:
            raise ValueError("below absolute zero")
        self.celsius = celsius

    def fahrenheit(self):
        return self.celsius * 9 / 5 + 32


for value in [25, -300, 100]:
    try:
        t = Temperature(value)
        print(value, "->", t.fahrenheit())
    except ValueError as e:
        print(value, "-> error:", e)
''',
        "If a bad value slips through, check that the error is raised, not just created."),
      [("Which error fits a value that makes no sense, like age -5?", ["ValueError", "TypeError", "KeyError", "IndexError"], 0, "Right type, wrong value."),
       ("What happens to the object when <code>__init__</code> raises?", ["It's never handed back to the caller", "It's created half-empty", "It's set to None", "Python retries"], 0, "The assignment never happens."),
       ("What does <code>ValueError(\"bad\")</code> alone do?", ["Creates an error object but doesn't raise it", "Stops the program", "Prints bad", "Returns False"], 0, "You need raise."),
       ("What does <code>5 &lt;= age &lt;= 100</code> check?", ["age is between 5 and 100", "age is 5 or 100", "age is over 100", "Nothing"], 0, "Chained comparison."),
       ("What does <code>\"asha rao\".title()</code> return?", ["Asha Rao", "ASHA RAO", "asha rao", "Asha rao"], 0, "Capitalises each word."),
       ("Why validate in the constructor?", ["Bad objects can never exist", "It's faster", "Python requires it", "It saves memory"], 0, "Every other method can trust the data."),
       ("What does <code>Student(*row)</code> do with a 3-tuple?", ["Passes its items as three arguments", "Passes the tuple as one argument", "Copies the tuple", "Raises an error"], 0, "Unpacking."),
       ("What's printed for <code>str(ValueError(\"bad age 3\"))</code>?", ["bad age 3", "ValueError", "ValueError: bad age 3", "None"], 0, "The message."),
       ("Which keeps the loop going after a bad row?", ["try/except around the creation", "break", "return", "raise"], 0, "Handle the error and continue."),
       ("What does <code>\"  \".strip()</code> give?", ["An empty string", "Two spaces", "None", "An error"], 0, "So not name catches blank names.")]),

    S("self and method calls",
      W("Methods that use other methods",
        "Inside a class, methods call each other through self, e.g. self.subtotal(). A method that returns self lets you chain calls: cart.add(...).add(...).",
        ["Write <code>class Cart</code> with an empty <code>items</code> list",
         "<code>add(name, price, qty=1)</code> appends a tuple and returns <code>self</code>",
         "<code>subtotal()</code> sums price × qty; <code>discount()</code> is <code>subtotal // 10</code> when the subtotal is at least 1000, else 0; <code>total()</code> uses both",
         "Chain <code>Cart().add(\"Bag\", 650).add(\"Pen\", 20, 5).add(\"Book\", 150, 2)</code> and print <code>Items: 3</code>, <code>Subtotal: 1050</code>, <code>Discount: 105</code>, <code>Total: 945</code>",
         "Print <code>Small total: 20</code> for a cart with one Pen"],
        ["Items: 3", "Subtotal: 1050", "Discount: 105", "Total: 945", "Small total: 20"],
        r'''class Cart:
    def __init__(self):
        self.items = []

    def add(self, name, price, qty=1):
        self.items.append((name, price, qty))
        return self

    def subtotal(self):
        return sum(price * qty for _, price, qty in self.items)

    def discount(self):
        return self.subtotal() // 10 if self.subtotal() >= 1000 else 0

    def total(self):
        return self.subtotal() - self.discount()


cart = Cart().add("Bag", 650).add("Pen", 20, 5).add("Book", 150, 2)
print("Items:", len(cart.items))
print("Subtotal:", cart.subtotal())
print("Discount:", cart.discount())
print("Total:", cart.total())
small = Cart().add("Pen", 20)
print("Small total:", small.total())
''',
        "Methods that call other methods keep each rule in one place: change discount() and total() follows."),
      F("Fix the chained counter",
        "Three mistakes. Fix them.",
        ["<code>up</code> must return self so calls can chain.",
         "<code>double</code> must store its result: <code>self.value = self.value * 2</code>.",
         "<code>report</code> reads the attribute through self: <code>self.value</code>."],
        r'''class Counter:
    def __init__(self):
        self.value = 0

    def up(self, step=1):
        self.value += step

    def double(self):
        self.value * 2
        return self

    def report(self):
        return f"Value: {value}"


c = Counter()
c.up(3).double()
print(c.report())
print(Counter().up().up(4).report())
''',
        "Value: 6\nValue: 5",
        r'''class Counter:
    def __init__(self):
        self.value = 0

    def up(self, step=1):
        self.value += step
        return self

    def double(self):
        self.value = self.value * 2
        return self

    def report(self):
        return f"Value: {self.value}"


c = Counter()
c.up(3).double()
print(c.report())
print(Counter().up().up(4).report())
''',
        "AttributeError: 'NoneType' object has no attribute means a method in the chain returned None."),
      [("How does one method call another in the same class?", ["self.other()", "other()", "Class.other", "call other"], 0, "Through self."),
       ("What does a method return if it has no return?", ["None", "self", "0", "The class"], 0, "Chaining then fails."),
       ("What lets you write <code>cart.add(a).add(b)</code>?", ["add returns self", "add returns None", "add is static", "add prints"], 0, "Method chaining."),
       ("What does <code>self.value * 2</code> alone do?", ["Calculates a value and throws it away", "Doubles the attribute", "Raises an error", "Prints it"], 0, "Assign it back."),
       ("Inside a method, what is <code>value</code> without self?", ["A local or global name, not the attribute", "The attribute", "None", "self"], 0, "NameError if it doesn't exist."),
       ("Why put a rule in its own method like <code>discount()</code>?", ["One place to change it, reused everywhere", "It runs faster", "Python requires it", "It hides the data"], 0, "Don't repeat yourself."),
       ("What does <code>for _, price, qty in items</code> do with the name?", ["Ignores it; _ means unused", "Prints it", "Raises an error", "Stores it in _ for later use"], 0, "A convention."),
       ("Which is an instance method call?", ["cart.total()", "Cart.total", "total(Cart)", "self total"], 0, "Python passes cart as self."),
       ("Is <code>cart.total()</code> the same as <code>Cart.total(cart)</code>?", ["Yes", "No", "Only in Python 2", "Only for static methods"], 0, "That's what self is."),
       ("What does <code>len(cart.items)</code> count?", ["The tuples in the items list", "The total price", "The methods", "The carts"], 0, "One tuple per add.")]),

    S("Alternative constructors with classmethod",
      W("Build objects from other data",
        "A @classmethod receives the class as cls instead of an object. It's the standard way to add extra constructors, like from_csv or from_dict, that turn other data into the normal __init__ arguments.",
        ["Write <code>Employee(name, dept, salary)</code> with <code>__repr__</code> returning <code>Employee('Asha', 'IT', 90000)</code>",
         "Add <code>@classmethod from_csv(cls, line)</code> for text like <code>\"Asha, IT, 90000\"</code> (strip the parts, make salary an int)",
         "Add <code>@classmethod from_dict(cls, data)</code>",
         "Print <code>Employee('Asha', 'IT', 90000)</code> from CSV and <code>Employee('Ravi', 'HR', 50000)</code> from a dict",
         "Add John,IT,75000 and Meena,Sales,60000 from CSV, then print <code>IT payroll: 165000</code> and <code>Built with cls: Employee</code>"],
        ["Employee('Asha', 'IT', 90000)", "Employee('Ravi', 'HR', 50000)", "IT payroll: 165000", "Built with cls: Employee"],
        r'''class Employee:
    def __init__(self, name, dept, salary):
        self.name = name
        self.dept = dept
        self.salary = salary

    @classmethod
    def from_csv(cls, line):
        name, dept, salary = line.split(",")
        return cls(name.strip(), dept.strip(), int(salary))

    @classmethod
    def from_dict(cls, data):
        return cls(data["name"], data["dept"], data["salary"])

    def __repr__(self):
        return f"Employee({self.name!r}, {self.dept!r}, {self.salary})"


a = Employee.from_csv("Asha, IT, 90000")
b = Employee.from_dict({"name": "Ravi", "dept": "HR", "salary": 50000})
team = [a, b] + [Employee.from_csv(row) for row in ["John,IT,75000", "Meena,Sales,60000"]]
print(a)
print(b)
print("IT payroll:", sum(e.salary for e in team if e.dept == "IT"))
print("Built with cls:", type(team[-1]).__name__)
''',
        "Return cls(...), not Employee(...), so subclasses get objects of their own type."),
      F("Fix the alternative constructor",
        "Three mistakes. Fix them.",
        ["The text uses <code>-</code> between the parts, so split on <code>\"-\"</code>.",
         "The year arrives as text: convert it with <code>int(year)</code>.",
         "Mark the method with <code>@classmethod</code> so it receives the class as <code>cls</code>."],
        r'''class Person:
    def __init__(self, name, born):
        self.name = name
        self.born = born

    def from_birth_string(cls, text):
        name, year = text.split(",")
        return cls(name, year)

    def age_in(self, year):
        return year - self.born


p = Person.from_birth_string("Asha-2001")
print(p.name, p.age_in(2026))
''',
        "Asha 25",
        r'''class Person:
    def __init__(self, name, born):
        self.name = name
        self.born = born

    @classmethod
    def from_birth_string(cls, text):
        name, year = text.split("-")
        return cls(name, int(year))

    def age_in(self, year):
        return year - self.born


p = Person.from_birth_string("Asha-2001")
print(p.name, p.age_in(2026))
''',
        "Without @classmethod, the text lands in cls and Python complains that text is missing."),
      [("What does <code>@classmethod</code> pass as the first argument?", ["The class (cls)", "The object (self)", "Nothing", "The module"], 0, "Called on the class."),
       ("What is <code>from_csv</code> an example of?", ["An alternative constructor", "A destructor", "A property", "A static variable"], 0, "Another way to build objects."),
       ("Why return <code>cls(...)</code> instead of <code>Employee(...)</code>?", ["Subclasses then get their own type", "It's shorter", "It's required", "It's faster"], 0, "cls is whatever class was used."),
       ("How do you call a classmethod?", ["Employee.from_csv(\"...\")", "Employee().from_csv", "from_csv(Employee)", "Employee->from_csv"], 0, "On the class."),
       ("What does <code>\"a,b,c\".split(\",\")</code> return?", ["['a', 'b', 'c']", "('a', 'b', 'c')", "\"abc\"", "3"], 0, "A list of parts."),
       ("What does <code>name, dept, salary = parts</code> need?", ["parts has exactly 3 items", "parts is a dict", "parts is sorted", "Nothing"], 0, "Otherwise ValueError."),
       ("Which decorator makes a method that gets neither self nor cls?", ["@staticmethod", "@classmethod", "@property", "@abstractmethod"], 0, "A plain function in the class."),
       ("What is <code>dict.fromkeys</code>?", ["A built-in alternative constructor", "A loop", "A JSON parser", "A deletion method"], 0, "Python uses the same pattern."),
       ("What does <code>int(\" 90000\")</code> return?", ["90000", "An error", "\" 90000\"", "0"], 0, "int() ignores surrounding spaces."),
       ("Can a classmethod read class attributes?", ["Yes, through cls", "No", "Only with self", "Only static ones"], 0, "e.g. cls.count.")]),
]
