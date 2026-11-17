from .helpers import S, T, W, F

DAY = 44  # Inheritance

TOPIC = T(
    "Inheritance",
    "parent and child classes, reusing methods, overriding, super(), single, multilevel and multiple inheritance, MRO, mixins",
    W("Build a staff hierarchy",
      "A child class gets every method of its parent and can add or replace some. super() calls the parent's version, so each level adds only what's new.",
      ["Write <code>Person(name)</code> whose <code>describe()</code> returns the name",
       "Write <code>Employee(Person)</code> adding <code>salary</code> (use <code>super().__init__</code>), <code>yearly()</code> (salary × 12) and a <code>describe()</code> that adds <code>, salary 40000</code>",
       "Write <code>Teacher(Employee)</code> adding <code>subject</code> and a <code>describe()</code> that adds <code>, teaches Python</code>",
       "Print <code>describe()</code> for Riya, Rahul (40000) and Asha (60000, Python): <code>Riya</code>, <code>Rahul, salary 40000</code>, <code>Asha, salary 60000, teaches Python</code>",
       "Print <code>Asha yearly: 720000</code>, <code>Teacher is Employee: True</code> and <code>Employee is Teacher: False</code>",
       "Print <code>MRO: ['Teacher', 'Employee', 'Person', 'object']</code>"],
      ["Riya", "Rahul, salary 40000", "Asha, salary 60000, teaches Python", "Asha yearly: 720000", "Teacher is Employee: True",
       "Employee is Teacher: False", "MRO: ['Teacher', 'Employee', 'Person', 'object']"],
      r'''class Person:
    def __init__(self, name):
        self.name = name

    def describe(self):
        return self.name


class Employee(Person):
    def __init__(self, name, salary):
        super().__init__(name)
        self.salary = salary

    def describe(self):
        return f"{super().describe()}, salary {self.salary}"

    def yearly(self):
        return self.salary * 12


class Teacher(Employee):
    def __init__(self, name, salary, subject):
        super().__init__(name, salary)
        self.subject = subject

    def describe(self):
        return f"{super().describe()}, teaches {self.subject}"


people = [Person("Riya"), Employee("Rahul", 40000), Teacher("Asha", 60000, "Python")]
for p in people:
    print(p.describe())
print("Asha yearly:", people[2].yearly())
print("Teacher is Employee:", isinstance(people[2], Employee))
print("Employee is Teacher:", isinstance(people[1], Teacher))
print("MRO:", [c.__name__ for c in Teacher.__mro__])
''',
      "Each describe() reuses its parent's text with super().describe() instead of repeating it."),
    F("Fix the vehicles",
      "This program has 3 mistakes. Fix them so it prints exactly the expected output.",
      ["Bike must set up the parent part too: <code>super().__init__(2)</code>.",
       "<code>super</code> is a function: <code>super().info()</code>.",
       "A class line ends with a colon: <code>class Car(Vehicle):</code>."],
      r'''class Vehicle:
    def __init__(self, wheels):
        self.wheels = wheels

    def info(self):
        return f"{self.wheels} wheels"


class Bike(Vehicle):
    def __init__(self, brand):
        self.brand = brand

    def info(self):
        return f"{self.brand}: " + super.info()


class Car(Vehicle)
    def __init__(self, brand):
        super().__init__(4)
        self.brand = brand


print(Bike("Hero").info())
print(Car("Tata").info())
''',
      "Hero: 2 wheels\n4 wheels",
      r'''class Vehicle:
    def __init__(self, wheels):
        self.wheels = wheels

    def info(self):
        return f"{self.wheels} wheels"


class Bike(Vehicle):
    def __init__(self, brand):
        super().__init__(2)
        self.brand = brand

    def info(self):
        return f"{self.brand}: " + super().info()


class Car(Vehicle):
    def __init__(self, brand):
        super().__init__(4)
        self.brand = brand


print(Bike("Hero").info())
print(Car("Tata").info())
''',
      "If a child defines __init__, the parent's __init__ only runs when you call super().__init__().",
      mistakes=3),
)

