// ─── Code Execution Library ──────────────────────────────────────────────────
// Execution goes through the backend proxy at /api/execute → OneCompiler API.

import axiosInstance from "./axios";

// ─── Language metadata ────────────────────────────────────────────────────────
export const LANGUAGE_VERSIONS = {
  javascript: { language: "javascript", version: "18.x",  ext: "js"    },
  typescript: { language: "typescript", version: "5.x",   ext: "ts"    },
  html:       { language: "html",       version: "5",     ext: "html"  },
  css:        { language: "css",        version: "3",     ext: "css"   },
  python:     { language: "python",     version: "3.10",  ext: "py"    },
  java:       { language: "java",       version: "17",    ext: "java"  },
  cpp:        { language: "cpp",        version: "17",    ext: "cpp"   },
  c:          { language: "c",          version: "17",    ext: "c"     },
  csharp:     { language: "csharp",     version: "10",    ext: "cs"    },
  go:         { language: "go",         version: "1.20",  ext: "go"    },
  rust:       { language: "rust",       version: "1.70",  ext: "rs"    },
  ruby:       { language: "ruby",       version: "3.2",   ext: "rb"    },
  php:        { language: "php",        version: "8.2",   ext: "php"   },
  swift:      { language: "swift",      version: "5.9",   ext: "swift" },
  kotlin:     { language: "kotlin",     version: "1.9",   ext: "kt"    },
  scala:      { language: "scala",      version: "3.3",   ext: "scala" },
  r:          { language: "r",          version: "4.3",   ext: "r"     },
  perl:       { language: "perl",       version: "5.38",  ext: "pl"    },
  bash:       { language: "bash",       version: "5.2",   ext: "sh"    },
  lua:        { language: "lua",        version: "5.4",   ext: "lua"   },
  dart:       { language: "dart",       version: "3.1",   ext: "dart"  },
  haskell:    { language: "haskell",    version: "9.6",   ext: "hs"    },
  elixir:     { language: "elixir",     version: "1.15",  ext: "ex"    },
  nim:        { language: "nim",        version: "2.0",   ext: "nim"   },
  clojure:    { language: "clojure",    version: "1.11",  ext: "clj"   },
  julia:      { language: "julia",      version: "1.9",   ext: "jl"    },
  zig:        { language: "zig",        version: "0.11",  ext: "zig"   },
};

export const LANGUAGE_DISPLAY = {
  javascript: { name: "JavaScript", icon: "🟨", monacoLang: "javascript", color: "#F7DF1E" },
  typescript: { name: "TypeScript", icon: "🔷", monacoLang: "typescript", color: "#3178C6" },
  html:       { name: "HTML",       icon: "🌐", monacoLang: "html",       color: "#E34F26" },
  css:        { name: "CSS",        icon: "🎨", monacoLang: "css",        color: "#1572B6" },
  python:     { name: "Python",     icon: "🐍", monacoLang: "python",     color: "#3776AB" },
  java:       { name: "Java",       icon: "☕", monacoLang: "java",       color: "#ED8B00" },
  cpp:        { name: "C++",        icon: "⚡", monacoLang: "cpp",        color: "#00599C" },
  c:          { name: "C",          icon: "🔵", monacoLang: "c",          color: "#A8B9CC" },
  csharp:     { name: "C#",         icon: "💜", monacoLang: "csharp",     color: "#239120" },
  go:         { name: "Go",         icon: "🐹", monacoLang: "go",         color: "#00ACD7" },
  rust:       { name: "Rust",       icon: "🦀", monacoLang: "rust",       color: "#CE4A06" },
  ruby:       { name: "Ruby",       icon: "💎", monacoLang: "ruby",       color: "#CC342D" },
  php:        { name: "PHP",        icon: "🐘", monacoLang: "php",        color: "#777BB4" },
  swift:      { name: "Swift",      icon: "🦅", monacoLang: "swift",      color: "#FA7343" },
  kotlin:     { name: "Kotlin",     icon: "🎯", monacoLang: "kotlin",     color: "#7F52FF" },
  scala:      { name: "Scala",      icon: "⚙️", monacoLang: "scala",      color: "#DC322F" },
  r:          { name: "R",          icon: "📊", monacoLang: "r",          color: "#276DC3" },
  perl:       { name: "Perl",       icon: "🐪", monacoLang: "perl",       color: "#39457E" },
  bash:       { name: "Bash",       icon: "🖥️", monacoLang: "shell",      color: "#4EAA25" },
  lua:        { name: "Lua",        icon: "🌙", monacoLang: "lua",        color: "#2C2D72" },
  dart:       { name: "Dart",       icon: "💙", monacoLang: "dart",       color: "#0175C2" },
  haskell:    { name: "Haskell",    icon: "λ",  monacoLang: "plaintext",  color: "#5D4F85" },
  elixir:     { name: "Elixir",     icon: "💧", monacoLang: "plaintext",  color: "#9B59B6" },
  nim:        { name: "Nim",        icon: "👑", monacoLang: "plaintext",  color: "#FFE953" },
  clojure:    { name: "Clojure",    icon: "🔮", monacoLang: "clojure",    color: "#63B132" },
  julia:      { name: "Julia",      icon: "🔬", monacoLang: "plaintext",  color: "#9558B2" },
  zig:        { name: "Zig",        icon: "⚡", monacoLang: "plaintext",  color: "#F7A41D" },
};

