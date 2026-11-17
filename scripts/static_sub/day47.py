from .helpers import S, T, W, F

DAY = 47  # Abstraction

TOPIC = T(
    "Abstraction",
    "hiding details, abc.ABC, @abstractmethod, concrete methods in abstract classes, abstract properties, interfaces",
    W("Export a report two ways",
      "Abstraction shows only what callers need. The abstract Exporter says every exporter has export(rows); each subclass hides how it does it. Python refuses to create an object of a class that still has abstract methods.",
      ["Write <code>Exporter(ABC)</code> with an abstract <code>export(rows)</code> and a normal <code>run(rows)</code> returning <code>CsvExporter made 3 lines</code>",
       "<code>CsvExporter</code> exports a header line from the first row's keys, then one comma-separated line per row",
       "<code>TableExporter</code> exports one line per row as <code>f\"{name:&lt;6}|{marks:&gt;4}\"</code>",
       "For Riya 91 and Rahul 78, print both exports: <code>name,marks</code>, <code>Riya,91</code>, <code>Rahul,78</code>, <code>Riya  |  91</code> and <code>Rahul |  78</code>",
       "Print <code>run()</code> for both exporters: <code>CsvExporter made 3 lines</code> and <code>TableExporter made 2 lines</code>",
       "Print <code>Exporter is abstract</code> when <code>Exporter()</code> raises TypeError"],
      ["name,marks", "Riya,91", "Rahul,78", "Riya  |  91", "Rahul |  78", "CsvExporter made 3 lines", "TableExporter made 2 lines", "Exporter is abstract"],
      r'''from abc import ABC, abstractmethod


class Exporter(ABC):
    @abstractmethod
    def export(self, rows):
        pass

    def run(self, rows):
        text = self.export(rows)
        return f"{type(self).__name__} made {len(text.splitlines())} lines"


class CsvExporter(Exporter):
    def export(self, rows):
        keys = list(rows[0])
        lines = [",".join(keys)] + [",".join(str(row[k]) for k in keys) for row in rows]
        return "\n".join(lines)


class TableExporter(Exporter):
    def export(self, rows):
        return "\n".join(f"{row['name']:<6}|{row['marks']:>4}" for row in rows)


rows = [{"name": "Riya", "marks": 91}, {"name": "Rahul", "marks": 78}]
print(CsvExporter().export(rows))
print(TableExporter().export(rows))
for exporter in [CsvExporter(), TableExporter()]:
    print(exporter.run(rows))
try:
    Exporter()
except TypeError:
    print("Exporter is abstract")
''',
      "run() is written once in the abstract class and works with every exporter, even ones written later."),
    F("Fix the abstract shapes",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Circle must implement the abstract method by its exact name: <code>area</code>.",
       "Call the method: <code>shape.describe()</code>.",
       "Creating an abstract class raises <code>TypeError</code>."],
      r'''from abc import ABC, abstractmethod


class Shape(ABC):
    @abstractmethod
    def area(self):
        pass

    def describe(self):
        return f"{type(self).__name__} with area {self.area()}"


class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side ** 2


class Circle(Shape):
    def __init__(self, r):
        self.r = r

    def get_area(self):
        return round(3.14 * self.r * self.r, 2)


for shape in [Square(3), Circle(1)]:
    print(shape.describe)
try:
    Shape()
except ValueError:
    print("Can't create a Shape")
''',
      "Square with area 9\nCircle with area 3.14\nCan't create a Shape",
      r'''from abc import ABC, abstractmethod


class Shape(ABC):
    @abstractmethod
    def area(self):
        pass

    def describe(self):
        return f"{type(self).__name__} with area {self.area()}"


class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side ** 2


class Circle(Shape):
    def __init__(self, r):
        self.r = r

    def area(self):
        return round(3.14 * self.r * self.r, 2)


for shape in [Square(3), Circle(1)]:
    print(shape.describe())
try:
    Shape()
except TypeError:
    print("Can't create a Shape")
''',
      "Can't instantiate abstract class Circle without an implementation for abstract method 'area' names exactly what's missing.",
      mistakes=3),
)

