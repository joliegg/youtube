export type Listener<Parameters extends unknown[]> = (...parameters: Parameters) => unknown;

/**
 * A small typed event emitter. A listener that throws (or rejects) doesn't
 * stop the others: its error goes to the `error` listeners, or to the console
 * when there are none.
 */
export class Emitter<Events extends { [Name in keyof Events]: unknown[] }> {
  #listeners = new Map<keyof Events, Set<Listener<any>>>();

  /** Listen for an event. Returns a function that stops listening. */
  on<Name extends keyof Events>(name: Name, listener: Listener<Events[Name]>): () => void {
    let listeners = this.#listeners.get(name);

    if (!listeners) {
      listeners = new Set();
      this.#listeners.set(name, listeners);
    }

    listeners.add(listener);
    return () => this.off(name, listener);
  }

  /** Listen for the next time an event happens only. */
  once<Name extends keyof Events>(name: Name, listener: Listener<Events[Name]>): () => void {
    const stop = this.on(name, (...parameters: Events[Name]) => {
      stop();
      return listener(...parameters);
    });

    return stop;
  }

  off<Name extends keyof Events>(name: Name, listener: Listener<Events[Name]>): void {
    this.#listeners.get(name)?.delete(listener);
  }

  protected emit<Name extends keyof Events>(name: Name, ...parameters: Events[Name]): void {
    const listeners = this.#listeners.get(name);

    if (!listeners || listeners.size === 0) {
      if (name === 'error') {
        console.error(...parameters);
      }

      return;
    }

    for (const listener of [...listeners]) {
      try {
        const result = listener(...parameters);

        if (result instanceof Promise) {
          result.catch((error: unknown) => this.#failed(name, error));
        }
      } catch (error) {
        this.#failed(name, error);
      }
    }
  }

  #failed(name: keyof Events, error: unknown): void {
    if (name !== 'error' && (this.#listeners.get('error' as keyof Events)?.size ?? 0) > 0) {
      (this.emit as (name: string, ...parameters: unknown[]) => void)('error', error);
      return;
    }

    console.error(error);
  }
}