// ─── Starter code ─────────────────────────────────────────────────────────────
export const STARTER_CODE = {
  javascript: `// JavaScript (Node.js 18)
console.log("Hello, codesuu! 🚀");

function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}
for (let i = 0; i < 10; i++) {
  console.log(\`fib(\${i}) = \${fibonacci(i)}\`);
}`,

  typescript: `// TypeScript 5
const greeting: string = "Hello, codesuu! 🚀";
console.log(greeting);

interface User { name: string; role: "host" | "participant"; }
const greet = (u: User): string => \`Welcome \${u.name} (\${u.role})\`;
console.log(greet({ name: "Dev", role: "host" }));`,

  html: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>codesuu Live Preview</title>
  </head>
  <body>
    <main>
      <h1>Hello, codesuu!</h1>
      <p>Edit this file and open Live Preview to see updates instantly.</p>
      <button id="count-btn">Clicks: <span id="count">0</span></button>
    </main>
  </body>
</html>`,

  css: `:root {
  color-scheme: light;
}

body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  font-family: "Segoe UI", Tahoma, Geneva, Verdana, sans-serif;
  background: linear-gradient(135deg, #eef2ff, #f8fafc);
}

main {
  width: min(560px, 92vw);
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 14px;
  padding: 24px;
  box-shadow: 0 16px 50px rgba(15, 23, 42, 0.14);
}

h1 {
  margin: 0 0 8px;
  color: #0f172a;
}

p {
  margin: 0 0 16px;
  color: #334155;
}

button {
  border: 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: #2563eb;
  color: #ffffff;
  font-weight: 600;
}`,

  python: `# Python 3.10
print("Hello, codesuu! 🚀")

def fibonacci(n: int) -> list:
    a, b = 0, 1
    result = []
    for _ in range(n):
        result.append(a)
        a, b = b, a + b
    return result

print("Fibonacci:", fibonacci(10))`,

  java: `// Java 17
public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, codesuu! 🚀");
        for (int i = 1; i <= 5; i++) {
            System.out.printf("%d squared = %d%n", i, i * i);
        }
    }
}`,

  cpp: `// C++ 17
#include <iostream>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    cout << "Hello, codesuu! 🚀" << endl;
    vector<int> v = {5, 2, 8, 1, 9, 3};
    sort(v.begin(), v.end());
    for (int x : v) cout << x << " ";
    cout << endl;
    return 0;
}`,

  c: `// C
#include <stdio.h>

int main() {
    printf("Hello, codesuu! 🚀\\n");
    for (int i = 1; i <= 5; i++) {
        printf("%d squared = %d\\n", i, i * i);
    }
    return 0;
}`,

  csharp: `// C# 10
using System;
using System.Linq;

class Program {
    static void Main(string[] args) {
        Console.WriteLine("Hello, codesuu! 🚀");
        var squares = Enumerable.Range(1, 5).Select(i => new { n = i, s = i * i });
        foreach (var x in squares) {
            Console.WriteLine($"{x.n} squared = {x.s}");
        }
    }
}`,

  go: `// Go
package main

import (
    "fmt"
    "sort"
)

