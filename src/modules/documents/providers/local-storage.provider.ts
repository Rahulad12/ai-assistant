import { Injectable } from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs/promises';
import * as crypto from 'crypto';
import { StorageProvider } from './storage-provider.interface';

@Injectable()
export class LocalStorageProvider implements StorageProvider {
  private baseDir = path.join(process.cwd(), 'uploads');

  async save(filename: string, buffer: Buffer, orgId: string): Promise<string> {
    const dir = path.join(this.baseDir, orgId);
    await fs.mkdir(dir, { recursive: true });
    const key = `${crypto.randomUUID()}-${filename}`;
    await fs.writeFile(path.join(dir, key), buffer);
    return `${orgId}/${key}`;
  }

  async delete(storageKey: string): Promise<void> {
    await fs.unlink(path.join(this.baseDir, storageKey));
  }

  async getUrl(storageKey: string): Promise<string> {
    return path.join(this.baseDir, storageKey);
  }
}
