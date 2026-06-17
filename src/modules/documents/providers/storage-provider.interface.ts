export interface StorageProvider {
  save(filename: string, buffer: Buffer, orgId: string): Promise<string>;
  delete(storageKey: string): Promise<void>;
  getUrl(storageKey: string): Promise<string>;
}