func main() {
    fmt.Println("Hello, codesuu! 🚀")
    nums := []int{5, 2, 8, 1, 9, 3}
    sort.Ints(nums)
    fmt.Println("Sorted:", nums)
}`,

  rust: `// Rust
fn main() {
    println!("Hello, codesuu! 🚀");
    let mut v = vec![5, 2, 8, 1, 9, 3];
    v.sort();
    println!("Sorted: {:?}", v);
    let squares: Vec<i32> = (1..=5).map(|x| x * x).collect();
    println!("Squares: {:?}", squares);
}`,

  ruby: `# Ruby
puts "Hello, codesuu! 🚀"
result = (1..10).select(&:odd?).map { |n| n**2 }
puts "Odd squares: #{result}"`,

  php: `<?php
echo "Hello, codesuu! 🚀\\n";
$nums = range(1, 5);
foreach ($nums as $n) {
    echo "$n squared = " . ($n * $n) . "\\n";
}`,

  swift: `// Swift
import Foundation

print("Hello, codesuu! 🚀")
let squares = (1...5).map { $0 * $0 }
print("Squares:", squares)`,

  kotlin: `// Kotlin
fun main() {
    println("Hello, codesuu! 🚀")
    val squares = (1..5).map { it * it }
    println("Squares: $squares")
}`,

  scala: `// Scala 3
@main def run(): Unit =
    println("Hello, codesuu! 🚀")
    val squares = (1 to 5).map(i => i * i)
    println(s"Squares: $squares")`,

  r: `# R
cat("Hello, codesuu! 🚀\\n")
squares <- (1:5)^2
cat("Squares:", squares, "\\n")`,

  perl: `#!/usr/bin/perl
use strict;
use warnings;

print "Hello, codesuu! 🚀\\n";
for my $n (1..5) {
    printf "%d squared = %d\\n", $n, $n * $n;
}`,

  bash: `#!/bin/bash
echo "Hello, codesuu! 🚀"
for i in {1..5}; do
    echo "$i squared = $((i * i))"
done`,

  lua: `-- Lua
print("Hello, codesuu! 🚀")
for i = 1, 5 do
    print(i .. " squared = " .. i * i)
end`,

  dart: `// Dart
void main() {
  print("Hello, codesuu! 🚀");
  var squares = List.generate(5, (i) => (i + 1) * (i + 1));
  print("Squares: $squares");
}`,

  haskell: `-- Haskell
module Main where

main :: IO ()
main = do
    putStrLn "Hello, codesuu! 🚀"
    print (map (^2) [1..5])`,

  elixir: `# Elixir
IO.puts("Hello, codesuu! 🚀")
squares = 1..5 |> Enum.map(&(&1 * &1))
IO.inspect(squares, label: "Squares")`,

  nim: `# Nim
echo "Hello, codesuu! 🚀"
for i in 1..5:
  echo $i & " squared = " & $(i * i)`,

  clojure: `; Clojure
(println "Hello, codesuu! 🚀")
(println "Squares:" (mapv #(* % %) (range 1 6)))`,

  julia: `# Julia
println("Hello, codesuu! 🚀")
squares = [i^2 for i in 1:5]
println("Squares: ", squares)`,

  zig: `// Zig 0.11
const std = @import("std");

  pub fn main() void {
    std.debug.print("Hello, codesuu! 🚀\\n", .{});

    // Fibonacci
    var a: u64 = 0;
    var b: u64 = 1;
    var i: u8 = 0;
    while (i < 8) : (i += 1) {
      std.debug.print("{} ", .{a});
      const tmp = a + b;
      a = b;
      b = tmp;
    }
    std.debug.print("\\n", .{});
}`,
};

// ─── Main execution function — calls backend proxy ────────────────────────────
export async function executeCode(language, code, stdin = "") {
  if (language === "html" || language === "css") {
    return {
      success: true,
      output: "Rendered in Live Preview pane. Use JavaScript or backend languages for terminal execution.",
      stderr: null,
    };
  }

  try {
    const response = await axiosInstance.post("/execute", {
      language,
      code,
      stdin: stdin || "",
    });
    const data = response.data;
    if (data.success && data.output == null) data.output = "(no output)";
    return data;
  } catch (err) {
    const msg =
      err.response?.data?.error ||
      err.response?.data?.message ||
      err.message ||
      "Unknown execution error";
    return { success: false, error: msg, output: "" };
  }
}
