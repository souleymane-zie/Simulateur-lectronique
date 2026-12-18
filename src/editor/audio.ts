/** Son des buzzers via WebAudio (un oscillateur par buzzer). */
export class BuzzerAudio {
  private ctx?: AudioContext;
  private voices = new Map<string, { osc: OscillatorNode; gain: GainNode }>();
  muted = false;

  /** À appeler depuis un geste utilisateur (clic sur Démarrer). */
  resume() {
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
  }

  update(frequencies: Record<string, number>) {
    if (!this.ctx) return;
    for (const [id, freq] of Object.entries(frequencies)) {
      let voice = this.voices.get(id);
      if (freq > 0 && !this.muted) {
        if (!voice) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'square';
          gain.gain.value = 0.04;
          osc.connect(gain).connect(this.ctx.destination);
          osc.start();
          voice = { osc, gain };
          this.voices.set(id, voice);
        }
        voice.osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
      } else if (voice) {
        this.stopVoice(id);
      }
    }
    for (const id of this.voices.keys()) if (!(id in frequencies)) this.stopVoice(id);
  }

  stopAll() {
    for (const id of [...this.voices.keys()]) this.stopVoice(id);
  }

  private stopVoice(id: string) {
    const v = this.voices.get(id);
    if (!v) return;
    v.osc.stop();
    v.osc.disconnect();
    this.voices.delete(id);
  }
}
