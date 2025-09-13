export interface StorageStrategy {
    serialize(data: any): Buffer;
    deserialize(raw: Buffer): any;
    fileExtension(): string;
    isBinary(): boolean;
}
