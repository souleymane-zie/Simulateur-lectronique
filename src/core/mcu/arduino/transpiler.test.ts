import { describe, expect, it } from 'vitest';
import { transpile } from './transpiler';

const js = (src: string) => transpile(src).code;

describe('transpile', () => {
  it('convertit fonctions et déclarations', () => {
    const out = js('const int LED = 2;\nunsigned long t = 0;\nvoid setup() {\n  pinMode(LED, OUTPUT);\n}');
    expect(out).toContain('const LED = 2;');
    expect(out).toContain('let t = 0;');
    expect(out).toContain('async function setup() {');
  });

  it('ajoute await aux fonctions utilisateur et à delay', () => {
    const out = js('void blink(int n) { delay(n); }\nvoid loop() { blink(100); }');
    expect(out).toContain('async function blink(n)');
    expect(out).toContain('await delay(n)');
    expect(out).toContain('await blink(100)');
  });

  it('préserve les chaînes et retire les commentaires', () => {
    const out = js('// int x;\nvoid setup() { Serial.println("int x = 3; // pas un commentaire"); }');
    expect(out).toContain('"int x = 3; // pas un commentaire"');
    expect(out).not.toContain('let x');
  });

  it('gère #define, tableaux et suffixes numériques', () => {
    const out = js('#define PIN 4\nint notes[] = {1, 2, 3};\nint buf[4];\nunsigned long d = 1000UL;');
    expect(out).toContain('const PIN = 4;');
    expect(out).toContain('let notes = [1, 2, 3]');
    expect(out).toContain('let buf = __array(4)');
    expect(out).toContain('let d = 1000;');
  });

  it('initialise les variables non initialisées', () => {
    const out = js('int a, b;\nbool flag;\nString s;');
    expect(out).toContain('let a = 0, b = 0;');
    expect(out).toContain('let flag = false;');
    expect(out).toContain('let s = "";');
  });

  it('tronque la division entière et les casts', () => {
    const out = js('void f() { int x = 7 / 2; float y = (float)x; long z = (int)y; }');
    expect(out).toContain('let x = __trunc(7 / 2);');
    expect(out).toContain('let y = x;');
    expect(out).toContain('__trunc(y)');
  });

  it('instancie les classes de bibliothèques', () => {
    const out = js('Servo s;\nDHT dht(4, DHT22);');
    expect(out).toContain('let s = new Servo();');
    expect(out).toContain('let dht = new DHT(4, DHT22);');
  });

  it('insère des points de préemption dans les boucles', () => {
    const out = js('void loop() { while (digitalRead(4)); for (int i = 0; i < 3; i++) { x(); } }');
    expect(out).toContain('{ await __yield(); }');
    expect(out).toMatch(/for \(let i = 0; i < 3; i\+\+\) \{ await __yield\(\);/);
  });

  it('convertit les littéraux caractère', () => {
    const out = js("void loop() { if (c == 'a') Serial.print(' '); }");
    expect(out).toContain('c == 97');
    expect(out).toContain('Serial.print(String.fromCharCode(32))');
  });

  it('collecte les includes', () => {
    expect(transpile('#include <ESP32Servo.h>\n#include "DHT.h"').includes).toEqual([
      'ESP32Servo.h',
      'DHT.h',
    ]);
  });
});
