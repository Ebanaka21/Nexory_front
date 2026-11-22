/**
 * AudioCore — shared AudioContext lifecycle manager.
 *
 * Modules register themselves via use() and are torn down via unuse().
 * The AudioContext is created lazily and shared across all modules.
 */

export interface AudioModule {
  attach(ctx: AudioContext): void;
  detach(): void;
}

export class AudioCore {
  private static instance: AudioCore | null = null;
  private ctx: AudioContext | null = null;
  private modules = new Map<string, AudioModule>();

  private constructor() {}

  static getInstance(): AudioCore {
    if (!AudioCore.instance) AudioCore.instance = new AudioCore();
    return AudioCore.instance;
  }

  getContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  use<T extends AudioModule>(name: string, module: T): T {
    this.unuse(name);
    module.attach(this.getContext());
    this.modules.set(name, module);
    return module;
  }

  unuse(name: string): void {
    const mod = this.modules.get(name);
    if (mod) {
      mod.detach();
      this.modules.delete(name);
    }
  }

  has(name: string): boolean {
    return this.modules.has(name);
  }

  suspend(): void {
    this.ctx?.suspend().catch(() => undefined);
  }

  resume(): void {
    this.ctx?.resume().catch(() => undefined);
  }
}