QUIZ = [
    ("What is abstraction?", ["Showing what an object does while hiding how it does it", "Copying a class", "Making attributes public", "Deleting methods"], 0,
     "Callers use the interface."),
    ("Which module provides ABC and abstractmethod?", ["abc", "abstract", "typing", "oop"], 0,
     "from abc import ABC, abstractmethod"),
    ("What happens when you create an object of a class with an unimplemented abstract method?", ["TypeError", "It works", "ValueError", "It returns None"], 0,
     "Can't instantiate abstract class."),
    ("Can an abstract class have normal (concrete) methods?", ["Yes, and subclasses inherit them", "No", "Only static ones", "Only __init__"], 0,
     "e.g. run() or describe()."),
    ("What must a subclass do to be creatable?", ["Implement every abstract method", "Call super() twice", "Have no methods", "Be named Concrete"], 0,
     "Otherwise it's still abstract."),
]

SUBS = [
    S("Abstract base classes",
      W("Write an abstract class",
        "An abstract base class (ABC) describes what its subclasses must do. Inherit from ABC and mark the required methods with @abstractmethod; then the base class can't be created, only complete subclasses can.",
        ["Write <code>Animal(ABC)</code> with <code>__init__(name)</code>, an abstract <code>sound()</code> and a normal <code>speak()</code> returning <code>Bruno says Woof</code>",
         "Write <code>Dog</code> (Woof) and <code>Cow</code> (Moo) that implement <code>sound()</code>",
         "Print <code>Can't create an abstract Animal</code> when <code>Animal(\"Generic\")</code> raises TypeError",
         "Print <code>speak()</code> for Dog Bruno and Cow Gauri",
         "Print <code>Dog is an Animal: True</code> and <code>Abstract methods: ['sound']</code> from <code>Animal.__abstractmethods__</code>"],
        ["Can't create an abstract Animal", "Bruno says Woof", "Gauri says Moo", "Dog is an Animal: True", "Abstract methods: ['sound']"],
        r'''from abc import ABC, abstractmethod


class Animal(ABC):
    def __init__(self, name):
        self.name = name

    @abstractmethod
    def sound(self):
        pass

    def speak(self):
        return f"{self.name} says {self.sound()}"


class Dog(Animal):
    def sound(self):
        return "Woof"


class Cow(Animal):
    def sound(self):
        return "Moo"


try:
    Animal("Generic")
except TypeError:
    print("Can't create an abstract Animal")
for pet in [Dog("Bruno"), Cow("Gauri")]:
    print(pet.speak())
print("Dog is an Animal:", isinstance(Dog("Max"), Animal))
print("Abstract methods:", sorted(Animal.__abstractmethods__))
''',
        "The abstract method's body is usually just pass: subclasses supply the real code."),
      F("Fix the abstract vehicle",
        "Three mistakes. Fix them.",
        ["Import <code>ABC</code> as well: <code>from abc import ABC, abstractmethod</code>.",
         "@abstractmethod is only enforced when the class inherits from ABC: <code>class Vehicle(ABC):</code>.",
         "A class line ends with a colon: <code>class Bike(Vehicle):</code>."],
        r'''from abc import abstractmethod


class Vehicle:
    @abstractmethod
    def wheels(self):
        pass


class Car(Vehicle):
    def wheels(self):
        return 4


class Bike(Vehicle)
    def wheels(self):
        return 2


print("Car:", Car().wheels())
print("Bike:", Bike().wheels())
try:
    Vehicle()
    print("Made a Vehicle")
except TypeError:
    print("Vehicle is abstract")
''',
        "Car: 4\nBike: 2\nVehicle is abstract",
        r'''from abc import ABC, abstractmethod


class Vehicle(ABC):
    @abstractmethod
    def wheels(self):
        pass


class Car(Vehicle):
    def wheels(self):
        return 4


class Bike(Vehicle):
    def wheels(self):
        return 2


print("Car:", Car().wheels())
print("Bike:", Bike().wheels())
try:
    Vehicle()
    print("Made a Vehicle")
except TypeError:
    print("Vehicle is abstract")
''',
        "Without ABC as a parent, @abstractmethod is just a label and nothing stops you creating the class."),
      [("How do you make a class abstract?", ["Inherit from ABC and mark methods with @abstractmethod", "Name it Abstract", "Leave it empty", "Use @staticmethod"], 0, "Both parts are needed."),
       ("Can you create an object of an abstract class?", ["No, Python raises TypeError", "Yes", "Only once", "Only with super()"], 0, "It's incomplete."),
       ("What's usually in an abstract method's body?", ["pass or ...", "The full logic", "print()", "return self"], 0, "Subclasses fill it in."),
       ("Is a Dog object an instance of the abstract Animal?", ["Yes", "No", "Only after calling speak", "Only if Animal has no methods"], 0, "Normal inheritance."),
       ("What does <code>Animal.__abstractmethods__</code> hold?", ["The names of its abstract methods", "All methods", "Its subclasses", "Nothing"], 0, "A frozenset of names."),
       ("Why use an abstract class?", ["To force subclasses to provide certain methods", "To speed code up", "To hide all data", "To avoid inheritance"], 0, "A contract."),
       ("Can an abstract class have <code>__init__</code>?", ["Yes", "No", "Only abstract ones", "Only with ABCMeta"], 0, "Subclasses use it."),
       ("Does @abstractmethod work without inheriting from ABC?", ["No, it isn't enforced", "Yes", "Only for properties", "Only in Python 2"], 0, "ABC does the checking."),
       ("What's the difference between abstraction and encapsulation?", ["Abstraction hides complexity behind an interface; encapsulation hides data behind methods", "They are the same", "Encapsulation needs ABC", "Abstraction is only for numbers"], 0, "Related ideas."),
       ("When is the check for missing abstract methods done?", ["When you try to create an object", "When the class is imported", "At the end of the program", "Never"], 0, "Instantiation time.")]),

    S("Abstract methods in subclasses",
      W("Finish every abstract method",
        "A subclass stays abstract until it implements every abstract method. Implement only some and it still can't be created; __abstractmethods__ tells you what's missing.",
        ["Write <code>Storage(ABC)</code> with abstract <code>save(key, value)</code> and <code>load(key)</code>",
         "Write <code>HalfStorage</code> that implements only <code>save</code>",
         "Write <code>MemoryStorage</code> that implements both using a dict; <code>load</code> returns <code>\"missing\"</code> for unknown keys",
         "Try to create each class and print <code>Storage is still abstract: ['load', 'save']</code>, <code>HalfStorage is still abstract: ['load']</code> and <code>MemoryStorage can be created</code>",
         "Save course = Python and print <code>course -> Python</code> and <code>city -> missing</code>"],
        ["Storage is still abstract: ['load', 'save']", "HalfStorage is still abstract: ['load']", "MemoryStorage can be created", "course -> Python", "city -> missing"],
        r'''from abc import ABC, abstractmethod


class Storage(ABC):
    @abstractmethod
    def save(self, key, value):
        pass

    @abstractmethod
    def load(self, key):
        pass


class HalfStorage(Storage):
    def save(self, key, value):
        print("saving", key)


class MemoryStorage(Storage):
    def __init__(self):
        self.data = {}

    def save(self, key, value):
        self.data[key] = value

    def load(self, key):
        return self.data.get(key, "missing")


for cls in [Storage, HalfStorage, MemoryStorage]:
    try:
        cls()
        print(cls.__name__, "can be created")
    except TypeError:
        print(cls.__name__, "is still abstract:", sorted(cls.__abstractmethods__))
store = MemoryStorage()
store.save("course", "Python")
print("course ->", store.load("course"))
print("city ->", store.load("city"))
''',
        "Classes are objects too, so you can loop over them and call each one."),
      F("Fix the reports",
        "Two mistakes. Fix them.",
        ["Implement the abstract method by its exact name: <code>body</code>.",
         "An implemented method must return a value: <code>return \"nothing to show\"</code>."],
        r'''from abc import ABC, abstractmethod


class Report(ABC):
    @abstractmethod
    def title(self):
        pass

    @abstractmethod
    def body(self):
        pass


class SalesReport(Report):
    def title(self):
        return "Sales"

    def Body(self):
        return "Total: 5000"


class EmptyReport(Report):
    def title(self):
        return "Empty"

    def body(self):
        pass


for r in [SalesReport(), EmptyReport()]:
    print(r.title() + ": " + r.body())
''',
        "Sales: Total: 5000\nEmpty: nothing to show",
        r'''from abc import ABC, abstractmethod


class Report(ABC):
    @abstractmethod
    def title(self):
        pass

    @abstractmethod
    def body(self):
        pass


class SalesReport(Report):
    def title(self):
        return "Sales"

    def body(self):
        return "Total: 5000"


class EmptyReport(Report):
    def title(self):
        return "Empty"

    def body(self):
        return "nothing to show"


for r in [SalesReport(), EmptyReport()]:
    print(r.title() + ": " + r.body())
''',
        "Implementing a method with pass satisfies the ABC but returns None, which breaks callers."),
      [("When is a subclass of an ABC creatable?", ["When it implements every abstract method", "Always", "Never", "When it has __init__"], 0, "All of them."),
       ("A subclass implements one of two abstract methods. What is it?", ["Still abstract", "Concrete", "An error at import", "A mixin"], 0, "Can't be created."),
       ("Does a misspelt method name count as implementing it?", ["No, the abstract one is still missing", "Yes", "Only in lowercase", "Only for properties"], 0, "Names must match."),
       ("Can classes be stored in a list and called later?", ["Yes, classes are objects", "No", "Only abstract ones", "Only with eval"], 0, "for cls in [...]: cls()."),
       ("What does <code>sorted(frozenset({\"save\", \"load\"}))</code> return?", ["['load', 'save']", "['save', 'load']", "A frozenset", "An error"], 0, "A sorted list."),
       ("Can an abstract method have code that subclasses call with super()?", ["Yes", "No", "Only static ones", "Only in ABCMeta"], 0, "A default they can build on."),
       ("Which design does Storage with save/load describe?", ["An interface", "A database", "A loop", "A module"], 0, "What, not how."),
       ("Is a method that only has <code>pass</code> a valid implementation?", ["Yes, but it returns None", "No, it's a SyntaxError", "It raises an error", "It's abstract"], 0, "Make it return something useful."),
       ("What does <code>cls.__name__</code> give for MemoryStorage?", ["MemoryStorage", "Storage", "cls", "type"], 0, "The class's name."),
       ("Why might a team define an abstract Storage first?", ["Different people can build different storages that all fit", "To slow things down", "To avoid testing", "It's required by Python"], 0, "Agree on the interface.")]),

    S("Concrete methods in an ABC",
      W("Share the steps, vary the details",
        "An abstract class can hold the fixed recipe in a normal method and leave one step abstract. Subclasses fill in that step and can override other steps too. This is the template method pattern.",
        ["Write <code>DataPipeline(ABC)</code> with <code>run(raw)</code>: clean, then process, then return <code>ClassName: result</code>",
         "<code>clean(raw)</code> strips items and drops empty ones; <code>process(data)</code> is abstract",
         "<code>CountWords</code> returns <code>3 words</code>; <code>Longest</code> returns the longest item",
         "<code>Numbers</code> overrides <code>clean</code> to turn the cleaned items into ints (using <code>super().clean</code>) and returns their sum",
         "For <code>[\" apple\", \"\", \"banana \", \"  \", \"kiwi\"]</code> print <code>CountWords: 3 words</code> and <code>Longest: banana</code>; for <code>[\" 10\", \"20 \", \"\", \"5\"]</code> print <code>Numbers: 35</code>"],
        ["CountWords: 3 words", "Longest: banana", "Numbers: 35"],
        r'''from abc import ABC, abstractmethod


class DataPipeline(ABC):
    def run(self, raw):
        data = self.clean(raw)
        result = self.process(data)
        return f"{type(self).__name__}: {result}"

    def clean(self, raw):
        return [x.strip() for x in raw if x.strip()]

    @abstractmethod
    def process(self, data):
        pass


class CountWords(DataPipeline):
    def process(self, data):
        return f"{len(data)} words"


class Longest(DataPipeline):
    def process(self, data):
        return max(data, key=len)


class Numbers(DataPipeline):
    def clean(self, raw):
        return [int(x) for x in super().clean(raw)]

    def process(self, data):
        return sum(data)


raw = [" apple", "", "banana ", "  ", "kiwi"]
print(CountWords().run(raw))
print(Longest().run(raw))
print(Numbers().run([" 10", "20 ", "", "5"]))
''',
        "The order of the steps lives in one place, run(), so no subclass can get it wrong."),
      F("Fix the greetings",
        "Two mistakes. Fix them.",
        ["<code>ending</code> is a method: call it with <code>self.ending()</code>.",
         "Casual's method needs <code>self</code>: <code>def opening(self)</code>."],
        r'''from abc import ABC, abstractmethod


class Greeting(ABC):
    def greet(self, name):
        return f"{self.opening()}, {name}{self.ending}"

    @abstractmethod
    def opening(self):
        pass

    def ending(self):
        return "!"


class Formal(Greeting):
    def opening(self):
        return "Good morning"

    def ending(self):
        return "."


class Casual(Greeting):
    def opening():
        return "Hey"


print(Formal().greet("Ms Rao"))
print(Casual().greet("Riya"))
''',
        "Good morning, Ms Rao.\nHey, Riya!",
        r'''from abc import ABC, abstractmethod


class Greeting(ABC):
    def greet(self, name):
        return f"{self.opening()}, {name}{self.ending()}"

    @abstractmethod
    def opening(self):
        pass

    def ending(self):
        return "!"


class Formal(Greeting):
    def opening(self):
        return "Good morning"

    def ending(self):
        return "."


class Casual(Greeting):
    def opening(self):
        return "Hey"


print(Formal().greet("Ms Rao"))
print(Casual().greet("Riya"))
''',
        "Casual keeps the default ending() from Greeting because it doesn't override it."),
      [("What is the template method pattern?", ["A base method fixes the steps; subclasses fill in some steps", "Copying a template file", "A string format", "A loop"], 0, "run() calls process()."),
       ("Can a subclass override a concrete method from the ABC?", ["Yes", "No", "Only abstract ones", "Only __init__"], 0, "Like Numbers.clean."),
       ("What does <code>super().clean(raw)</code> do in Numbers?", ["Runs the parent's cleaning first", "Calls Numbers.clean again", "Deletes raw", "Nothing"], 0, "Then converts to int."),
       ("What does <code>max(data, key=len)</code> return?", ["The longest item", "The biggest number", "The length", "The last item"], 0, "Compared by length."),
       ("What does <code>[x.strip() for x in raw if x.strip()]</code> drop?", ["Empty and whitespace-only items", "Every item", "Numbers", "Nothing"], 0, "\"  \".strip() is empty."),
       ("Must every concrete method in an ABC be overridden?", ["No, only the abstract ones", "Yes", "Only the first", "Only if they return values"], 0, "Concrete ones are inherited."),
       ("Why put the step order in the abstract class?", ["Every subclass then runs the steps the same way", "It's faster", "It's required", "To hide process()"], 0, "One recipe."),
       ("What does <code>sum([10, 20, 5])</code> give?", ["35", "10205", "[35]", "An error"], 0, "Adds numbers."),
       ("Which method must <code>Longest</code> implement?", ["process", "run", "clean", "__init__"], 0, "The abstract one."),
       ("What does an ABC with only concrete methods allow?", ["Creating objects of it", "Nothing", "Only subclasses", "Only static use"], 0, "No abstract methods, no restriction.")]),

    S("Abstract properties",
      W("Require attributes too",
        "Stack @property on top of @abstractmethod to require a property. Each subclass then provides it, either as a fixed value or worked out from its own data, and shared methods can rely on it.",
        ["Write <code>Course(ABC)</code> with abstract properties <code>fee</code> and <code>weeks</code> and a normal <code>per_week()</code> returning <code>fee // weeks</code>",
         "<code>PythonCourse</code>: fee 12000, weeks 8",
         "<code>FastAPICourse(fee)</code>: fee from the constructor, weeks 4",
         "Print <code>PythonCourse: 12000 over 8 weeks = 1500 a week</code> and <code>FastAPICourse: 9000 over 4 weeks = 2250 a week</code>",
         "Print <code>Course needs fee and weeks</code> when <code>Course()</code> raises TypeError"],
        ["PythonCourse: 12000 over 8 weeks = 1500 a week", "FastAPICourse: 9000 over 4 weeks = 2250 a week", "Course needs fee and weeks"],
        r'''from abc import ABC, abstractmethod


class Course(ABC):
    @property
    @abstractmethod
    def fee(self):
        pass

    @property
    @abstractmethod
    def weeks(self):
        pass

    def per_week(self):
        return self.fee // self.weeks


class PythonCourse(Course):
    @property
    def fee(self):
        return 12000

    @property
    def weeks(self):
        return 8


class FastAPICourse(Course):
    def __init__(self, fee):
        self._fee = fee

    @property
    def fee(self):
        return self._fee

    @property
    def weeks(self):
        return 4


for c in [PythonCourse(), FastAPICourse(9000)]:
    print(f"{type(c).__name__}: {c.fee} over {c.weeks} weeks = {c.per_week()} a week")
try:
    Course()
except TypeError:
    print("Course needs fee and weeks")
''',
        "Put @property first (on top) and @abstractmethod underneath."),
      F("Fix the planets",
        "Two mistakes. Fix them.",
        ["<code>gravity</code> is a property: read it as <code>self.gravity</code>.",
         "Mars must provide gravity as a property too: add <code>@property</code>."],
        r'''from abc import ABC, abstractmethod


class Planet(ABC):
    @property
    @abstractmethod
    def gravity(self):
        pass

    def weight(self, mass):
        return round(mass * self.gravity(), 1)


class Earth(Planet):
    @property
    def gravity(self):
        return 9.8


class Mars(Planet):
    def gravity(self):
        return 3.7


print("Earth:", Earth().weight(50))
print("Mars:", Mars().weight(50))
''',
        "Earth: 490.0\nMars: 185.0",
        r'''from abc import ABC, abstractmethod


class Planet(ABC):
    @property
    @abstractmethod
    def gravity(self):
        pass

    def weight(self, mass):
        return round(mass * self.gravity, 1)


class Earth(Planet):
    @property
    def gravity(self):
        return 9.8


class Mars(Planet):
    @property
    def gravity(self):
        return 3.7


print("Earth:", Earth().weight(50))
print("Mars:", Mars().weight(50))
''',
        "If one subclass uses a property and another a method, shared code can't treat them the same."),
      [("How do you declare an abstract property?", ["@property above @abstractmethod", "@abstractproperty only in Python 2", "A class attribute", "@property alone"], 0, "Stack both decorators."),
       ("How is an abstract property read in shared code?", ["self.fee, without brackets", "self.fee()", "fee(self)", "Course.fee"], 0, "It's a property."),
       ("Can a subclass's property be worked out from its own data?", ["Yes, like FastAPICourse using _fee", "No, it must be a constant", "Only with super()", "Only static values"], 0, "Any getter works."),
       ("What does <code>12000 // 8</code> give?", ["1500", "1500.0", "1500.5", "96000"], 0, "Integer division."),
       ("What happens if a subclass forgets one abstract property?", ["It can't be created (TypeError)", "It gets None", "It works", "The parent's value is used"], 0, "Still abstract."),
       ("What does <code>round(50 * 9.8, 1)</code> give?", ["490.0", "490", "489.9", "490.00000000000006"], 0, "Hides the float noise."),
       ("Why require properties instead of attributes?", ["The ABC can check that every subclass provides them", "Properties are faster", "Attributes are banned", "To make them private"], 0, "Enforced at creation."),
       ("Which order of decorators is correct?", ["@property then @abstractmethod below it", "@abstractmethod then @property below it", "Either is fine always", "Only one is allowed"], 0, "abstractmethod goes innermost."),
       ("Is <code>per_week()</code> abstract?", ["No, it's concrete and shared", "Yes", "It's static", "It's a property"], 0, "Uses the abstract properties."),
       ("What does <code>mass * method</code> raise if gravity isn't a property?", ["TypeError", "ValueError", "AttributeError", "Nothing"], 0, "Can't multiply by a method.")]),

    S("Interfaces and hiding details",
      W("Depend on the interface",
        "Code that depends on an abstract interface works with any implementation. SignupService only knows that its sender has send(to, text); you can swap email for SMS without touching the service.",
        ["Write <code>MessageSender(ABC)</code> with abstract <code>send(to, text)</code> returning True or False",
         "<code>EmailSender</code> appends <code>email:riya</code> to its <code>outbox</code> and returns True; <code>SmsSender</code> returns True only for texts of 20 characters or fewer",
         "Write <code>SignupService(sender)</code> with <code>register(user)</code> that sends <code>Welcome riya!</code> and returns <code>riya: welcome sent</code> or <code>riya: message failed</code>",
         "Register riya by email and rahul and <code>a_very_long_username</code> by SMS, printing each result",
         "Print <code>Outbox: ['email:riya']</code>"],
        ["riya: welcome sent", "rahul: welcome sent", "a_very_long_username: message failed", "Outbox: ['email:riya']"],
        r'''from abc import ABC, abstractmethod


class MessageSender(ABC):
    @abstractmethod
    def send(self, to, text):
        pass


class EmailSender(MessageSender):
    def __init__(self):
        self.outbox = []

    def send(self, to, text):
        self.outbox.append(f"email:{to}")
        return True


class SmsSender(MessageSender):
    def send(self, to, text):
        return len(text) <= 20


class SignupService:
    def __init__(self, sender):
        self.sender = sender

    def register(self, user):
        ok = self.sender.send(user, f"Welcome {user}!")
        return f"{user}: {'welcome sent' if ok else 'message failed'}"


email = EmailSender()
print(SignupService(email).register("riya"))
print(SignupService(SmsSender()).register("rahul"))
print(SignupService(SmsSender()).register("a_very_long_username"))
print("Outbox:", email.outbox)
''',
        "Passing the sender in (dependency injection) also makes testing easy: give it a fake sender."),
      F("Fix the logger",
        "Two mistakes. Fix them.",
        ["Create a logger object: <code>ListLogger()</code>.",
         "The attribute is <code>lines</code>."],
        r'''from abc import ABC, abstractmethod


class Logger(ABC):
    @abstractmethod
    def log(self, message):
        pass


class ListLogger(Logger):
    def __init__(self):
        self.lines = []

    def log(self, message):
        self.lines.append(message)


class Calculator:
    def __init__(self, logger):
        self.logger = logger

    def divide(self, a, b):
        if b == 0:
            self.logger.log("divide by zero")
            return None
        self.logger.log(f"{a}/{b}")
        return a / b


logger = ListLogger
calc = Calculator(logger)
print(calc.divide(10, 4))
print(calc.divide(1, 0))
print(logger.line)
''',
        "2.5\nNone\n['10/4', 'divide by zero']",
        r'''from abc import ABC, abstractmethod


class Logger(ABC):
    @abstractmethod
    def log(self, message):
        pass


class ListLogger(Logger):
    def __init__(self):
        self.lines = []

    def log(self, message):
        self.lines.append(message)


class Calculator:
    def __init__(self, logger):
        self.logger = logger

    def divide(self, a, b):
        if b == 0:
            self.logger.log("divide by zero")
            return None
        self.logger.log(f"{a}/{b}")
        return a / b


logger = ListLogger()
calc = Calculator(logger)
print(calc.divide(10, 4))
print(calc.divide(1, 0))
print(logger.lines)
''',
        "missing 1 required positional argument: 'message' means log was called on the class, not an object."),
      [("What is an interface?", ["The set of methods other code relies on", "A screen", "A database", "A module name"], 0, "What, not how."),
       ("Why does SignupService take a sender as an argument?", ["So any sender can be plugged in", "It's faster", "Python requires it", "To hide the user"], 0, "Dependency injection."),
       ("What does SignupService need to know about the sender?", ["Only that it has send(to, text)", "Its class name", "How email works", "Its outbox"], 0, "The interface."),
       ("How can you test SignupService without sending real emails?", ["Pass a fake sender", "You can't", "Delete the class", "Use print"], 0, "Fakes follow the interface."),
       ("What does <code>len(\"Welcome rahul!\")</code> give?", ["14", "13", "15", "2"], 0, "Count every character."),
       ("Which is a benefit of abstraction?", ["Swapping implementations without changing callers", "Fewer classes", "No need for methods", "Faster imports"], 0, "Loose coupling."),
       ("What does <code>logger = ListLogger</code> (no brackets) give you?", ["The class itself, not an object", "A new logger", "None", "An error"], 0, "Call it to create one."),
       ("What does <code>10 / 4</code> give?", ["2.5", "2", "3", "2.0"], 0, "True division."),
       ("Which statement fits abstraction?", ["Callers use simple methods; the complex parts stay hidden", "Every detail is shown", "Data is public", "There's one class only"], 0, "Like a car's pedals."),
       ("Must a class inherit from the ABC to work with duck typing?", ["No, but inheriting lets Python check it", "Yes, always", "Only for SMS", "Only for properties"], 0, "ABC adds the safety check.")]),
]
