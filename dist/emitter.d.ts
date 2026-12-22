export type Listener<Parameters extends unknown[]> = (...parameters: Parameters) => unknown;
/**
 * A small typed event emitter. A listener that throws (or rejects) doesn't
 * stop the others: its error goes to the `error` listeners, or to the console
 * when there are none.
 */
export declare class Emitter<Events extends {
    [Name in keyof Events]: unknown[];
}> {
    #private;
    /** Listen for an event. Returns a function that stops listening. */
    on<Name extends keyof Events>(name: Name, listener: Listener<Events[Name]>): () => void;
    /** Listen for the next time an event happens only. */
    once<Name extends keyof Events>(name: Name, listener: Listener<Events[Name]>): () => void;
    off<Name extends keyof Events>(name: Name, listener: Listener<Events[Name]>): void;
    protected emit<Name extends keyof Events>(name: Name, ...parameters: Events[Name]): void;
}
//# sourceMappingURL=emitter.d.ts.map