QUIZ = [
    ("What does <code>class Dog(Animal):</code> mean?", ["Dog inherits from Animal", "Animal inherits from Dog", "Dog contains an Animal", "Dog replaces Animal"], 0,
     "Dog is the child class."),
    ("What does <code>super().__init__(name)</code> do?", ["Runs the parent's constructor", "Creates a new parent object", "Deletes the parent", "Calls the child's __init__ again"], 0,
     "Sets up the inherited attributes."),
    ("What is method overriding?", ["A child defining a method with the same name as its parent's", "Calling a method twice", "Deleting a method", "Renaming a class"], 0,
     "The child's version wins."),
    ("Which is multilevel inheritance?", ["Teacher(Employee) where Employee(Person)", "Duck(Flyer, Swimmer)", "Two unrelated classes", "A class with no parent"], 0,
     "A chain of parents."),
    ("What decides which parent's method runs with multiple inheritance?", ["The MRO (method resolution order)", "Alphabetical order", "Random choice", "The newest class"], 0,
     "Left to right in the class line."),
]

SUBS = [
    S("Single inheritance",
      W("Reuse a parent class",
        "A child class names its parent in brackets and gets all the parent's methods for free. It can add new methods of its own; the parent doesn't get them.",
        ["Write <code>Animal(name)</code> with <code>eat()</code> and <code>sleep()</code> returning <code>Bruno is eating</code> and <code>Bruno is sleeping</code>",
         "Write <code>Dog(Animal)</code> that only adds <code>fetch()</code> returning <code>Bruno fetches the ball</code>",
         "For <code>Dog(\"Bruno\")</code>, print eat, fetch and sleep",
         "Print <code>Dog is an Animal: True</code> with <code>issubclass</code>",
         "Print <code>Animal can fetch: False</code> with <code>hasattr</code> on an Animal"],
        ["Bruno is eating", "Bruno fetches the ball", "Bruno is sleeping", "Dog is an Animal: True", "Animal can fetch: False"],
        r'''class Animal:
    def __init__(self, name):
        self.name = name

    def eat(self):
        return f"{self.name} is eating"

    def sleep(self):
        return f"{self.name} is sleeping"


class Dog(Animal):
    def fetch(self):
        return f"{self.name} fetches the ball"


d = Dog("Bruno")
print(d.eat())
print(d.fetch())
print(d.sleep())
print("Dog is an Animal:", issubclass(Dog, Animal))
print("Animal can fetch:", hasattr(Animal("Cat"), "fetch"))
''',
        "Dog has no __init__, so Python uses Animal's: Dog(\"Bruno\") still needs a name."),
      F("Fix the shapes",
        "Three mistakes. Fix them.",
        ["Square uses Shape's constructor, so pass a name: <code>Square(\"square\")</code>.",
         "<code>area</code> is an instance method: call it on the object, <code>sq.area(3)</code>.",
         "Class names are case-sensitive: <code>Shape</code>."],
        r'''class Shape:
    def __init__(self, name):
        self.name = name

    def describe(self):
        return f"I am a {self.name}"


class Square(Shape):
    def area(self, side):
        return side * side


sq = Square()
print(sq.describe())
print("Area:", Square.area(3))
print("Is shape:", isinstance(sq, shape))
''',
        "I am a square\nArea: 9\nIs shape: True",
        r'''class Shape:
    def __init__(self, name):
        self.name = name

    def describe(self):
        return f"I am a {self.name}"


class Square(Shape):
    def area(self, side):
        return side * side


sq = Square("square")
print(sq.describe())
print("Area:", sq.area(3))
print("Is shape:", isinstance(sq, Shape))
''',
        "A child without __init__ needs the same arguments as its parent's __init__."),
      [("What is the parent class also called?", ["Base class or superclass", "Child class", "Subclass", "Instance"], 0, "The child is the subclass."),
       ("Does a child class get its parent's methods?", ["Yes, all of them", "No", "Only __init__", "Only if listed"], 0, "That's inheritance."),
       ("Does the parent get methods added in the child?", ["No", "Yes", "Only public ones", "After restarting"], 0, "Inheritance goes one way."),
       ("What does <code>issubclass(Dog, Animal)</code> return?", ["True", "False", "Dog", "An error"], 0, "Dog inherits from Animal."),
       ("Is a Dog object an instance of Animal?", ["Yes, isinstance(d, Animal) is True", "No", "Only after super()", "Only if Dog has no methods"], 0, "A Dog is an Animal."),
       ("Which class does every class inherit from in the end?", ["object", "type", "Base", "Main"], 0, "The root of all classes."),
       ("Why use inheritance?", ["To reuse shared code instead of copying it", "To make code slower", "To hide a class", "Python requires it"], 0, "Write it once in the parent."),
       ("When should Dog inherit from Animal?", ["When a Dog is a kind of Animal", "When a Dog has an Animal", "Always", "Never"], 0, "The is-a test."),
       ("What does a child class without __init__ use?", ["Its parent's __init__", "No constructor", "object's only", "An error"], 0, "It's inherited too."),
       ("How do you write an empty child class?", ["class Child(Parent): pass", "class Child(Parent)", "class Child: Parent", "Child = Parent"], 0, "pass fills the body.")]),

    S("Overriding methods",
      W("Change inherited behaviour",
        "A child overrides a method by defining one with the same name. Code that calls the method doesn't need to know which class it has; each object runs its own version.",
        ["Write <code>Notification(to)</code> with <code>send(text)</code> returning <code>Notify app: text</code> and <code>cost()</code> returning 0",
         "<code>SMS</code> overrides <code>send</code> to return <code>SMS to 98765: </code> plus the first 20 characters, and <code>cost()</code> to return 0.25",
         "<code>Email</code> overrides only <code>send</code>: <code>Email to riya@codeinit.site: text</code>",
         "Send <code>\"Your class starts at 10 AM today\"</code> through all three and print each result",
         "Print <code>Total cost: 0.25</code>"],
        ["Notify app: Your class starts at 10 AM today", "SMS to 98765: Your class starts at", "Email to riya@codeinit.site: Your class starts at 10 AM today", "Total cost: 0.25"],
        r'''class Notification:
    def __init__(self, to):
        self.to = to

    def send(self, text):
        return f"Notify {self.to}: {text}"

    def cost(self):
        return 0


class SMS(Notification):
    def send(self, text):
        return f"SMS to {self.to}: {text[:20]}"

    def cost(self):
        return 0.25


class Email(Notification):
    def send(self, text):
        return f"Email to {self.to}: {text}"


messages = [Notification("app"), SMS("98765"), Email("riya@codeinit.site")]
for m in messages:
    print(m.send("Your class starts at 10 AM today"))
print("Total cost:", sum(m.cost() for m in messages))
''',
        "Email still has cost() from Notification because it didn't override it."),
      F("Fix the bonuses",
        "Two mistakes. Fix them.",
        ["An overriding method still needs <code>self</code>: <code>def bonus(self, salary)</code>.",
         "To override, the name must match exactly: <code>bonus</code>, not <code>Bonus</code>."],
        r'''class Employee:
    def bonus(self, salary):
        return salary * 0.10


class Manager(Employee):
    def bonus(salary):
        return salary * 0.20


class Intern(Employee):
    def Bonus(self, salary):
        return 0


for person in [Employee(), Manager(), Intern()]:
    print(type(person).__name__, person.bonus(50000))
''',
        "Employee 5000.0\nManager 10000.0\nIntern 0",
        r'''class Employee:
    def bonus(self, salary):
        return salary * 0.10


class Manager(Employee):
    def bonus(self, salary):
        return salary * 0.20


class Intern(Employee):
    def bonus(self, salary):
        return 0


for person in [Employee(), Manager(), Intern()]:
    print(type(person).__name__, person.bonus(50000))
''',
        "A misspelt name adds a new method instead of overriding the old one."),
      [("What happens when a child defines a method with its parent's name?", ["The child's version is used for child objects", "Python raises an error", "Both run", "The parent's always wins"], 0, "Overriding."),
       ("Does overriding change the parent class?", ["No, parent objects still use the parent's version", "Yes", "Only after restart", "Only for __init__"], 0, "Each class keeps its own."),
       ("What does <code>text[:20]</code> return?", ["The first 20 characters", "The 20th character", "The last 20 characters", "20 copies"], 0, "Slicing."),
       ("If Email doesn't define <code>cost()</code>, what does <code>Email(...).cost()</code> use?", ["Notification's cost()", "An error", "None", "SMS's cost()"], 0, "Inherited."),
       ("Must an overriding method take the same arguments?", ["It should, so callers can treat objects the same", "It must take none", "It must take more", "Arguments don't matter"], 0, "Keep the same shape."),
       ("Is <code>Bonus</code> the same name as <code>bonus</code>?", ["No, names are case-sensitive", "Yes", "Only in methods", "Only in classes"], 0, "It's a new method."),
       ("What does <code>type(obj).__name__</code> print for a Manager?", ["Manager", "Employee", "object", "type"], 0, "The actual class."),
       ("Which loop works for any Notification without checking its type?", ["for m in messages: m.send(text)", "if type(m) == SMS: ...", "while True: ...", "None of these"], 0, "Each object knows its own send."),
       ("Can a child call the parent's version of an overridden method?", ["Yes, with super().method()", "No", "Only in __init__", "Only with a decorator"], 0, "Extend instead of replace."),
       ("What does <code>sum(m.cost() for m in messages)</code> add up?", ["Each object's own cost()", "Only the parent's cost", "The number of messages", "Nothing"], 0, "Each runs its version.")]),

    S("super() and extending __init__",
      W("Extend the parent",
        "super() gives you the parent's version of a method. In __init__ it sets up the inherited attributes; in other methods it lets the child add to the parent's result instead of rewriting it.",
        ["Write <code>Account(owner, balance=0)</code> with <code>statement()</code> returning <code>Riya: 10000</code>",
         "Write <code>SavingsAccount(owner, balance=0, rate=0.04)</code> that calls <code>super().__init__(owner, balance)</code> and stores the rate",
         "<code>add_interest()</code> adds <code>round(balance × rate)</code>",
         "<code>statement()</code> adds <code> (savings at 4%)</code> to the parent's text, using <code>{self.rate:.0%}</code>",
         "Print <code>Riya: 10400 (savings at 4%)</code>, <code>Rahul: 500</code> for a plain Account, and <code>Has owner: Riya</code>"],
        ["Riya: 10400 (savings at 4%)", "Rahul: 500", "Has owner: Riya"],
        r'''class Account:
    def __init__(self, owner, balance=0):
        self.owner = owner
        self.balance = balance

    def statement(self):
        return f"{self.owner}: {self.balance}"


class SavingsAccount(Account):
    def __init__(self, owner, balance=0, rate=0.04):
        super().__init__(owner, balance)
        self.rate = rate

    def add_interest(self):
        self.balance += round(self.balance * self.rate)

    def statement(self):
        return super().statement() + f" (savings at {self.rate:.0%})"


s = SavingsAccount("Riya", 10000)
s.add_interest()
print(s.statement())
print(Account("Rahul", 500).statement())
print("Has owner:", s.owner)
''',
        ":.0% turns 0.04 into 4%."),
      F("Fix the discounted product",
        "Three mistakes. Fix them.",
        ["Pass every argument the parent needs: <code>super().__init__(name, price)</code>.",
         "Call the parent's method with brackets: <code>super().label()</code>.",
         "Read the attribute through self: <code>self.off</code>."],
        r'''class Product:
    def __init__(self, name, price):
        self.name = name
        self.price = price

    def label(self):
        return f"{self.name} - Rs {self.price}"


class DiscountedProduct(Product):
    def __init__(self, name, price, off):
        super().__init__(name)
        self.off = off

    def label(self):
        return super().label + f" ({self.off}% off)"

    def final_price(self):
        return self.price - self.price * off // 100


d = DiscountedProduct("Bag", 800, 25)
print(d.label())
print("Pay:", d.final_price())
''',
        "Bag - Rs 800 (25% off)\nPay: 600",
        r'''class Product:
    def __init__(self, name, price):
        self.name = name
        self.price = price

    def label(self):
        return f"{self.name} - Rs {self.price}"


class DiscountedProduct(Product):
    def __init__(self, name, price, off):
        super().__init__(name, price)
        self.off = off

    def label(self):
        return super().label() + f" ({self.off}% off)"

    def final_price(self):
        return self.price - self.price * self.off // 100


d = DiscountedProduct("Bag", 800, 25)
print(d.label())
print("Pay:", d.final_price())
''',
        "missing 1 required positional argument: 'price' means super().__init__ got too few arguments."),
      [("What does <code>super()</code> return?", ["A way to call the parent's methods", "The parent object's copy", "The child class", "None"], 0, "A proxy for the parent."),
       ("Why call <code>super().__init__</code> in a child constructor?", ["So the parent sets up its attributes", "To create a second object", "To skip the parent", "It's optional decoration"], 0, "Otherwise they're missing."),
       ("What happens if a child's __init__ forgets super().__init__?", ["The parent's attributes are never set", "Python calls it anyway", "An immediate error", "Nothing changes"], 0, "AttributeError later."),
       ("What does <code>super().statement() + \" extra\"</code> do?", ["Extends the parent's text", "Replaces it", "Calls statement twice", "Raises an error"], 0, "Reuse plus add."),
       ("What does <code>f\"{0.04:.0%}\"</code> give?", ["4%", "0.04%", "0%", "4.0"], 0, "Percent format."),
       ("In which order should a child's __init__ usually do things?", ["Call super().__init__ first, then set its own attributes", "Set its own first, never call super", "Only call super", "Order is random"], 0, "Parent first."),
       ("What does <code>super</code> without brackets refer to?", ["The super class type itself, not the parent", "The parent", "self", "None"], 0, "Call it: super()."),
       ("Can super() be used in methods other than __init__?", ["Yes, in any method", "No", "Only in static methods", "Only once per class"], 0, "e.g. super().label()."),
       ("Old code writes <code>Parent.__init__(self, name)</code>. What does it do?", ["Calls the parent's __init__ directly", "Creates a parent object", "Errors", "Nothing"], 0, "super() is preferred."),
       ("What does <code>800 * 25 // 100</code> give?", ["200", "200.0", "8", "0"], 0, "Integer division.")]),

    S("Multilevel inheritance",
      W("Inherit through a chain",
        "In multilevel inheritance a class inherits from a class that itself inherits from another. The lowest class gets the methods of every level above it.",
        ["Write <code>Device(brand)</code> with <code>power_on()</code> returning <code>Nova device on</code>",
         "Write <code>Phone(Device)</code> adding <code>call(number)</code> returning <code>Calling 100</code>",
         "Write <code>SmartPhone(Phone)</code> taking <code>brand</code> and an <code>apps</code> list, with <code>open(app)</code> returning <code>Opening app</code> or <code>app not installed</code>",
         "For Nova with Maps and Code Init, print power_on, call(\"100\"), open(\"Code Init\") and open(\"Game\")",
         "Print <code>Chain: SmartPhone -> Phone -> Device</code> from <code>SmartPhone.__mro__</code> (leave out object)"],
        ["Nova device on", "Calling 100", "Opening Code Init", "Game not installed", "Chain: SmartPhone -> Phone -> Device"],
        r'''class Device:
    def __init__(self, brand):
        self.brand = brand

    def power_on(self):
        return f"{self.brand} device on"


class Phone(Device):
    def call(self, number):
        return f"Calling {number}"


class SmartPhone(Phone):
    def __init__(self, brand, apps):
        super().__init__(brand)
        self.apps = apps

    def open(self, app):
        return f"Opening {app}" if app in self.apps else f"{app} not installed"


s = SmartPhone("Nova", ["Maps", "Code Init"])
print(s.power_on())
print(s.call("100"))
print(s.open("Code Init"))
print(s.open("Game"))
print("Chain:", " -> ".join(c.__name__ for c in SmartPhone.__mro__[:-1]))
''',
        "super().__init__(brand) in SmartPhone reaches Device's __init__, because Phone doesn't define one."),
      F("Fix the family chain",
        "Three mistakes. Fix them.",
        ["Child inherits from <code>Parent</code>, not straight from Grandparent.",
         "Parent needs both values: <code>super().__init__(surname, city)</code>.",
         "Read the attribute through self: <code>self.school</code>."],
        r'''class Grandparent:
    def __init__(self, surname):
        self.surname = surname

    def family(self):
        return f"The {self.surname} family"


class Parent(Grandparent):
    def __init__(self, surname, city):
        super().__init__(surname)
        self.city = city


class Child(Grandparent):
    def __init__(self, surname, city, school):
        super().__init__(surname)
        self.school = school

    def intro(self):
        return f"{self.family()} from {self.city}, studying at {school}"


kid = Child("Rao", "Hyderabad", "Code Init")
print(kid.intro())
print("Is Grandparent:", isinstance(kid, Grandparent))
print(Child.__mro__[1].__name__)
''',
        "The Rao family from Hyderabad, studying at Code Init\nIs Grandparent: True\nParent",
        r'''class Grandparent:
    def __init__(self, surname):
        self.surname = surname

    def family(self):
        return f"The {self.surname} family"


class Parent(Grandparent):
    def __init__(self, surname, city):
        super().__init__(surname)
        self.city = city


class Child(Parent):
    def __init__(self, surname, city, school):
        super().__init__(surname, city)
        self.school = school

    def intro(self):
        return f"{self.family()} from {self.city}, studying at {self.school}"


kid = Child("Rao", "Hyderabad", "Code Init")
print(kid.intro())
print("Is Grandparent:", isinstance(kid, Grandparent))
print(Child.__mro__[1].__name__)
''',
        "Each level's super().__init__ calls the level just above it, so the chain sets up everything."),
      [("What is multilevel inheritance?", ["A chain: C inherits from B, B inherits from A", "One class with two parents", "Two classes sharing a module", "A class inheriting itself"], 0, "Grandparent, parent, child."),
       ("Can SmartPhone use Device's methods?", ["Yes, through Phone", "No", "Only with super()", "Only if Phone overrides them"], 0, "Inherited through the chain."),
       ("What does <code>Cls.__mro__</code> hold?", ["The classes searched for methods, in order", "The methods", "The objects", "The modules"], 0, "Method resolution order."),
       ("What's the last class in every MRO?", ["object", "type", "The first parent", "None"], 0, "The root."),
       ("What does <code>[:-1]</code> remove from a tuple?", ["The last item", "The first item", "Nothing", "Every other item"], 0, "Slicing."),
       ("If Phone has no __init__, what does <code>super().__init__</code> in SmartPhone reach?", ["Device's __init__", "object's only", "An error", "Phone's empty one"], 0, "The next one up."),
       ("Why are very deep chains a warning sign?", ["They get hard to follow and change", "Python limits them to 3", "They are slow", "They break isinstance"], 0, "Prefer shallow trees."),
       ("Is a SmartPhone an instance of Device?", ["Yes", "No", "Only if it overrides power_on", "Only after super()"], 0, "isinstance follows the chain."),
       ("What does <code>\" -> \".join([\"A\", \"B\"])</code> give?", ["A -> B", "AB", "A, B", "['A', 'B']"], 0, "Joins with the separator."),
       ("Where is a method found if the child and its grandparent both define it?", ["In the child", "In the grandparent", "In both", "Nowhere"], 0, "The nearest class wins.")]),

    S("Multiple inheritance and mixins",
      W("Mix in extra skills",
        "A class can inherit from several parents: class Student(JsonMixin, LogMixin). Small parent classes that add one skill are called mixins. Python searches parents left to right (the MRO).",
        ["Write <code>JsonMixin</code> with <code>to_json()</code> returning <code>json.dumps(self.__dict__, sort_keys=True)</code>",
         "Write <code>LogMixin</code> with <code>log(message)</code> appending <code>[ClassName] message</code> to <code>self.logs</code>",
         "Write <code>Student(JsonMixin, LogMixin)</code> with name, course, an empty logs list and <code>enroll(course)</code> that changes the course and logs <code>enrolled in FastAPI</code>",
         "For Riya (Python), enroll in FastAPI and print <code>s.logs</code>: <code>['[Student] enrolled in FastAPI']</code>",
         "Print the JSON and <code>MRO: ['Student', 'JsonMixin', 'LogMixin', 'object']</code>"],
        ["['[Student] enrolled in FastAPI']", '{"course": "FastAPI", "logs": ["[Student] enrolled in FastAPI"], "name": "Riya"}',
         "MRO: ['Student', 'JsonMixin', 'LogMixin', 'object']"],
        r'''import json


class JsonMixin:
    def to_json(self):
        return json.dumps(self.__dict__, sort_keys=True)


class LogMixin:
    def log(self, message):
        self.logs.append(f"[{type(self).__name__}] {message}")


class Student(JsonMixin, LogMixin):
    def __init__(self, name, course):
        self.name = name
        self.course = course
        self.logs = []

    def enroll(self, course):
        self.course = course
        self.log(f"enrolled in {course}")


s = Student("Riya", "Python")
s.enroll("FastAPI")
print(s.logs)
print(s.to_json())
print("MRO:", [c.__name__ for c in Student.__mro__])
''',
        "Mixins work on any class that has the attributes they use, like self.logs here."),
      F("Fix the duck",
        "Two mistakes. Fix them.",
        ["Python searches parents left to right; a duck that flies first lists <code>Flyer</code> first: <code>Duck(Flyer, Swimmer)</code>.",
         "Store the name on the object: <code>self.name = name</code>."],
        r'''class Flyer:
    def move(self):
        return "flies"

    def describe(self):
        return f"{self.name} {self.move()}"


class Swimmer:
    def move(self):
        return "swims"

    def dive(self):
        return f"{self.name} dives"


class Duck(Swimmer, Flyer):
    def __init__(self, name):
        name = name


d = Duck("Donald")
print(d.describe())
print(d.dive())
print([c.__name__ for c in Duck.mro()])
''',
        "Donald flies\nDonald dives\n['Duck', 'Flyer', 'Swimmer', 'object']",
        r'''class Flyer:
    def move(self):
        return "flies"

    def describe(self):
        return f"{self.name} {self.move()}"


class Swimmer:
    def move(self):
        return "swims"

    def dive(self):
        return f"{self.name} dives"


class Duck(Flyer, Swimmer):
    def __init__(self, name):
        self.name = name


d = Duck("Donald")
print(d.describe())
print(d.dive())
print([c.__name__ for c in Duck.mro()])
''',
        "When two parents have the same method, the one listed first in the class line wins."),
      [("What is multiple inheritance?", ["A class with more than one parent", "A chain of parents", "Many objects of one class", "A class inside a class"], 0, "class C(A, B)."),
       ("In <code>class C(A, B)</code>, which parent is searched first?", ["A", "B", "Both at once", "Random"], 0, "Left to right."),
       ("What is a mixin?", ["A small class that adds one skill to others", "A main base class", "A module", "A loop"], 0, "e.g. JsonMixin."),
       ("How do you see a class's MRO?", ["Cls.mro() or Cls.__mro__", "dir(Cls)", "help(Cls)", "Cls.order"], 0, "Method resolution order."),
       ("Do mixins usually have their own __init__?", ["Usually not; they rely on the main class's attributes", "Always", "They can't have methods", "They must call print"], 0, "Keep them simple."),
       ("What does <code>json.dumps(obj.__dict__, sort_keys=True)</code> produce?", ["A JSON string of the attributes, keys sorted", "A dict", "A file", "A list"], 0, "Handy for saving objects."),
       ("What's the diamond problem?", ["Two parents sharing a grandparent, so which version runs is unclear", "A syntax error", "A slow loop", "A JSON bug"], 0, "Python's MRO solves it."),
       ("Is multiple inheritance always a good idea?", ["No, keep it to simple mixins", "Yes", "It's forbidden", "Only with three parents"], 0, "It can get confusing."),
       ("What does <code>type(self).__name__</code> give inside a mixin used by Student?", ["Student", "LogMixin", "object", "self"], 0, "The real class of the object."),
       ("Which design is usually simpler than inheritance for has-a relationships?", ["Composition: store the other object as an attribute", "Multiple inheritance", "Copying code", "Global variables"], 0, "A Car has an Engine.")]),
]
