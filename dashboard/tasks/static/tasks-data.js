// Static tasks: 20 topics, two days each (40 days).
//   Odd day  -> "Write the code": the student writes a program from the points.
//   Even day -> "Fix the error":  the student gets a broken program and fixes it.
// A task is checked by running the student's code and testing its output:
//   check.stdin   text fed to input() (optional)
//   check.rules   [{ label, contains | regex | line }]  every rule must pass (write tasks)
//   check.output  exact expected output, compared line by line, trailing spaces ignored (fix tasks)

export const TOPICS = [
  {
    title: "Introduction to Python",
    about: "What is Python, features, applications, installation, interpreter, first program",
    write: {
      title: "Your first Python program",
      intro: "Python is a high-level, interpreted language: the interpreter reads your code line by line and runs it straight away, no compiling step. Write a short program that introduces Python.",
      points: [
        'Print the classic first program: <code>Hello, World!</code>',
        'Print the line <code>I am learning Python</code>',
        'Import <code>sys</code> and print the interpreter version as <code>Python version: 3.x.y</code> (use <code>sys.version.split()[0]</code>)',
        'Print 3 features of Python as a numbered list, one per line: <code>1. …</code>, <code>2. …</code>, <code>3. …</code>',
        'Print 2 applications of Python, each line starting with <code>Used for: </code> (e.g. <code>Used for: Web development</code>)',
        'Use Python as a calculator: print the result of <code>7 * 6</code>',
      ],
      starter: `# Day 1 · Introduction to Python
# Write your first Python program. Follow the points on the left.

# 1. Print Hello, World!


# 2. Print: I am learning Python


# 3. Print the Python version (import sys first)


# 4. Print 3 features of Python as a numbered list


# 5. Print 2 applications, each starting with "Used for: "


# 6. Print the result of 7 * 6
`,
      check: {
        rules: [
          { label: "Prints Hello, World!", line: "Hello, World!" },
          { label: "Prints I am learning Python", line: "I am learning Python" },
          { label: "Prints the Python version", regex: "^Python version: 3\\.\\d+\\.\\d+$" },
          { label: "Numbered feature 1", regex: "^1\\.\\s*\\S+" },
          { label: "Numbered feature 2", regex: "^2\\.\\s*\\S+" },
          { label: "Numbered feature 3", regex: "^3\\.\\s*\\S+" },
          { label: "At least 2 applications (Used for: …)", regex: "^Used for: \\S+", count: 2 },
          { label: "Prints 42 (7 * 6)", line: "42" },
        ],
      },
      tip: "print() writes one line each time you call it. Text goes inside quotes; numbers and calculations don't.",
    },
    fix: {
      title: "Fix the first program",
      intro: "This program should introduce Python, but it has 4 mistakes beginners often make. Run it, read the error, fix it, and run again until it prints exactly the expected output.",
      points: [
        "Python is case-sensitive: built-in functions are lower case.",
        "Every opening bracket <code>(</code> needs a closing <code>)</code>.",
        "A string must start and end with the same kind of quote.",
        "Indentation matters: top-level lines start at the left edge.",
      ],
      starter: `# Day 2 · Fix the error — Introduction to Python
# This program has 4 mistakes. Fix them so it prints:
#   Hello, World!
#   Welcome to Python 3
#   Python is easy to learn
#   2 + 3 = 5

import sys

Print("Hello, World!")
print("Welcome to Python", sys.version_info.major
print('Python is easy to learn")
    print("2 + 3 =", 2 + 3)
`,
      check: {
        output: `Hello, World!
Welcome to Python 3
Python is easy to learn
2 + 3 = 5`,
      },
      tip: "Python stops at the first error it finds. Fix that one, run again, and the next error appears.",
    },
  },
];

// Day numbers: topic i (0-based) -> write on day 2i+1, fix on day 2i+2.
export const TOTAL_DAYS = 40;
export function taskForDay(day) {
  const topic = TOPICS[Math.floor((day - 1) / 2)];
  if (!topic) return null;
  const kind = day % 2 === 1 ? "write" : "fix";
  return { day, kind, topic, task: topic[kind], topicNumber: Math.floor((day - 1) / 2) + 1 };
}
