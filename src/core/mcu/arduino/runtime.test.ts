import { describe, expect, it } from 'vitest';
import { startProject } from '../../../test/harness';
import type { Project } from '../../circuit/types';
import { printf } from './runtime';

const project = (code: string, extra: Partial<Project> = {}): Project => ({
  version: 1,
  name: 'test',
  parts: [{ id: 'esp', type: 'esp32-devkit', x: 0, y: 0 }],
  wires: [],
  code,
  ...extra,
});

describe('SketchRunner', () => {
  it('exécute setup puis loop avec le temps virtuel', async () => {
    const h = startProject(
      project(
        'int n = 0;\nvoid setup(){ Serial.println("go"); }\nvoid loop(){ n++; Serial.println(n); delay(100); }',
      ),
    );
    await h.runFor(350);
    expect(h.serial).toBe('go\r\n1\r\n2\r\n3\r\n4\r\n');
    await h.stop();
  });

  it('millis() suit le temps simulé', async () => {
    const h = startProject(
      project('void setup(){ delay(1234); Serial.print(millis()); }\nvoid loop(){ delay(1000); }'),
    );
    await h.runFor(1500);
    expect(h.serial).toBe('1234');
    await h.stop();
  });

  it('ne gèle pas sur une boucle sans delay', async () => {
    const h = startProject(project('int n = 0;\nvoid loop(){ n++; if (n == 1000) Serial.print("ok"); }'));
    await h.runFor(100);
    expect(h.serial).toBe('ok');
    await h.stop();
  });

  it('lit le moniteur série', async () => {
    const h = startProject(
      project(
        'void loop(){ if (Serial.available()) { String s = Serial.readStringUntil(\'\\n\'); Serial.print(s + "!"); } delay(10); }',
      ),
    );
    h.runner.serialInput('salut\n');
    await h.runFor(50);
    expect(h.serial).toBe('salut!');
    await h.stop();
  });

  it('signale une erreur de compilation', async () => {
    const h = startProject(project('void setup() { int x = ; }'));
    await expect(h.runFor(10)).rejects.toThrow(/compilation/);
  });
});

describe('printf', () => {
  it('formate les nombres', () => {
    expect(printf('%d|%5.1f|%s|%03d|%x|%%', 42, 3.14159, 'ok', 7, 255)).toBe('42|  3.1|ok|007|ff|%');
  });
});
