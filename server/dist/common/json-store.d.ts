export declare class JsonStore<T extends object> {
    private readonly defaults;
    private readonly file;
    constructor(relPath: string, defaults: () => T);
    read(): T;
    write(data: T): void;
}
